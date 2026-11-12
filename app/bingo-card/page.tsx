// app/bingo-card/page.tsx
'use client'

import React, { Suspense, useEffect, useMemo, useState } from 'react'
import LandingPage from '../lp/page'
import { useSearchParams } from 'next/navigation'
import Image from 'next/image'
import SpecularButton from '../components/SpecularButton/SpecularButton'
import HexGlowBackground from '../components/HexGlowBackground/HexGlowBackground'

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
  const cols = COLUMN_RANGES.map(rng => shuffle(rng).slice(0, 5))
  const grid: CardCell[][] = Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (_, c) => ({ r, c, value: cols[c][r], marked: false })),
  )
  grid[2][2] = { r: 2, c: 2, value: null, marked: true } // FREE
  return grid
}

// ========= hooks =========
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
          parsed.forEach((row, r) =>
            row.forEach((cell, c) => (cell.marked = !!marks[r]?.[c])),
          )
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
        JSON.stringify(
          card.map(row =>
            row.map(({ r, c, value }) => ({ r, c, value, marked: false })),
          ),
        ),
      )
      localStorage.setItem(
        marksKey,
        JSON.stringify(card.map(row => row.map(cell => cell.marked))),
      )
    } catch {}
  }, [card, cardKey, marksKey])

  const regenerate = () => setCard(generateNewCard())
  return { card, setCard, regenerate }
}

// draw-screen で番号が出きってからカードに反映するための待ち時間
// draw-screen の取得間隔(1秒) + 抽選演出(3秒) + 通信の余裕 → 抽選から6.5秒後
// （draw-screen で数字が確定してから約2秒後にカードへ反映される）
const REVEAL_DELAY_MS = 6500
// draw-screen は1つずつ演出する(演出3秒 + 確定後1秒)ので、連続で抽選された時はこの間隔をあける
const REVEAL_GAP_MS = 4000

function useOfficialDraws(roomId: string) {
  // revealAt: この番号をカードに出してよい時刻(この端末の時計基準, ms)
  const [schedule, setSchedule] = useState<{ number: number; revealAt: number }[]>([])
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let mounted = true
    let inFlight = false // 前の取得が終わる前に次を送らない
    const fetchOnce = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const sentAt = Date.now()
        const res = await fetch(`/api/draw-number?room=${encodeURIComponent(roomId)}`, { cache: 'no-store' })
        if (!res.ok) return
        const json = await res.json()
        if (!mounted) return
        const receivedAt = Date.now()
        // サーバー時刻と端末時刻のズレ（端末の時計が狂っていても正しく待てるように）
        const serverNow = Number(json.serverNow)
        const offset = Number.isFinite(serverNow) ? serverNow - (sentAt + receivedAt) / 2 : 0

        const hist = ((json.history ?? []) as any[])
          .map(h => ({ number: Number(h.number), createdAt: new Date(h.createdAt).getTime() }))
          .filter(h => Number.isFinite(h.number) && Number.isFinite(h.createdAt))
          .sort((a, b) => a.createdAt - b.createdAt)

        let prev = -Infinity
        const next = hist.map(h => {
          const revealServer = Math.max(h.createdAt + REVEAL_DELAY_MS, prev + REVEAL_GAP_MS)
          prev = revealServer
          return { number: h.number, revealAt: revealServer - offset }
        })
        setSchedule(next)
        setNow(Date.now())
      } catch {
      } finally {
        inFlight = false
      }
    }
    fetchOnce()
    const id = setInterval(fetchOnce, 4000)
    return () => {
      mounted = false
      clearInterval(id)
    }
  }, [roomId])

  // まだ出していない番号があれば、その時刻ちょうどに再描画する
  useEffect(() => {
    const pending = schedule.filter(s => s.revealAt > now)
    if (pending.length === 0) return
    const wait = Math.min(...pending.map(s => s.revealAt)) - Date.now()
    const t = window.setTimeout(() => setNow(Date.now()), Math.max(0, wait) + 50)
    return () => window.clearTimeout(t)
  }, [schedule, now])

  return useMemo(
    () => new Set(schedule.filter(s => s.revealAt <= now).map(s => s.number)),
    [schedule, now],
  )
}

// ========= reset watcher =========
function useRoomResetWatcher(
  roomId: string,
  userKey: string,
  onRemoteReset: () => void,
  intervalMs = 5000,
) {
  const lastKey = `bingo-lastreset-${roomId}`

  useEffect(() => {
    let alive = true
    let timer: number | null = null

    const readLocal = () => Number(localStorage.getItem(lastKey) || '0') || 0
    const writeLocal = (v: number) => localStorage.setItem(lastKey, String(v))

    const tick = async () => {
      try {
        const res = await fetch(`/api/room-info?room=${encodeURIComponent(roomId)}`, { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        const serverVer: number = Number(data?.resetVersion || 0) || 0
        const localVer = readLocal()
        if (localVer === 0) {
          writeLocal(serverVer)
          return
        }
        if (serverVer > localVer) {
          writeLocal(serverVer)
          if (alive) onRemoteReset()
        }
      } catch {}
    }

    tick()
    timer = window.setInterval(tick, intervalMs)

    return () => {
      alive = false
      if (timer) window.clearInterval(timer)
    }
  }, [roomId, userKey, onRemoteReset, intervalMs])
}

function performLocalCardReset(userKey: string) {
  window.dispatchEvent(new CustomEvent('kdg:bingo:roomreset', { detail: { userKey } }))
}

// ========= visual helpers =========
function TiltCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative select-none rounded-3xl border border-[#ff8a1f]/50 bg-[#0e0905] ring-1 ring-[#ff8a1f]/20 shadow-[0_25px_60px_-10px_rgba(0,0,0,.7)]">
      {children}
    </div>
  )
}

// ========= bingo calc =========
function countBingosBy(card: CardCell[][], isFilled: (r: number, c: number) => boolean) {
  let c = 0
  for (let r = 0; r < 5; r++) if ([0, 1, 2, 3, 4].every(i => isFilled(r, i))) c++
  for (let i = 0; i < 5; i++) if ([0, 1, 2, 3, 4].every(r => isFilled(r, i))) c++
  if ([0, 1, 2, 3, 4].every(i => isFilled(i, i))) c++
  if ([0, 1, 2, 3, 4].every(i => isFilled(i, 4 - i))) c++
  return c
}

// ========= user bar =========
function UserBar(
  { displayName, onLogout, cardCount }: { displayName: string; onLogout: () => void; cardCount: number } & {
    picture?: string
  },
) {
  return (
    <div className="mb-3 flex items-center justify-between rounded-xl border border-white/30 bg-black/30 px-5 py-2 backdrop-blur-sm shadow-[0_2px_10px_rgba(255,255,255,0.08)]">
      <div className="flex items-center gap-3">
        <div className="font-semibold text-white/95 text-base tracking-wide drop-shadow-[0_1px_2px_rgba(255,255,255,0.2)]">
          {displayName}
        </div>
        <span
          className="rounded-md border border-white/25 bg-white/10 px-2 py-0.5 text-xs font-semibold text-white/80 shadow-[inset_0_0_6px_rgba(255,255,255,0.1)]"
          title="現在のカード枚数"
        >
          カード枚数: {cardCount}
        </span>
      </div>

      <button
        onClick={onLogout}
        className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-sm font-semibold text-white/90 hover:bg-white/15 active:scale-[0.98] transition"
      >
        ログアウト
      </button>
    </div>
  )
}

// ========= board =========
function BingoBoard({ userId, displayName, roomId, index, debugMode }: any) {
  const { card, setCard } = usePersistentCard(userId, index)
  const officialSet = useOfficialDraws(roomId)

  const [claiming, setClaiming] = useState(false)
  const [claimed, setClaimed] = useState(false)
  const [claimMsg, setClaimMsg] = useState<string | null>(null)

  // リセットイベントで自分のカードを再生成
  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ userKey: string }>
      const targetUser = ce?.detail?.userKey
      if (!targetUser || targetUser !== (userId ?? 'guest')) return
      setCard(generateNewCard())
      // リセット時は「BINGOを送信しました」などの表示と送信済み状態も消す
      setClaimed(false)
      setClaimMsg(null)
    }
    window.addEventListener('kdg:bingo:roomreset', handler as EventListener)
    return () => window.removeEventListener('kdg:bingo:roomreset', handler as EventListener)
  }, [userId, setCard])

  const toggle = (r: number, c: number) => {
    setCard(prev => {
      if (!prev) return prev
      const next = prev.map(row => row.map(cell => ({ ...cell })))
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

  // BINGO申告
  const sendBingoClaim = async () => {
    if (claiming || claimed || !isBingo) return
    setClaiming(true)
    setClaimMsg(null)
    try {
      const payload = {
        roomId,
        userId,
        displayName,
        nickname: displayName,
        cardIndex: index,
        bingoCount,
      }
      const res = await fetch('/api/bingo-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      let ok = res.ok
      if (!ok) {
        const qs = new URLSearchParams(
          Object.entries({
            roomId,
            userId,
            displayName,
            nickname: displayName,
            cardIndex: String(index),
            bingoCount: String(bingoCount),
          }),
        )
        const res2 = await fetch(`/api/bingo-claim?${qs.toString()}`, { method: 'GET' })
        ok = res2.ok
      }
      if (ok) {
        setClaimed(true)
        setClaimMsg('BINGOを送信しました')
      } else {
        setClaimMsg('送信に失敗しました')
      }
    } catch {
      setClaimMsg('ネットワークエラー')
    } finally {
      setClaiming(false)
    }
  }

  return (
    <section className="mt-2 mb-5">
      <div className="flex justify-center">
        <TiltCard>
          {/* カード本体：幅は常に画面内に収まる */}
          <div className="relative w-full max-w-[min(94vw,660px)] aspect-[1/1.25] p-4 sm:p-5 max-[360px]:aspect-[1/1.1] max-[360px]:p-3">
            <div className="absolute inset-3 rounded-[28px] border border-[#ff8a1f]/30 ring-1 ring-[#ff8a1f]/15" />
            <div className="mt-1 mb-2 text-center tracking-[0.06em]">
              <div className="flex items-center justify-center gap-2">
                <Image
                  src="/kdg.svg"
                  alt="KDG logo"
                  width={40}
                  height={40}
                  className="w-[clamp(60px,6vw,40px)] h-auto drop-shadow-[0_0_6px_rgba(255,255,255,.4)]"
                  priority
                />
                <span className="text-[clamp(24px,6.4vw,40px)] font-extrabold text-white drop-shadow-[0_2px_4px_rgba(255,255,255,.2)]">
                  BINGO CARD
                </span>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2 px-2">
              {['B', 'I', 'N', 'G', 'O'].map(h => (
                <div
                  key={h}
                  className="rounded-xl border border-[#ff8a1f]/60 bg-[#1a0f05] px-2 py-1.5 text-center text-[clamp(12px,3.8vw,17px)] font-extrabold text-[#ff8a1f] shadow-inner"
                >
                  {h}
                </div>
              ))}
            </div>

            {!card ? (
              <div className="grid grid-cols-5 gap-2 p-2 pt-3">
                {Array.from({ length: 25 }).map((_, i) => (
                  <div key={i} className="rounded-xl border border-white/30 bg-[#1a0f05] animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-2 p-2 pt-3">
                {card.map((row, r) =>
                  row.map((cell, c) => {
                    const isFree = cell.value === null
                    const isMarked = cell.marked
                    const isOfficial = cell.value !== null && officialSet.has(cell.value)

                    // FREE / 押した：オレンジで塗りつぶし（スタンプを押したような見た目）
                    // 出た番号(アシスト)：オレンジと見分けやすいシアンのネオン枠で「押せる」ことを示す
                    const base = isFree
                      ? 'bg-[#ff8a1f]/35 text-white border-[#ff8a1f]/70'
                      : isMarked
                      ? 'bg-[#ff8a1f]/50 text-white border-[#ff8a1f] shadow-[0_0_10px_rgba(255,138,31,.35)]'
                      : isOfficial
                      ? 'bg-[#3ee8ff]/[0.03] text-[#bff8ff] border border-[#3ee8ff]/45 shadow-[0_0_5px_rgba(62,232,255,.18)] [text-shadow:0_0_3px_rgba(62,232,255,.3)]'
                      : 'bg-white/12 text-white border-white/40'

                    return (
                      <button
                        key={`${r}-${c}`}
                        disabled={!isOfficial && !isFree}
                        onClick={() => toggle(r, c)}
                        className={`relative flex min-h-[50px] sm:min-h-[66px] max-[360px]:min-h-[46px] items-center justify-center rounded-2xl border font-bold text-[clamp(15px,4.8vw,24px)] transition active:scale-[0.98] disabled:opacity-60 ${base}`}
                      >
                        {isFree ? 'FREE' : cell.value}
                      </button>
                    )
                  }),
                )}
              </div>
            )}


            {/* BINGO ボタン：カードの前面・中央に大きく表示（色はカードの枠・背景に合わせる） */}
            {(isBingo || !!claimMsg) && (
              <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2">
                {isBingo && (
                  // 枠線はログイン画面のボタン(SpecularButton)と同じ設定。背景だけ数字が透けないよう暗くしている
                  <SpecularButton
                    size="lg"
                    radius={18}
                    tint="#0e0905"
                    tintOpacity={0.95}
                    textColor="#ffffff"
                    lineColor="#ffffff"
                    baseColor="#ff822b"
                    intensity={1}
                    idleIntensity={0.35}
                    shineSize={10}
                    shineFade={34}
                    thickness={1.2}
                    glow={1}
                    followMouse
                    proximity={250}
                    onClick={sendBingoClaim}
                    disabled={claiming || claimed}
                    data-ripple
                    className="pointer-events-auto w-[80%] max-w-[420px] font-black tracking-[0.12em] [text-shadow:0_0_8px_rgba(255,255,255,.35)]"
                    // 送信後(disabled)も半透明にせず、後ろの数字が透けないようにする
                    style={{ fontSize: 'clamp(26px, 8vw, 40px)', fontWeight: 900, paddingTop: 16, paddingBottom: 16, opacity: 1 }}
                  >
                    {claimed ? 'SENT' : claiming ? 'SENDING…' : 'BINGO!'}
                  </SpecularButton>
                )}
                {!!claimMsg && (
                  <p className="rounded-full bg-[#0e0905]/85 px-3 py-1 text-sm text-[#ffb066]">{claimMsg}</p>
                )}
              </div>
            )}
          </div>
        </TiltCard>
      </div>
    </section>
  )
}

// ========= code input =========
// コード入力でカードを増やす機能は無効化中
/*
function CodeRedeemer({ userKey, onApplied }: { userKey: string; onApplied?: (n: number) => void }) {
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const norm = (v: string) => v.replace(/\s+/g, '').toUpperCase()
  const isValid = code.trim().length > 0

  // メッセージ自動クリア
  useEffect(() => {
    if (!msg) return
    const timer = setTimeout(() => setMsg(''), 3000)
    return () => clearTimeout(timer)
  }, [msg])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValid || loading) return
    setMsg('')
    setLoading(true)
    try {
      const res = await fetch('/api/redeem-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: norm(code), userKey }),
      })

      const data = await res.json().catch(() => ({} as any))
      if (!res.ok) {
        if (data?.error === 'invalid_code') setMsg('無効なコードです')
        else if (data?.error === 'already_redeemed_this_code') setMsg('このコードは既に使用済みです')
        else setMsg('エラーが発生しました')
        return
      }

      const added = Number.isFinite(Number(data?.added)) ? Number(data.added) : 1
      const cur = Number(localStorage.getItem(`bingo-maxcards-v2-${userKey}`) || 1)
      const newMax = Math.min(3, cur + added)
      localStorage.setItem(`bingo-maxcards-v2-${userKey}`, String(newMax))
      onApplied?.(newMax)
      setCode('')
      setMsg('コードを適用しました')
    } catch {
      setMsg('通信エラー')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className="relative mx-auto mt-3 w-full max-w-[min(94vw,660px)] rounded-[28px] border border-white/30 ring-1 ring-white/20 bg-white/5 backdrop-blur-md p-4 text-white shadow-[0_0_8px_rgba(255,255,255,.04)] max-[360px]:p-3 transition-all"
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="text-[15px] font-semibold tracking-wide text-white/90">カード追加</span>
        <div className="h-px flex-1 bg-white/25" />
      </div>

      <div className="flex gap-3 max-[360px]:flex-col">
        <input
          value={code}
          onChange={e => setCode(norm(e.target.value))}
          className="w-full rounded-xl border border-white/30 bg-white/10 backdrop-blur-sm px-3 py-2.5 text-white placeholder-white/50 outline-none focus:border-[#ff8a1f]/70 focus:ring-1 focus:ring-[#ff8a1f]/30 focus:shadow-[0_0_10px_rgba(255,138,31,.25)] transition-all max-[360px]:text-[14px] max-[360px]:py-2"
          placeholder="コードを入力"
          inputMode="text"
          autoComplete="off"
        />
        <button
          disabled={!isValid || loading}
          className="whitespace-nowrap rounded-xl bg-gradient-to-r from-[#ff8a1f]/90 to-[#ff5a00]/90 px-4 py-2.5 font-semibold text-white shadow-[0_0_16px_rgba(255,138,31,.25)] hover:opacity-95 active:scale-[0.98] disabled:opacity-40 transition-all max-[360px]:w-full max-[360px]:py-2 max-[360px]:text-[14px]"
        >
          {loading ? '適用中…' : '適用'}
        </button>
      </div>

      {msg && (
        <p className="mt-2 text-sm text-[#ffb066] drop-shadow-[0_0_4px_rgba(255,138,31,.3)]">
          {msg}
        </p>
      )}
    </form>
  )
}
*/

// ========= main page =========
function BingoCardPageInner() {
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    fetch('/api/auth/profile')
      .then(async r => {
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
  const picture: string | undefined = user?.picture ?? undefined

  const { maxCards /*, setMaxCards */ } = useMaxCards(uid, 1)

  // room-reset監視→ローカル初期化
  useRoomResetWatcher(roomId, uid, () => {
    performLocalCardReset(uid)
  }, 4000)

  const onLogout = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const returnTo = `${origin}/`
    window.location.href = `/api/auth/logout?returnTo=${encodeURIComponent(returnTo)}`
  }

  if (loading)
    return (
      <div className="fixed inset-0 h-[100svh] flex items-center justify-center bg-[#0e0905] text-white">
        Loading...
      </div>
    )
  if (!user) return <LandingPage />

  return (
    // ★ ここを「画面ピッタリのスクロールコンテナ」にする
    <div className="fixed inset-0 overflow-y-auto overflow-x-hidden bg-[#0b0b0b] text-white">
      {/* 背景：ログイン画面と同じ六角形グリッド（BINGO! を押すと光が広がる） */}
      <HexGlowBackground
        fullscreen={false}
        className="fixed inset-0"
        config={{ rippleSelector: '[data-ripple]' }}
      />

      <main className="relative z-10 mx-auto min-h-[100svh] max-w-screen-md px-3 py-3 flex flex-col">
        <UserBar displayName={displayName} picture={picture} onLogout={onLogout} cardCount={maxCards} />

        {/* コード入力欄を外した分、下に空きが出ないよう残りの高さの中で縦中央に置く */}
        <div className="flex flex-1 flex-col justify-center">

        {/* 横スライダー（カード切り替え） */}
        <div className="-mx-3 pb-2">
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory px-3 no-scrollbar">
            {Array.from({ length: maxCards }).map((_, i) => (
              <div key={i} className="min-w-full snap-center">
                <BingoBoard userId={uid} displayName={displayName} roomId={roomId} index={i} debugMode={debug} />
              </div>
            ))}
          </div>
        </div>

        {/* <CodeRedeemer userKey={uid} onApplied={n => setMaxCards(n)} /> */}

        {/* インジケータ */}
        <div className="mt-2 flex justify-center gap-1">
          {Array.from({ length: maxCards }).map((_, i) => (
            <span key={i} className="h-1.5 w-1.5 rounded-full bg-white/40" />
          ))}
        </div>

        <p className="mt-3 text-center text-xs text-white/100">KDG presents.</p>
        </div>
      </main>
    </div>
  )
}

export default function BingoCardPage() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 h-[100svh] flex items-center justify-center bg-[#0e0905] text-white">
          Loading…
        </div>
      }
    >
      <BingoCardPageInner />
    </Suspense>
  )
}
