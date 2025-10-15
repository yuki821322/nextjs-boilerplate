'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Navbar from './components/navbar'
import LandingPage from './components/landing-page'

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
function useMaxCards(userKey: string, primingDefault = 3) {
  const storageKey = `bingo-maxcards-${userKey}`
  const [maxCards, setMaxCards] = useState<number>(1)

  useEffect(() => {
    const read = () => {
      const raw = localStorage.getItem(storageKey)
      if (raw == null) {
        localStorage.setItem(storageKey, String(primingDefault))
        setMaxCards(primingDefault)
      } else {
        const val = Math.max(1, Number(raw || 1))
        setMaxCards(Number.isFinite(val) ? val : 1)
      }
    }
    try { read() } catch {}
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey) read()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey, primingDefault])

  const write = (n: number) => {
    const v = Math.max(1, Math.min(3, Math.floor(n)))
    localStorage.setItem(storageKey, String(v))
    setMaxCards(v)
  }

  return { maxCards, setMaxCards: write }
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
// 抽選履歴（仮：8秒ごと）
// =========================
function useOfficialDraws() {
  const [draws, setDraws] = useState<number[]>([])
  useEffect(() => {
    let mounted = true
    const fetchOnce = async () => {
      try {
        const res = await fetch('/api/draw-number', { cache: 'no-store' })
        if (!res.ok) return
        const json = await res.json()
        if (mounted) setDraws((json.history ?? []).map((h: any) => h.number))
      } catch {}
    }
    fetchOnce()
    const id = setInterval(fetchOnce, 8000)
    return () => { mounted = false; clearInterval(id) }
  }, [])
  return new Set(draws)
}

// =========================
// チルト + シャイン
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
  const { ref, style, onMove, onLeave } = useTilt(12)
  return (
    <div style={{ perspective: '1200px' }}>
      <div
        ref={ref as any}
        onMouseMove={onMove as any}
        onMouseLeave={onLeave}
        onTouchMove={onMove as any}
        onTouchEnd={onLeave}
        style={{ transformStyle: 'preserve-3d', ...style }}
        className="relative rounded-2xl border bg-white shadow-lg ring-1 ring-gray-200 transition-transform duration-150 will-change-transform hover:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.35)]"
      >
        <span
          className="pointer-events-none absolute inset-0 rounded-2xl"
          style={{
            background:
              `radial-gradient(900px 300px at var(--shine-x,50%) var(--shine-y,50%), rgba(255,255,255,0.45), rgba(255,255,255,0.06) 42%, transparent 68%)`,
            mixBlendMode: 'screen',
          }}
        />
        <span
          className="pointer-events-none absolute inset-[-1px] rounded-2xl blur-[2px]"
          style={{
            background:
              'conic-gradient(at 50% 50%, #a5b4fc, transparent 25%, #f0abfc 50%, transparent 75%, #a5b4fc)',
            opacity: 0.18,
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
      const added = Number.isFinite(Number(data?.added)) ? Number(data.added) : expectedAdd
      const cur = Number(localStorage.getItem(`bingo-maxcards-${userKey}`) || 1)
      const newMax = Math.min(3, cur + added)
      localStorage.setItem(`bingo-maxcards-${userKey}`, String(newMax))
      setMsg(`カード +${added}枚（最大${newMax}枚）`)
      onApplied?.(newMax)
      setCode('')
    } catch {
      setMsg('認証エラー')
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-4 max-w-md rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
      <label className="block text-sm font-medium text-gray-700">商品コード（+1 / +2）</label>
      <div className="mt-2 flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(norm(e.target.value))}
          placeholder="例: ADD1-ABCD / ADD2-WXYZ"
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
// ビンゴボード
// =========================
function BingoBoard({ userId, index }: { userId: string | null; index: number }) {
  const { card, setCard, regenerate } = usePersistentCard(userId, index)
  const officialSet = useOfficialDraws()
  const toggle = (r: number, c: number) => {
    setCard(prev => {
      if (!prev) return prev
      const next = prev.map(row => row.map(cell => ({ ...cell })))
      next[r][c].marked = !next[r][c].marked
      return next
    })
  }
  return (
    <section className="mt-4">
      <div className="flex justify-center">
        <TiltCard>
          <div className="w-[min(94vw,82vh)] aspect-square p-2">
            <div className="grid grid-cols-5 gap-2 p-1">
              {['B', 'I', 'N', 'G', 'O'].map(h => (
                <div key={h} className="rounded-xl bg-gray-100 py-2 text-center text-xl font-extrabold text-gray-800 ring-1 ring-gray-200">
                  {h}
                </div>
              ))}
            </div>
            {!card ? (
              <div className="grid h-[calc(100%-3.25rem)] grid-cols-5 gap-2 p-1">
                {Array.from({ length: 25 }).map((_, i) => (
                  <div key={i} className="rounded-xl border border-gray-200 bg-gray-100 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid h-[calc(100%-3.25rem)] grid-cols-5 gap-2 p-1">
                {card.map((row, r) =>
                  row.map((cell, c) => {
                    const isFree = cell.value === null
                    const isMarked = cell.marked
                    const official = cell.value !== null && officialSet.has(cell.value)
                    const base = isFree
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : isMarked
                      ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                      : 'border-gray-300 bg-white text-gray-800'
                    return (
                      <button
                        key={`${r}-${c}`}
                        onClick={() => toggle(r, c)}
                        className={`relative flex items-center justify-center rounded-xl border text-2xl font-bold transition active:scale-[0.98] ${base} ${
                          official ? 'ring-2 ring-indigo-400' : 'ring-0'
                        }`}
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
    </section>
  )
}

// =========================
// カードカルーセル
// =========================
function CardsCarousel({ userId }: { userId: string }) {
  const { maxCards } = useMaxCards(userId, 3)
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
      <div ref={ref} onScroll={onScroll} className="w-full overflow-x-auto snap-x snap-mandatory scroll-smooth">
        <div className="flex" style={{ width: '100%', scrollSnapType: 'x mandatory' }}>
          {Array.from({ length: maxCards }).map((_, i) => (
            <div key={i} className="w-full shrink-0 snap-center px-2">
              <BingoBoard userId={userId} index={i} />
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

// =========================
// ページ本体
// =========================
export default function BingoCardPage() {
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

  if (loading) return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  if (!user) return <LandingPage />
  const key = user.sub || user.email || 'guest'
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="mx-auto max-w-screen-md px-4 pb-8 pt-4 sm:pt-6">
        <h1 className="text-center text-3xl font-bold text-gray-800">Mobile Bingo</h1>
        <p className="mt-2 text-center text-gray-500">Welcome, {user.name || user.email}</p>
        <CodeRedeemer userKey={key} />
        <CardsCarousel userId={key} />
      </main>
    </div>
  )
}

// =========================
// ビンゴ数カウント
// =========================
function countBingos(card: CardCell[][]): number {
  let c = 0
  for (let r = 0; r < 5; r++) if (card[r].every(v => v.marked)) c++
  for (let i = 0; i < 5; i++) if (card.every(r => r[i].marked)) c++
  if ([0, 1, 2, 3, 4].every(i => card[i][i].marked)) c++
  if ([0, 1, 2, 3, 4].every(i => card[i][4 - i].marked)) c++
  return c
}
