// app/bingo-card/page.tsx
'use client'

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Navbar from '../components/app-nav'
import LandingPage from '../components/landing-page'
import { useSearchParams } from 'next/navigation'

// =========================
// Helpers
// =========================
const range = (start: number, end: number) =>
  Array.from({ length: end - start + 1 }, (_, i) => start + i)

function shuffle<T>(arr: T[]) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const COLUMN_RANGES = [
  range(1, 15),
  range(16, 30),
  range(31, 45),
  range(46, 60),
  range(61, 75),
]

type CardCell = { r: number; c: number; value: number | null; marked: boolean }

// =========================
// カード生成
// =========================
function generateNewCard(): CardCell[][] {
  const cols = COLUMN_RANGES.map(rng => shuffle(rng).slice(0, 5))
  const grid: CardCell[][] = Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (_, c) => ({ r, c, value: cols[c][r], marked: false })),
  )
  grid[2][2] = { r: 2, c: 2, value: null, marked: true } // FREE
  return grid
}

// =========================
// 最大カード数（localStorage）
// =========================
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
    try { read() } catch {}
    const onStorage = (e: StorageEvent) => { if (e.key === storageKey) read() }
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

// =========================
// カード永続化
// =========================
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
      localStorage.setItem(
        cardKey,
        JSON.stringify(card.map(row => row.map(({ r, c, value }) => ({ r, c, value, marked: false })))),
      )
      localStorage.setItem(marksKey, JSON.stringify(card.map(row => row.map(cell => cell.marked))))
    } catch {}
  }, [card, cardKey, marksKey])

  const regenerate = () => setCard(generateNewCard())
  return { card, setCard, regenerate }
}

// =========================
// 抽選履歴（公式セット表示用）
// =========================
function useOfficialDraws(roomId: string) {
  const [draws, setDraws] = useState<number[]>([])
  useEffect(() => {
    let mounted = true
    const fetchOnce = async () => {
      try {
        const res = await fetch(`/api/draw-number?room=${encodeURIComponent(roomId)}`, { cache: 'no-store' })
        if (!res.ok) return
        const json = await res.json()
        if (mounted) setDraws((json.history ?? []).map((h: any) => Number(h.number)).filter(Number.isFinite))
      } catch {}
    }
    fetchOnce()
    const id = setInterval(fetchOnce, 8000)
    return () => { mounted = false; clearInterval(id) }
  }, [roomId])
  return new Set(draws)
}

// =========================
// チルト + シャイン（見た目）
// =========================
function useTilt(max = 12) {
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
  const { ref, style, onMove, onLeave } = useTilt(8) // 少し落ち着かせる
  return (
    <div style={{ perspective: '1200px' }}>
      <div
        ref={ref as any}
        onMouseMove={onMove as any}
        onMouseLeave={onLeave}
        onTouchMove={onMove as any}
        onTouchEnd={onLeave}
        className="relative select-none touch-pan-y rounded-2xl border bg-white shadow-lg ring-1 ring-gray-200 transition-transform duration-150 will-change-transform hover:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.35)]"
        style={{ transformStyle: 'preserve-3d', ...style }}
      >
        <span
          className="pointer-events-none absolute inset-0 rounded-2xl"
          style={{
            background:
              `radial-gradient(900px 300px at var(--shine-x,50%) var(--shine-y,50%), rgba(255,255,255,0.35), rgba(255,255,255,0.06) 42%, transparent 68%)`,
            mixBlendMode: 'screen',
          }}
        />
        <span
          className="pointer-events-none absolute inset-[-1px] rounded-2xl blur-[2px]"
          style={{
            background:
              'conic-gradient(at 50% 50%, #a5b4fc, transparent 25%, #f0abfc 50%, transparent 75%, #a5b4fc)',
            opacity: 0.14,
          }}
        />
        <div>{children}</div>
      </div>
    </div>
  )
}

// =========================
// コード入力欄（+1 / +2）
// =========================
function CodeRedeemer({
  userKey,
  onApplied,
}: {
  userKey: string
  onApplied?: (newMax: number) => void
}) {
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
    <form onSubmit={submit} className="mx-auto mt-3 max-w-md rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
      <label className="block text-sm font-medium text-gray-700">商品コード（+1 / +2）</label>
      <div className="mt-2 flex justify-center gap-2">
        <input
          value={code}
          onChange={(e) => setCode(norm(e.target.value))}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          inputMode="text"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          lang="en"
          pattern="^ADD(1|2)-[A-Z0-9]{4,12}$"
        />
        <button
          disabled={!isValid}
          className="whitespace-nowrap rounded-lg bg-indigo-600 px-4 py-2 text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
        >
          適用
        </button>
      </div>
      {msg && <p className="mt-2 text-sm text-emerald-700">{msg}</p>}
    </form>
  )
}

// =========================
// ビンゴ数カウント
// =========================
function countBingosBy(
  card: CardCell[][],
  isFilled: (r: number, c: number) => boolean
): number {
  let c = 0
  for (let r = 0; r < 5; r++) if ([0,1,2,3,4].every(i => isFilled(r, i))) c++
  for (let i = 0; i < 5; i++) if ([0,1,2,3,4].every(r => isFilled(r, i))) c++
  if ([0,1,2,3,4].every(i => isFilled(i, i))) c++
  if ([0,1,2,3,4].every(i => isFilled(i, 4 - i))) c++
  return c
}

function countBingos(card: CardCell[][]): number {
  return countBingosBy(card, (r, c) => card[r][c].marked)
}

// =========================
// BingoBoard
// =========================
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

  // 送信ログ（デバッグ用）
  const [submits, setSubmits] = useState<Array<{
    at: string
    url: string
    status: number | 'ERR'
    ok: boolean
    payload: any
  }>>([])
  const [posting, setPosting] = useState(false)

  // 押したマスの切り替え
  const toggle = (r: number, c: number) => {
    setCard(prev => {
      if (!prev) return prev
      const next = prev.map(row => row.map(cell => ({ ...cell })))
      const cell = next[r][c]
      if (cell.value !== null && officialSet.has(cell.value)) {
        cell.marked = !cell.marked
      }
      return next
    })
  }

  // BINGO判定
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
      } catch { payload = null }

      setSubmits(prev => [
        { at: new Date().toISOString(), url, status: res.status, ok: res.ok, payload },
        ...prev,
      ])

      if (res.ok) {
        if (!debugMode) localStorage.setItem(lockKey, '1')
        alert('🎉 BINGO送信成功！抽選画面で反映を確認してください。')
      } else {
        alert('申告に失敗しました（ログパネルでレスポンスを確認）')
      }
    } catch (e) {
      setSubmits(prev => [
        { at: new Date().toISOString(), url, status: 'ERR', ok: false, payload: String(e) },
        ...prev,
      ])
      alert('通信エラー（ログパネルを確認）')
    } finally { setPosting(false) }
  }

  return (
    <section className="mt-4 mb-6 sm:mb-8">
      <div className="flex justify-center">
        <TiltCard>
          <div
            className="
              relative 
              w-full 
              max-w-[min(94vw,600px)]  
              sm:max-w-[540px]          
              aspect-square 
              p-1 
              mx-auto
            "
          >
            {/* BINGOボタン */}
            {isBingo && (
              <button
                onClick={onBingoClick}
                className="absolute left-1/2 top-3 sm:top-4 z-10 -translate-x-1/2
                           rounded-full bg-emerald-600
                           px-8 sm:px-10 md:px-14 py-3 sm:py-4 md:py-5
                           text-2xl sm:text-3xl md:text-4xl font-extrabold text-white
                           shadow-2xl ring-8 ring-emerald-400/60
                           hover:scale-[1.04] active:scale-[0.98]
                           transition-transform animate-pulse"
              >
                BINGO!
              </button>
            )}

            {/* ヘッダー */}
            <div className="grid grid-cols-5 gap-1 sm:gap-2 p-1">
              {['B', 'I', 'N', 'G', 'O'].map(h => (
                <div
                  key={h}
                  className="rounded-xl bg-gray-100 py-1.5 sm:py-2 text-center
                             text-[clamp(16px,5.2vw,22px)] font-extrabold text-gray-800
                             ring-1 ring-gray-200"
                >
                  {h}
                </div>
              ))}
            </div>

            {/* 盤面 */}
            {!card ? (
              <div className="grid h-[calc(100%-3.25rem)] grid-cols-5 gap-1 sm:gap-2 p-1">
                {Array.from({ length: 25 }).map((_, i) => (
                  <div key={i} className="rounded-xl border border-gray-200 bg-gray-100 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid h-[calc(100%-3.25rem)] grid-cols-5 gap-1 sm:gap-2 p-1">
                {card.map((row, r) =>
                  row.map((cell, c) => {
                    const isFree = cell.value === null
                    const isMarked = cell.marked
                    const isOfficial = cell.value !== null && officialSet.has(cell.value)
                    const canPress = isOfficial || isFree

                    const base = isFree
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : isMarked
                      ? 'border-indigo-500 bg-indigo-100 text-indigo-700'
                      : isOfficial
                      ? 'border-amber-400 bg-amber-50 text-amber-700'
                      : 'border-gray-300 bg-white text-gray-800'

                    return (
                      <button
                        key={`${r}-${c}`}
                        disabled={!canPress}
                        onClick={() => toggle(r, c)}
                        className={`relative flex items-center justify-center rounded-xl border
                                    text-[clamp(18px,5.4vw,28px)]
                                    min-h-[48px] sm:min-h-[56px]
                                    font-bold transition active:scale-[0.97] ${base} ${
                                      isMarked ? 'ring-2 ring-indigo-400' : ''
                                    } disabled:opacity-50`}
                      >
                        {isFree ? 'FREE' : cell.value}
                      </button>
                    )
                  }),
                )}
              </div>
            )}
          </div>
        </TiltCard>
      </div>

      {/* 🛠 デバッグログ（debug=1 で表示） */}
      {debugMode && (
        <div className="mx-auto mt-4 max-w-screen-md rounded-xl border border-gray-200 bg-white p-4 shadow">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-700">
              Debug: /api/bingo-claim 送信ログ（カード {index}）
            </h3>
            <span className={`text-xs ${posting ? 'text-amber-600' : 'text-gray-400'}`}>
              {posting ? 'Sending...' : 'Idle'}
            </span>
          </div>

          <div className="space-y-2 max-h-56 overflow-auto">
            {submits.length === 0 ? (
              <p className="text-xs text-gray-500">まだ送信ログはありません。BINGO! を押してください。</p>
            ) : (
              submits.map((s, i) => (
                <details key={i} className="rounded-md border p-2">
                  <summary className="cursor-pointer text-xs">
                    <span className={`mr-2 inline-block h-2 w-2 rounded-full ${s.ok ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                    <code>{s.at}</code> — <code>{s.url}</code> — <b>{String(s.status)}</b>
                  </summary>
                  <pre className="mt-2 overflow-auto rounded bg-gray-50 p-2 text-[11px] leading-snug text-gray-800">
                    {typeof s.payload === 'string'
                      ? s.payload
                      : JSON.stringify(s.payload, null, 2)}
                  </pre>
                </details>
              ))
            )}
          </div>

          <p className="mt-2 text-[11px] text-gray-500">
            ※ debug=1 ではロック無効。複数回送信できます。実運用時はURLから debug を外してください。
          </p>
        </div>
      )}
    </section>
  )
}

// =========================
// カードカルーセル
// =========================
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
    <div className="mt-4">
      <div
        ref={ref}
        onScroll={onScroll}
        className="w-full overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x snap-mandatory scroll-smooth"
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
      <div className="mt-3 flex justify-center gap-2">
        {Array.from({ length: maxCards }).map((_, i) => (
          <div key={i} className={`h-2.5 w-2.5 rounded-full ${i === index ? 'bg-gray-800' : 'bg-gray-300'}`} />
        ))}
      </div>
    </div>
  )
}

/* ========= 部屋リセット検知ユーティリティ ========= */
function clearLocalForUser(userKey: string, roomId: string) {
  try {
    for (let i = 0; i < 10; i++) { // 想定上限まで掃除
      localStorage.removeItem(`bingo-card-${userKey}-${i}`)
      localStorage.removeItem(`bingo-marks-${userKey}-${i}`)
    }
    // 申告ロック解除
    Object.keys(localStorage)
      .filter(k => k.startsWith(`bingo-claimed-${roomId}-${userKey}-`))
      .forEach(k => localStorage.removeItem(k))
    // 最大枚数を1に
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

// =========================
// 内側（Suspense 対象）
// =========================
function BingoCardPageInner() {
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/auth/profile')
      .then(async (r) => {
        if (!r.ok) return
        const data = await r.json()
        setUser(data)
      })
      .finally(() => setLoading(false))
  }, [])

  const search = useSearchParams() // Suspense 内なのでOK
  const roomId = search.get('roomId') ?? 'default'
  const debug = search.get('debug') === '1'

  const uid: string = user?.auth0Sub ?? user?.sub ?? user?.id ?? user?.email ?? 'guest'
  const displayName: string = user?.nickname ?? user?.name ?? user?.email ?? 'Guest'

  const { maxCards, setMaxCards } = useMaxCards(uid, 1)

  // ★ リセット検知 → ローカル初期化＆リマウント
  const [resetNonce, setResetNonce] = useState(0)
  const handleRoomResetDetected = () => {
    clearLocalForUser(uid, roomId)
    setMaxCards(1)
    setResetNonce(n => n + 1) // カルーセルをリマウント
    alert('部屋リセットを検知。カードを初期化しました！')
  }
  useRoomResetWatcher(roomId, uid, handleRoomResetDetected)

  if (loading) return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  if (!user) return <LandingPage />

  return (
    <div className="min-h-dvh bg-gray-50 overflow-x-hidden">
      <Navbar />
      <main className="mx-auto max-w-screen-md px-4 pb-0 pt-8 sm:pt-10 mt-8">
        <h1 className="text-center text-3xl font-bold text-gray-800">Mobile Bingo</h1>
        <p className="mt-2 text-center text-gray-500">Welcome, {displayName}</p>

        <CardsCarousel
          key={`cards-${resetNonce}`}  // ← 強制リマウント
          userId={uid}
          displayName={displayName}
          roomId={roomId}
          maxCards={maxCards}
          debugMode={debug}
        />

        <CodeRedeemer userKey={uid} onApplied={(newMax) => setMaxCards(newMax)} />
      </main>
    </div>
  )
}

// =========================
// ページ本体（Suspense で内側を包む）
// =========================
export default function BingoCardPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Loading…</div>}>
      <BingoCardPageInner />
    </Suspense>
  )
}
