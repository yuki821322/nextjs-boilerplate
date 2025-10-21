// app/draw-screen/page.tsx
'use client'

import { useEffect, useRef, useState } from 'react'

type BingoLetter = 'B' | 'I' | 'N' | 'G' | 'O'
type DrawRecordRaw = { number: number | string }

const ALL_COLS = [
  { key: 'B' as const, range: [1, 15] as const },
  { key: 'I' as const, range: [16, 30] as const },
  { key: 'N' as const, range: [31, 45] as const },
  { key: 'G' as const, range: [46, 60] as const },
  { key: 'O' as const, range: [61, 75] as const },
]

export default function DrawScreen() {
  // ===== Query =====
  const params =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const roomParam = params?.get('room') ?? params?.get('game') ?? 'default'

  // ===== States =====
  const [isLoading, setIsLoading] = useState(true)
  const [numbers, setNumbers] = useState<number[]>([]) // 履歴（古→新で末尾が最新）
  const latest: number | undefined = numbers[numbers.length - 1]

  // 表示用の「今見せている数字」（ロール中はランダム、確定時は latest）
  const [displayNumber, setDisplayNumber] = useState<number | null>(null)
  const [isRolling, setIsRolling] = useState(false)

  // 景品情報（API がなければ null のまま表示を「未設定」に）
  const [prizeTotal, setPrizeTotal] = useState<number | null>(null)
  const [prizeRemain, setPrizeRemain] = useState<number | null>(null)

  // 効果音
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const readyToPlay = useRef(false)

  // 直前の履歴長さ（新規出目を検知するため）
  const prevLenRef = useRef(0)

  // ===== Fullscreen =====
  const enterFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
    } catch {}
  }

  // ===== Audio setup =====
  useEffect(() => {
    audioRef.current = new Audio('/sounds/ding.mp3')
    const onUserGesture = () => {
      readyToPlay.current = true
    }
    window.addEventListener('click', onUserGesture, { once: true })
    return () => window.removeEventListener('click', onUserGesture)
  }, [])

  // ===== Fetch draw history (initial + 5s polling) =====
  useEffect(() => {
    let mounted = true
    let timer: number | null = null
    const ctrl = new AbortController()

    const fetchOnce = async () => {
      try {
        const res = await fetch(
          `/api/draw-number?room=${encodeURIComponent(roomParam)}`,
          { cache: 'no-store', signal: ctrl.signal },
        )
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const json = await res.json()

        const next: number[] = ((json?.history ?? []) as DrawRecordRaw[])
          .map((r) => Number(r.number))
          .filter((n) => Number.isFinite(n) && n >= 1 && n <= 75)
          .reverse()

        setNumbers((prev) => next)
      } catch (e: any) {
        if (e?.name !== 'AbortError') console.error('[fetch draw history]', e)
      } finally {
        if (mounted) setIsLoading(false)
      }
    }

    fetchOnce()
    timer = window.setInterval(fetchOnce, 5000)
    return () => {
      mounted = false
      if (timer) window.clearInterval(timer)
      ctrl.abort()
    }
  }, [roomParam])

  // ===== Fetch prize info (every 10s; optional API) =====
  useEffect(() => {
    let timer: number | null = null
    const ctrl = new AbortController()

    const fetchPrizes = async () => {
      try {
        const res = await fetch(`/api/prizes?room=${encodeURIComponent(roomParam)}`, {
          cache: 'no-store',
          signal: ctrl.signal,
        })
        if (!res.ok) return
        const data = await res.json()
        // 期待する形: { total: number, remaining: number }
        if (typeof data?.total === 'number') setPrizeTotal(data.total)
        if (typeof data?.remaining === 'number') setPrizeRemain(data.remaining)
      } catch {}
    }

    fetchPrizes()
    timer = window.setInterval(fetchPrizes, 10000)

    return () => {
      if (timer) window.clearInterval(timer)
      ctrl.abort()
    }
  }, [roomParam])

  // ===== Rolling animation on new number =====
  useEffect(() => {
    const prevLen = prevLenRef.current
    const currLen = numbers.length

    // 初回ロード: 最新があれば確定表示
    if (prevLen === 0 && currLen > 0) {
      setDisplayNumber(numbers[currLen - 1] ?? null)
      prevLenRef.current = currLen
      return
    }

    // 新規出目が追加された時だけロール → 確定音
    if (currLen > prevLen && currLen > 0) {
      const finalNum = numbers[currLen - 1]!
      startRolling(finalNum)
    }

    prevLenRef.current = currLen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numbers])

  const startRolling = (finalNum: number) => {
    setIsRolling(true)
    const start = Date.now()
    const duration = 1200 // ms
    const tick = 60 // ms
    const drawnSet = new Set(numbers) // 既出は避けてもOKだが、見た目重視で全体から

    const id = window.setInterval(() => {
      const elapsed = Date.now() - start
      if (elapsed >= duration) {
        window.clearInterval(id)
        setIsRolling(false)
        setDisplayNumber(finalNum)
        if (readyToPlay.current) {
          audioRef.current?.play().catch(() => {})
        }
        return
      }
      // ランダム数（1..75）
      let r = randInt(1, 75)
      // 既出ばかり出るのが嫌なら一定確率で未出を優先
      if (Math.random() < 0.6) {
        for (let i = 0; i < 10; i++) {
          const candidate = randInt(1, 75)
          if (!drawnSet.has(candidate)) {
            r = candidate
            break
          }
        }
      }
      setDisplayNumber(r)
    }, tick)
  }

  // ===== Utils =====
  const letterOf = (n: number): BingoLetter =>
    n <= 15 ? 'B' : n <= 30 ? 'I' : n <= 45 ? 'N' : n <= 60 ? 'G' : 'O'

  const isShownLatest = (n: number) => displayNumber != null && n === displayNumber

  return (
    <div className="fixed inset-0 z-[100] bg-gradient-to-br from-gray-50 to-gray-100 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="w-full flex items-center justify-between px-4 md:px-6 py-3">
        <h1 className="text-2xl md:text-3xl font-black tracking-wide">BINGO 抽選スクリーン</h1>
        <div className="flex items-center gap-3">
          <div className="text-sm md:text-base text-gray-600">
            Room: <span className="font-mono">{roomParam}</span>
          </div>
          <button
            onClick={enterFullscreen}
            className="hidden sm:inline-flex px-3 py-1.5 rounded-xl border bg-white shadow text-sm hover:bg-gray-50"
          >
            フルスクリーン
          </button>
        </div>
      </header>

      {/* Main: 3 cols */}
      <section className="w-full grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 px-4 md:px-6 flex-1 min-h-0">
        {/* 最新表示（中央の大きいやつ） */}
        <div className="lg:col-span-2 min-h-0">
          <div className="rounded-3xl shadow p-4 md:p-8 bg-white h-full flex items-center justify-center relative overflow-hidden">
            {/* うっすら模様 */}
            <div className="pointer-events-none absolute inset-0 opacity-5 bg-[radial-gradient(circle,black_1px,transparent_1px)] [background-size:16px_16px]" />
            {isLoading ? (
              <span className="text-lg md:text-xl text-gray-500">読み込み中…</span>
            ) : displayNumber ? (
              <div className="text-center">
                <div className="text-xs md:text-sm text-gray-500 mb-2">
                  {isRolling ? '抽選中…' : '最新の番号'}
                </div>
                <div className="font-black tracking-widest leading-none will-change-transform">
                  <span className="align-middle text-[min(10vw,10vh)] mr-[1vw] transition-transform duration-150">
                    {letterOf(displayNumber)}
                  </span>
                  {/* ロール中は軽く上下アニメで臨場感 */}
                  <span
                    className={[
                      'align-middle text-[min(22vw,22vh)] tabular-nums inline-block',
                      isRolling ? 'animate-bounce [animation-duration:600ms]' : '',
                    ].join(' ')}
                  >
                    {displayNumber}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-xl md:text-2xl text-gray-500">まだ番号は出ていません</div>
            )}
          </div>
        </div>

        {/* 右ペイン：上=景品、下=直近出目 */}
        <aside className="lg:col-span-1 min-h-0">
          <div className="h-full flex flex-col gap-4 md:gap-6">
            {/* 上：景品の残り（半分の高さ） */}
            <div className="rounded-2xl shadow p-4 md:p-6 bg-white flex-1 min-h-0 flex flex-col">
              <div className="text-sm md:text-base text-gray-500 mb-2">景品の残り</div>
              {prizeTotal == null || prizeRemain == null ? (
                <div className="flex-1 grid place-items-center">
                  <div className="text-gray-400">未設定</div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center">
                  <div className="text-5xl md:text-6xl font-black tabular-nums">{prizeRemain}</div>
                  <div className="mt-2 text-xs md:text-sm text-gray-600">
                    残り / 全体: <span className="font-semibold">{prizeRemain}</span> /{' '}
                    <span className="font-semibold">{prizeTotal}</span>
                  </div>
                  {/* 進捗バー */}
                  <div className="w-full mt-4">
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500"
                        style={{
                          width:
                            prizeTotal > 0
                              ? `${Math.max(0, Math.min(100, ((prizeTotal - prizeRemain) / prizeTotal) * 100))}%`
                              : '0%',
                        }}
                      />
                    </div>
                    <div className="mt-1 text-[10px] text-gray-500 text-right">
                      {prizeTotal > 0
                        ? `達成 ${(Math.max(
                            0,
                            Math.min(100, ((prizeTotal - prizeRemain) / prizeTotal) * 100),
                          )).toFixed(0)}%`
                        : '—'}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 下：直近の出目（半分の高さ） */}
            <div className="rounded-2xl shadow p-4 md:p-6 bg-white flex-1 min-h-0 flex flex-col">
              <div className="text-sm md:text-base text-gray-500 mb-3">直近の出目</div>
              <ul className="space-y-2 overflow-auto pr-1 flex-1">
                {[...numbers].reverse().slice(0, 15).map((n, i) => (
                  <li
                    key={`${n}:${i}`}
                    className="flex items-center justify-between border-b last:border-none pb-2"
                    title={`${letterOf(n)} ${n}`}
                  >
                    <span
                      className={[
                        'text-base md:text-lg font-semibold tabular-nums',
                        isShownLatest(n) ? 'text-emerald-600' : '',
                      ].join(' ')}
                    >
                      {n}
                    </span>
                    <span className="text-xs md:text-sm text-gray-500">{letterOf(n)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </section>

      {/* 盤面（1..75） */}
      <section className="w-full px-4 md:px-6 mt-4 md:mt-6 overflow-hidden">
        <div className="rounded-3xl shadow p-3 md:p-5 bg-white">
          <div className="grid grid-cols-5 gap-3 md:gap-4">
            {ALL_COLS.map((col) => (
              <div key={col.key}>
                <div className="text-center text-xl md:text-2xl font-extrabold mb-2">{col.key}</div>
                <div className="grid grid-cols-5 gap-2 md:gap-3">
                  {range(col.range[0], col.range[1]).map((n) => {
                    const hit = numbers.includes(n)
                    return (
                      <div
                        key={n}
                        className={[
                          'aspect-square rounded-xl flex items-center justify-center border select-none font-semibold',
                          'text-[min(3.2vw,3.2vh)] md:text-[min(2.4vw,2.4vh)]',
                          hit
                            ? 'bg-black text-white border-black'
                            : 'bg-gray-100 text-gray-700 border-gray-200',
                          isShownLatest(n) ? 'ring-4 md:ring-6 ring-offset-2 ring-emerald-400' : '',
                        ].join(' ')}
                        title={`${letterOf(n)} ${n}`}
                      >
                        {n}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 注意書き */}
      <footer className="w-full text-center text-xs md:text-sm text-gray-500 mt-4 pb-3 px-4 md:px-6">
        この画面は読み取り専用です。抽選の開始/停止・番号の送出は管理画面から行ってください。
      </footer>

      {/* 効果音プレイヤー */}
      <audio ref={audioRef} className="hidden" />
    </div>
  )
}

function range(a: number, b: number) {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}
function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}
