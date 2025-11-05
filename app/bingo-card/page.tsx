// app/bingo-card/page.tsx
'use client'

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import LandingPage from '../lp/page'
import { useSearchParams } from 'next/navigation'

// ========= helpers =========
const range = (s: number, e: number) => Array.from({ length: e - s + 1 }, (_, i) => s + i)
function shuffle<T>(arr: T[]) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const COLUMN_RANGES = [range(1, 15), range(16, 30), range(31, 45), range(46, 60), range(61, 75)]
type CardCell = { r: number; c: number; value: number | null; marked: boolean }

function generateNewCard(): CardCell[][] {
  const cols = COLUMN_RANGES.map((rng) => shuffle(rng).slice(0, 5))
  const grid: CardCell[][] = Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (_, c) => ({ r, c, value: cols[c][r], marked: false })),
  )
  grid[2][2] = { r: 2, c: 2, value: null, marked: true } // FREE
  return grid
}

function useMaxCards(userKey: string, primingDefault = 1) {
  const storageKey = `bingo-maxcards-v2-${userKey}`
  const [maxCards, setMaxCardsState] = useState<number>(1)
  useEffect(() => {
    const read = () => {
      const raw = localStorage.getItem(storageKey)
      if (raw == null) {
        localStorage.setItem(storageKey, String(primingDefault))
        setMaxCardsState(primingDefault)
      } else {
        const val = Math.max(1, Number(raw || 1))
        setMaxCardsState(Number.isFinite(val) ? val : 1)
      }
    }
    try {
      read()
    } catch {}
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey) read()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey, primingDefault])
  const setMaxCards = (n: number) => {
    const v = Math.max(1, Math.min(3, Math.floor(n)))
    localStorage.setItem(storageKey, String(v))
    setMaxCardsState(v)
  }
  return { maxCards, setMaxCards }
}

function usePersistentCard(userId: string | null, cardIndex: number) {
  const cardKey = useMemo(() => `bingo-card-${userId ?? 'guest'}-${cardIndex}`, [userId, cardIndex])
  const marksKey = useMemo(() => `bingo-marks-${userId ?? 'guest'}-${cardIndex}`, [userId, cardIndex])
  const [card, setCard] = useState<CardCell[][] | null>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(cardKey)
      const savedMarks = localStorage.getItem(marksKey)
      if (saved) {
        const parsed: CardCell[][] = JSON.parse(saved)
        if (savedMarks) {
          const marks: boolean[][] = JSON.parse(savedMarks)
          parsed.forEach((row, r) => row.forEach((cell, c) => (cell.marked = !!marks[r]?.[c])))
        }
        setCard(parsed)
        return
      }
    } catch {}
    setCard(generateNewCard())
  }, [cardKey, marksKey])

  useEffect(() => {
    if (!card) return
    try {
      // 形だけ保存（数字配置、marked は別保存）
      localStorage.setItem(
        cardKey,
        JSON.stringify(card.map((row) => row.map(({ r, c, value }) => ({ r, c, value, marked: false })))),
      )
      localStorage.setItem(marksKey, JSON.stringify(card.map((row) => row.map((cell) => cell.marked))))
    } catch {}
  }, [card, cardKey, marksKey])

  const regenerate = () => setCard(generateNewCard())
  return { card, setCard, regenerate }
}

function useOfficialDraws(roomId: string) {
  const [draws, setDraws] = useState<number[]>([])
  useEffect(() => {
    let mounted = true
    const fetchOnce = async () => {
      try {
        const res = await fetch(`/api/draw-number?room=${encodeURIComponent(roomId)}`, { cache: 'no-store' })
        if (!res.ok) return
        const json = await res.json()
        if (mounted)
          setDraws(
            (json.history ?? [])
              .map((h: any) => Number(h.number))
              .filter(Number.isFinite),
          )
      } catch {}
    }
    fetchOnce()
    const id = setInterval(fetchOnce, 8000)
    return () => {
      mounted = false
      clearInterval(id)
    }
  }, [roomId])
  return new Set(draws)
}

// ========= visual helpers =========
function useTilt(max = 6) {
  const [style, setStyle] = useState<React.CSSProperties>({})
  const ref = useRef<HTMLDivElement | null>(null)
  const onMove = (e: React.MouseEvent | React.TouchEvent) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const p = 'touches' in e ? e.touches[0] : (e as React.MouseEvent)
    const px = (p.clientX - rect.left) / rect.width
    const py = (p.clientY - rect.top) / rect.height
    const rx = (py - 0.5) * -2 * max
    const ry = (px - 0.5) * 2 * max
    setStyle({
      transform: `rotateX(${rx}deg) rotateY(${ry}deg)`,
      ['--shine-x' as any]: `${px * 100}%`,
      ['--shine-y' as any]: `${py * 100}%`,
    })
  }
  const onLeave = () =>
    setStyle({
      transform: 'rotateX(0deg) rotateY(0deg)',
      ['--shine-x' as any]: '50%',
      ['--shine-y' as any]: '50%',
    })
  return { ref, style, onMove, onLeave }
}

function TiltCard({ children }: { children: React.ReactNode }) {
  const { ref, style, onMove, onLeave } = useTilt(5)
  return (
    <div style={{ perspective: '1200px' }}>
      <div
        ref={ref as any}
        onMouseMove={onMove as any}
        onMouseLeave={onLeave}
        onTouchMove={onMove as any}
        onTouchEnd={onLeave}
        className="relative select-none rounded-3xl border border-slate-700/80 bg-[#0b0d10] ring-1 ring-white/10 shadow-[0_25px_60px_-10px_rgba(0,0,0,.6)] transition-transform duration-150"
        style={{ transformStyle: 'preserve-3d', ...style }}
      >
        {/* subtle shine */}
        <span
          className="pointer-events-none absolute inset-0 rounded-3xl"
          style={{
            background:
              'radial-gradient(900px 360px at var(--shine-x,50%) var(--shine-y,50%), rgba(255,255,255,.08), transparent 55%)',
          }}
        />
        {/* neon edge */}
        <span
          className="pointer-events-none absolute -inset-px rounded-3xl opacity-30 blur-[3px]"
          style={{
            background:
              'conic-gradient(from 0deg at 50% 50%, #60a5fa, transparent 35%, #a78bfa 60%, transparent 80%, #60a5fa)',
          }}
        />
        <div className="relative">{children}</div>
      </div>
    </div>
  )
}

// ========= bingo calc =========
function countBingosBy(card: CardCell[][], isFilled: (r: number, c: number) => boolean) {
  let c = 0
  for (let r = 0; r < 5; r++) if ([0, 1, 2, 3, 4].every((i) => isFilled(r, i))) c++
  for (let i = 0; i < 5; i++) if ([0, 1, 2, 3, 4].every((r) => isFilled(r, i))) c++
  if ([0, 1, 2, 3, 4].every((i) => isFilled(i, i))) c++
  if ([0, 1, 2, 3, 4].every((i) => isFilled(i, 4 - i))) c++
  return c
}

// ========= board =========
function BingoBoard({
  userId,
  displayName,
  roomId,
  index,
  debugMode,
}: {
  userId: string | null
  displayName: string
  roomId: string
  index: number
  debugMode: boolean
}) {
  const { card, setCard } = usePersistentCard(userId, index)
  const officialSet = useOfficialDraws(roomId)

  const [submits, setSubmits] = useState<
    Array<{ at: string; url: string; status: number | 'ERR'; ok: boolean; payload: any }>
  >([])
  const [posting, setPosting] = useState(false)

  const toggle = (r: number, c: number) => {
    setCard((prev) => {
      if (!prev) return prev
      const next = prev.map((row) => row.map((cell) => ({ ...cell })))
      const cell = next[r][c]
      if (cell.value !== null && officialSet.has(cell.value)) cell.marked = !cell.marked
      return next
    })
  }

  const bingoCount = useMemo(() => {
    if (!card) return 0
    return countBingosBy(card, (r, c) => {
      const cell = card[r][c]
      const isFree = cell.value === null
      return isFree || cell.marked
    })
  }, [card])
  const isBingo = bingoCount > 0

  const onBingoClick = async () => {
    const lockKey = `bingo-claimed-${roomId}-${userId ?? 'guest'}-${index}`
    if (!debugMode && localStorage.getItem(lockKey)) {
      alert('すでにBINGOを申告済みです！')
      return
    }
    const url = '/api/bingo-claim'
    const body = { roomId, userId, displayName, cardId: String(index) }
    setPosting(true)
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      let payload: any = null
      try {
        payload = await res.clone().json().catch(async () => await res.text())
      } catch {
        payload = null
      }
      setSubmits((prev) => [{ at: new Date().toISOString(), url, status: res.status, ok: res.ok, payload }, ...prev])
      if (res.ok) {
        if (!debugMode) localStorage.setItem(lockKey, '1')
        alert('🎉 BINGO送信成功！')
      } else alert('申告に失敗しました')
    } catch (e) {
      setSubmits((prev) => [{ at: new Date().toISOString(), url, status: 'ERR', ok: false, payload: String(e) }, ...prev])
      alert('通信エラー')
    } finally {
      setPosting(false)
    }
  }

  return (
    <section className="mt-3 mb-6">
      <div className="flex justify-center">
        <TiltCard>
          <div className="relative w-full max-w-[min(94vw,660px)] aspect-[1/1.28] p-4 sm:p-5">
            {/* inner frame */}
            <div className="absolute inset-3 rounded-[28px] border border-white/80/10 ring-1 ring-white/20" />
            {/* title */}
            <div className="mt-1 mb-2 text-center tracking-[0.06em]">
              <span className="text-[clamp(24px,6.6vw,40px)] font-extrabold text-white">
                B<span className="inline-block -mx-1.5 text-[.8em] align-top">丨</span>NGO CARD
              </span>
            </div>

            {/* headers */}
            <div className="grid grid-cols-5 gap-2 px-2">
              {['B', 'I', 'N', 'G', 'O'].map((h) => (
                <div
                  key={h}
                  className="rounded-xl border border-white/10 bg-[#0f1216] px-2 py-2 text-center text-[clamp(13px,4vw,18px)] font-extrabold text-white/95 shadow-inner"
                >
                  {h}
                </div>
              ))}
            </div>

            {/* grid */}
            {!card ? (
              <div className="grid grid-cols-5 gap-2 p-2 pt-3">
                {Array.from({ length: 25 }).map((_, i) => (
                  <div key={i} className="rounded-xl border border-white/10 bg-[#0f1216] animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-2 p-2 pt-3">
                {card.map((row, r) =>
                  row.map((cell, c) => {
                    const isFree = cell.value === null
                    const isMarked = cell.marked
                    const isOfficial = cell.value !== null && officialSet.has(cell.value)

                    const base = isFree
                      ? 'bg-emerald-900/25 text-emerald-200 border-emerald-500/40'
                      : isMarked
                      ? 'bg-sky-500/15 text-sky-200 border-sky-400 ring-2 ring-sky-400/50 shadow-[0_0_20px_2px_rgba(56,189,248,.35)]'
                      : isOfficial
                      ? 'bg-sky-900/20 text-sky-200 border-sky-400/60 shadow-[inset_0_0_0_1px_rgba(56,189,248,.35)]'
                      : 'bg-[#0f1216] text-slate-200 border-white/10'

                    return (
                      <button
                        key={`${r}-${c}`}
                        disabled={!isOfficial && !isFree}
                        onClick={() => toggle(r, c)}
                        className={`relative flex min-h-[54px] sm:min-h-[66px] items-center justify-center
                                    rounded-2xl border font-bold text-[clamp(16px,5vw,26px)]
                                    transition active:scale-[0.98] disabled:opacity-60 ${base}`}
                      >
                        {isFree ? 'FREE' : cell.value}
                      </button>
                    )
                  }),
                )}
              </div>
            )}

            {/* bingo button */}
            {isBingo && (
              <button
                onClick={onBingoClick}
                className="absolute left-1/2 -translate-x-1/2 -top-4 rounded-full bg-emerald-500 px-8 py-2.5 text-xl font-extrabold text-white shadow-[0_0_25px_rgba(16,185,129,.65)] ring-8 ring-emerald-400/20 hover:scale-[1.03] active:scale-[0.98]"
              >
                BINGO!
              </button>
            )}
          </div>
        </TiltCard>
      </div>

      {/* debug log（縦スクロールはページ全体ではなく、この領域だけ許可） */}
      {debugMode && (
        <div className="mx-auto mt-5 max-w-screen-md rounded-xl border border-white/10 bg-[#0b0d10] p-4 text-slate-200">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-200">
              Debug: /api/bingo-claim（カード {index}）
            </h3>
            <span className={`text-xs ${posting ? 'text-amber-400' : 'text-slate-500'}`}>
              {posting ? 'Sending…' : 'Idle'}
            </span>
          </div>
          <div className="max-h-56 space-y-2 overflow-auto">
            {submits.length === 0 ? (
              <p className="text-xs text-slate-400">まだ送信ログはありません。</p>
            ) : (
              submits.map((s, i) => (
                <details key={i} className="rounded-md border border-white/10 p-2">
                  <summary className="cursor-pointer text-xs">
                    <span
                      className={`mr-2 inline-block h-2 w-2 rounded-full ${s.ok ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    />
                    <code>{s.at}</code> — <code>{s.url}</code> — <b>{String(s.status)}</b>
                  </summary>
                  <pre className="mt-2 overflow-auto rounded bg-black/40 p-2 text-[11px] leading-snug text-slate-200">
                    {typeof s.payload === 'string' ? s.payload : JSON.stringify(s.payload, null, 2)}
                  </pre>
                </details>
              ))
            )}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">※ debug=1 ではロック無効。</p>
        </div>
      )}
    </section>
  )
}

// ========= carousel =========
function CardsCarousel({
  userId,
  displayName,
  roomId,
  maxCards,
  debugMode,
}: {
  userId: string | null
  displayName: string
  roomId: string
  maxCards: number
  debugMode: boolean
}) {
  const [index, setIndex] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const onScroll = () => {
    const el = ref.current
    if (!el) return
    const i = Math.round(el.scrollLeft / el.clientWidth)
    setIndex(i)
  }
  return (
    <div className="mt-2">
      {/* 横スワイプのみ許可 */}
      <div
        ref={ref}
        onScroll={onScroll}
        className="w-full overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-smooth touch-pan-x"
      >
        <div className="flex" style={{ width: '100%', scrollSnapType: 'x mandatory' }}>
          {Array.from({ length: maxCards }).map((_, i) => (
            <div key={i} className="w-full shrink-0 snap-center px-2">
              <BingoBoard
                userId={userId}
                displayName={displayName}
                roomId={roomId}
                index={i}
                debugMode={debugMode}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-center gap-2">
        {Array.from({ length: maxCards }).map((_, i) => (
          <div key={i} className={`h-2.5 w-2.5 rounded-full ${i === index ? 'bg-white' : 'bg-white/30'}`} />
        ))}
      </div>
    </div>
  )
}

// ========= room reset sync =========
function clearLocalForUser(userKey: string, roomId: string) {
  try {
    for (let i = 0; i < 10; i++) {
      localStorage.removeItem(`bingo-card-${userKey}-${i}`)
      localStorage.removeItem(`bingo-marks-${userKey}-${i}`)
    }
    Object.keys(localStorage)
      .filter((k) => k.startsWith(`bingo-claimed-${roomId}-${userKey}-`))
      .forEach((k) => localStorage.removeItem(k))
    localStorage.setItem(`bingo-maxcards-v2-${userKey}`, '1')
  } catch {}
}
function useRoomResetWatcher(roomId: string, userKey: string | null, onDetected: () => void) {
  useEffect(() => {
    if (!userKey) return
    const verKey = `bingo-reset-ver-${roomId}-${userKey}`
    let timer: any
    const tick = async () => {
      try {
        const res = await fetch(`/api/room-info?room=${encodeURIComponent(roomId)}`, { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        const serverVer = Number(data.resetVersion ?? 0)
        const localVer = Number(localStorage.getItem(verKey) ?? 0)
        if (serverVer > localVer) {
          onDetected()
          localStorage.setItem(verKey, String(serverVer))
        }
      } catch {}
    }
    tick()
    timer = setInterval(tick, 3000)
    return () => clearInterval(timer)
  }, [roomId, userKey, onDetected])
}

// ========= code redeem (dark style) =========
function CodeRedeemer({ userKey, onApplied }: { userKey: string; onApplied?: (n: number) => void }) {
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const norm = (v: string) => v.replace(/\s+/g, '').toUpperCase().replace(/[^A-Z0-9-]/g, '')
  const isValid = /^ADD[12]-[A-Z0-9]{4,12}$/.test(code)
  const expectedAdd = code.startsWith('ADD2-') ? 2 : code.startsWith('ADD1-') ? 1 : 0
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValid) return
    try {
      const res = await fetch('/api/redeem-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const data = res.ok ? await res.json() : {}
      const added = Number.isFinite(Number((data as any)?.added)) ? Number((data as any).added) : expectedAdd
      const cur = Number(localStorage.getItem(`bingo-maxcards-v2-${userKey}`) || 1)
      const newMax = Math.min(3, cur + added)
      localStorage.setItem(`bingo-maxcards-v2-${userKey}`, String(newMax))
      setMsg(`カード +${added}枚（最大${newMax}枚）`)
      onApplied?.(newMax)
      setCode('')
    } catch {
      setMsg('認証エラー')
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mx-auto mt-6 max-w-3xl rounded-2xl border border-white/20 bg-[#0b0d10]/70 p-4 text-white"
    >
      <div className="mb-2 flex items-center gap-3">
        <span className="text-[15px] tracking-wide text-white/90">商品コード</span>
        <div className="h-px flex-1 bg-white/20" />
      </div>
      <div className="flex gap-3">
        <input
          value={code}
          onChange={(e) => setCode(norm(e.target.value))}
          className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-white placeholder-white/30 outline-none ring-0 focus:border-sky-400/60"
          inputMode="text"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          lang="en"
          pattern="^ADD(1|2)-[A-Z0-9]{4,12}$"
          placeholder="ADD1-XXXX または ADD2-XXXX"
        />
        <button
          disabled={!isValid}
          className="whitespace-nowrap rounded-xl bg-sky-600 px-5 py-3 font-semibold text-white shadow-[0_0_18px_rgba(37,99,235,.45)] hover:opacity-95 disabled:opacity-50"
        >
          適用
        </button>
      </div>
      {msg && <p className="mt-2 text-sm text-emerald-300">{msg}</p>}
    </form>
  )
}

// ========= page inner =========
function BingoCardPageInner() {
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    fetch('/api/auth/profile')
      .then(async (r) => {
        if (!r.ok) return
        const d = await r.json()
        setUser(d)
      })
      .finally(() => setLoading(false))
  }, [])

  const search = useSearchParams()
  const roomId = search.get('roomId') ?? 'default'
  const debug = search.get('debug') === '1'

  const uid: string = user?.auth0Sub ?? user?.sub ?? user?.id ?? user?.email ?? 'guest'
  const displayName: string = user?.nickname ?? user?.name ?? user?.email ?? 'Guest'

  const { maxCards, setMaxCards } = useMaxCards(uid, 1)

  const [resetNonce, setResetNonce] = useState(0)
  const handleRoomResetDetected = () => {
    clearLocalForUser(uid, roomId)
    setMaxCards(1)
    setResetNonce((n) => n + 1)
    alert('部屋リセットを検知。カードを初期化しました！')
  }
  useRoomResetWatcher(roomId, uid, handleRoomResetDetected)

  if (loading)
    return (
      <div className="fixed inset-0 h-[100svh] flex items-center justify-center bg-[#0a0c0f] text-white">
        Loading...
      </div>
    )
  if (!user) return <LandingPage />

  // === ここから：完全固定＆スクロールなし ===
  return (
    <div className="fixed inset-0 h-[100svh] overflow-hidden overflow-x-hidden bg-[#0a0c0f] text-white">
      {/* decorative backgrounds */}
      <div className="pointer-events-none absolute -top-8 -left-8 h-[40vh] w-[80vw] rounded-[120px] bg-gradient-to-br from-violet-700/40 via-indigo-500/30 to-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute right-6 top-24 h-44 w-44 rounded-full border border-white/25" />
      <div className="pointer-events-none absolute right-10 top-40 h-44 w-44 rounded-full border border-white/25" />
      <div className="pointer-events-none absolute right-6 top-60 h-44 w-44 rounded-full border border-white/25" />

      {/* main content (ページ内の縦スクロールは無し。必要な個所のみ個別に overflow を許可) */}
      <main className="relative mx-auto h-full max-w-screen-md px-4 py-4 flex flex-col justify-start">
        <h1 className="mb-1 text-center text-[clamp(26px,7.2vw,52px)] font-extrabold tracking-[0.06em]">
          B<span className="inline-block -mx-2 text-[.78em] align-top">丨</span>NGO CARD
        </h1>

        <CardsCarousel
          key={`cards-${resetNonce}`}
          userId={uid}
          displayName={displayName}
          roomId={roomId}
          maxCards={maxCards}
          debugMode={debug}
        />

        <CodeRedeemer userKey={uid} onApplied={(n) => setMaxCards(n)} />

        <p className="mt-4 text-center text-xs text-white/50">KDG presents.</p>
      </main>
    </div>
  )
}

export default function BingoCardPage() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 h-[100svh] flex items-center justify-center bg-[#0a0c0f] text-white">
          Loading…
        </div>
      }
    >
      <BingoCardPageInner />
    </Suspense>
  )
}
