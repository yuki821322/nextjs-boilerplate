'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Navbar from '../components/navbar'
import LandingPage from '../components/landing-page'

// Helpers
const range = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, i) => start + i)
function shuffle<T>(arr: T[]) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const COLUMN_RANGES = [ range(1,15), range(16,30), range(31,45), range(46,60), range(61,75) ]

type CardCell = { r: number; c: number; value: number | null; marked: boolean }

function generateNewCard(): CardCell[][] {
  const cols = COLUMN_RANGES.map(rng => shuffle(rng).slice(0, 5))
  const grid: CardCell[][] = Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (_, c) => ({ r, c, value: cols[c][r], marked: false }))
  )
  grid[2][2] = { r: 2, c: 2, value: null, marked: true } // FREE
  return grid
}

function usePersistentCard(userId: string | null) {
  const cardKey = useMemo(() => `bingo-card-${userId ?? 'guest'}`, [userId])
  const marksKey = useMemo(() => `bingo-marks-${userId ?? 'guest'}`, [userId])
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
    } catch (e) {
      console.warn('Failed loading saved card', e)
    }
    setCard(generateNewCard())
  }, [cardKey, marksKey])

  useEffect(() => {
    if (!card) return
    try {
      localStorage.setItem(
        cardKey,
        JSON.stringify(card.map(row => row.map(({ r, c, value }) => ({ r, c, value, marked: false }))))
      )
      localStorage.setItem(marksKey, JSON.stringify(card.map(row => row.map(cell => cell.marked))))
    } catch (e) {
      console.warn('Failed saving card', e)
    }
  }, [card, cardKey, marksKey])

  const regenerate = () => setCard(generateNewCard())
  return { card, setCard, regenerate }
}

// 公式抽選を定期取得（8秒毎）
function useOfficialDraws() {
  const [draws, setDraws] = useState<number[]>([])
  useEffect(() => {
    let mounted = true
    const fetchOnce = async () => {
      const res = await fetch('/api/draw-number', { cache: 'no-store' })
      if (!res.ok) return
      const json = await res.json()
      if (mounted) setDraws((json.history ?? []).map((h: any) => h.number))
    }
    fetchOnce()
    const id = setInterval(fetchOnce, 8000)
    return () => { mounted = false; clearInterval(id) }
  }, [])
  return new Set(draws)
}

export default function BingoCardPage() {
  const [user, setUser] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth/profile')
        if (res.ok) {
          const u = await res.json()
          setUser(u)
        }
      } catch {}
      finally { setIsLoading(false) }
    }
    checkAuth()
  }, [])

  if (isLoading) return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  if (!user) return <LandingPage />

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-indigo-50">
      <Navbar />
      <main className="mx-auto max-w-screen-md px-4 pb-8 pt-4 sm:pt-6">
        <h1 className="text-center text-3xl font-bold text-purple-700 drop-shadow-sm">🎉 Mobile Bingo</h1>
        <p className="mt-2 text-center text-purple-500">Welcome, {user.name || user.email}</p>
        <BingoBoard userId={user.sub || user.user_id || user.email || 'guest'} />
      </main>
    </div>
  )
}

function BingoBoard({ userId }: { userId: string | null }) {
  const { card, setCard, regenerate } = usePersistentCard(userId)
  const officialSet = useOfficialDraws() // 公式抽選セット

  const bingoCount = useMemo(() => (card ? countBingos(card) : 0), [card])

  const toggle = (r: number, c: number) => {
    setCard(prev => {
      if (!prev) return prev
      const next = prev.map(row => row.map(cell => ({ ...cell })))
      const cell = next[r][c]
      cell.marked = !cell.marked
      return next
    })
  }

  const clearMarks = () => {
    setCard(prev => prev?.map(row => row.map(cell => ({ ...cell, marked: cell.value === null ? true : false }))) || null)
  }

  return (
    <section className="mt-6">
      <div className="flex items-center justify-center gap-3">
        <button
          onClick={regenerate}
          className="rounded-xl bg-gradient-to-r from-pink-400 to-purple-500 px-4 py-2 text-white shadow-md transition hover:scale-105 hover:from-pink-500 hover:to-purple-600"
        >
          🔁 New Card
        </button>
        <button
          onClick={clearMarks}
          className="rounded-xl border border-purple-300 bg-white/70 px-4 py-2 text-purple-700 shadow-sm backdrop-blur transition hover:scale-105"
        >
          ♻️ Clear Marks
        </button>
      </div>

      <p className="mt-2 text-center text-xs text-gray-500">
        公式抽選済み {officialSet.size} / 75
      </p>

      <div className="mt-4 flex justify-center">
        <div
          className="w-[min(94vw,82vh)] aspect-square select-none rounded-3xl bg-white/80 p-2 shadow-xl backdrop-blur-sm ring-1 ring-purple-200"
          aria-label="Bingo Board"
        >
          <div className="grid grid-cols-5 gap-2 p-1">
            {['B', 'I', 'N', 'G', 'O'].map(h => (
              <div key={h} className="rounded-2xl bg-gradient-to-b from-purple-200 to-purple-100 py-2 text-center text-xl font-extrabold text-purple-700 ring-1 ring-purple-300">
                {h}
              </div>
            ))}
          </div>

          {!card ? (
            <div className="grid h-[calc(100%-3.25rem)] grid-cols-5 gap-2 p-1">
              {Array.from({ length: 25 }).map((_, i) => (
                <div key={i} className="rounded-2xl border-2 border-purple-100 bg-white/50 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid h-[calc(100%-3.25rem)] grid-cols-5 gap-2 p-1">
              {card.map((row, r) =>
                row.map((cell, c) => {
                  const official = cell.value !== null && officialSet.has(cell.value)
                  return (
                    <button
                      key={`${r}-${c}`}
                      onClick={() => toggle(r, c)}
                      className={[
                        'relative flex items-center justify-center rounded-2xl border-2 text-2xl font-bold transition active:scale-[0.98] focus:outline-none',
                        cell.value === null
                          ? 'border-emerald-400 bg-emerald-100 text-emerald-700 shadow-inner'
                          : cell.marked
                          ? 'border-purple-400 bg-purple-100 text-purple-700 shadow-inner'
                          : 'border-purple-200 bg-white/80 text-purple-800',
                        official ? 'ring-2 ring-indigo-400' : '',
                      ].join(' ')}
                      aria-pressed={cell.marked}
                    >
                      {cell.value === null ? (
                        <span className="pointer-events-none select-none">FREE</span>
                      ) : (
                        <span className="pointer-events-none select-none">{cell.value}</span>
                      )}
                      {cell.marked && (
                        <span className="pointer-events-none absolute right-2 top-2 text-base">✔</span>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          )}
        </div>
      </div>

      <p className="mt-3 text-center text-sm text-purple-600">Bingos: {bingoCount}</p>
    </section>
  )
}

function countBingos(card: CardCell[][]): number {
  let count = 0
  for (let r = 0; r < 5; r++) if (card[r].every(c => c.marked)) count++
  for (let c = 0; c < 5; c++) if (card.every(row => row[c].marked)) count++
  if ([0,1,2,3,4].every(i => card[i][i].marked)) count++
  if ([0,1,2,3,4].every(i => card[i][4-i].marked)) count++
  return count
}
