// app/draw-screen/page.tsx
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

export default function DrawScreen() {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const roomParam = params?.get('room') ?? params?.get('game') ?? 'default'

  const [isLoading, setIsLoading] = useState(true)
  const [numbers, setNumbers] = useState<number[]>([])
  const latest = numbers[numbers.length - 1]

  // 効果音（自動再生ブロック回避のため、ユーザー操作で一度再生許可を取る）
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const readyToPlay = useRef(false)

  useEffect(() => {
    audioRef.current = new Audio('/sounds/ding.mp3') // /public/sounds/ding.mp3 を置く
    const onUserGesture = () => {
      readyToPlay.current = true
    }
    window.addEventListener('click', onUserGesture, { once: true })
    return () => window.removeEventListener('click', onUserGesture)
  }, [])

  // 初回ロード + 5秒ポーリング（アンマウント時に中止）
  useEffect(() => {
    let mounted = true
    let timer: number | null = null
    const ctrl = new AbortController()

    const fetchOnce = async () => {
      try {
        const res = await fetch(`/api/draw-number?room=${encodeURIComponent(roomParam)}`, {
          cache: 'no-store',
          signal: ctrl.signal,
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const json = await res.json()
        const next: number[] = (json?.history ?? []).map((r: any) => r.number).reverse() // 古→新
        setNumbers(prev => {
          if (prev.length && next.length > prev.length && readyToPlay.current) {
            audioRef.current?.play().catch(() => {})
          }
          return next
        })
      } catch (e) {
        if ((e as any)?.name !== 'AbortError') {
          console.error('[fetch draw history]', e)
        }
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

  // 1..75 の全マス（BINGO 列の範囲）
  const ALL = useMemo(
    () => [
      { key: 'B', range: [1, 15] as const },
      { key: 'I', range: [16, 30] as const },
      { key: 'N', range: [31, 45] as const },
      { key: 'G', range: [46, 60] as const },
      { key: 'O', range: [61, 75] as const },
    ],
    [],
  )

  const isLatest = (n: number) => latest === n
  const letterOf = (n: number): 'B' | 'I' | 'N' | 'G' | 'O' =>
    n <= 15 ? 'B' : n <= 30 ? 'I' : n <= 45 ? 'N' : n <= 60 ? 'G' : 'O'

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center px-4 py-6">
      {/* ヘッダー */}
      <header className="w-full max-w-6xl flex items-center justify-between mb-4">
        <h1 className="text-2xl md:text-3xl font-bold tracking-wide">BINGO 抽選スクリーン</h1>
        <div className="text-sm md:text-base text-gray-600">
          Room: <span className="font-mono">{roomParam}</span>
        </div>
      </header>

      {/* メイン表示（最新の数字をドーン） */}
      <section className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <div className="rounded-2xl shadow p-6 bg-white aspect-video flex items-center justify-center">
            {isLoading ? (
              <span className="text-lg text-gray-500">読み込み中…</span>
            ) : latest ? (
              <div className="text-center">
                <div className="text-sm text-gray-500 mb-2">最新の番号</div>
                <div className="text-7xl md:text-8xl font-black tracking-widest">
                  {letterOf(latest)} <span className="inline-block w-5" /> {latest}
                </div>
              </div>
            ) : (
              <div className="text-xl text-gray-500">まだ番号は出ていません</div>
            )}
          </div>
        </div>

        {/* 出目の履歴（最新15件） */}
        <aside className="md:col-span-1">
          <div className="rounded-2xl shadow p-4 bg-white">
            <div className="text-sm text-gray-500 mb-2">直近の出目</div>
            <ul className="space-y-2 max-h-[50vh] overflow-auto pr-1">
              {[...numbers].reverse().slice(0, 15).map((n, i) => (
                <li key={`${n}:${i}`} className="flex items-center justify-between border-b last:border-none pb-2">
                  <span className="text-base font-semibold tabular-nums">{n}</span>
                  <span className="text-xs text-gray-500">{letterOf(n)}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>

      {/* 盤面（1..75） */}
      <section className="w-full max-w-6xl mt-6">
        <div className="rounded-2xl shadow p-4 bg-white">
          <div className="grid grid-cols-5 gap-3">
            {ALL.map((col) => (
              <div key={col.key}>
                <div className="text-center text-xl font-bold mb-2">{col.key}</div>
                <div className="grid grid-cols-5 gap-2">
                  {range(col.range[0], col.range[1]).map((n) => {
                    const hit = numbers.includes(n)
                    return (
                      <div
                        key={n}
                        className={[
                          'aspect-square rounded-xl flex items-center justify-center border text-sm md:text-base select-none',
                          hit ? 'bg-black text-white border-black' : 'bg-gray-100 text-gray-700 border-gray-200',
                          isLatest(n) ? 'ring-4 ring-offset-2 ring-emerald-400' : '',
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
      <footer className="w-full max-w-6xl text-center text-xs text-gray-500 mt-6">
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
