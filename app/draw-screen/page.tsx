// app/draw-screen/page.tsx
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

type BingoLetter = 'B' | 'I' | 'N' | 'G' | 'O'

// APIから返る履歴の1件（number が文字列でも数値でも受けられるように）
type DrawRecordRaw = { number: number | string }

// 1..75 の列定義
const ALL_COLS = [
  { key: 'B' as const, range: [1, 15] as const },
  { key: 'I' as const, range: [16, 30] as const },
  { key: 'N' as const, range: [31, 45] as const },
  { key: 'G' as const, range: [46, 60] as const },
  { key: 'O' as const, range: [61, 75] as const },
]

export default function DrawScreen() {
  // クエリ（room / game）取得
  const params =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const roomParam = params?.get('room') ?? params?.get('game') ?? 'default'

  const [isLoading, setIsLoading] = useState(true)
  const [numbers, setNumbers] = useState<number[]>([])
  const latest: number | undefined = numbers[numbers.length - 1]

  // 効果音（ユーザー操作で許可を取る）
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const readyToPlay = useRef(false)

  // 任意：フルスクリーン切替
  const enterFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
    } catch {}
  }

  useEffect(() => {
    audioRef.current = new Audio('/sounds/ding.mp3')
    const onUserGesture = () => {
      readyToPlay.current = true
    }
    window.addEventListener('click', onUserGesture, { once: true })
    return () => window.removeEventListener('click', onUserGesture)
  }, [])

  // 初回ロード＋5秒ポーリング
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

        // ★ ここがポイント：APIの number を厳密に数値化
        const next: number[] = ((json?.history ?? []) as DrawRecordRaw[])
          .map((r) => Number((r as DrawRecordRaw).number))
          .filter((n) => Number.isFinite(n) && n >= 1 && n <= 75)
          .reverse() // 古→新 だった想定を反転（最新が末尾）

        setNumbers((prev) => {
          if (prev.length && next.length > prev.length && readyToPlay.current) {
            audioRef.current?.play().catch(() => {})
          }
          return next
        })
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

  // ユーティリティ
  const isLatest = (n: number) => latest === n
  const letterOf = (n: number): BingoLetter =>
    n <= 15 ? 'B' : n <= 30 ? 'I' : n <= 45 ? 'N' : n <= 60 ? 'G' : 'O'

  return (
    // ★ 左の黒帯を物理的に潰す：このページでブラウザ全域を固定占有
    <div className="fixed inset-0 z-[100] bg-gray-50 flex flex-col overflow-hidden">
      {/* ヘッダー */}
      <header className="w-full flex items-center justify-between px-4 md:px-6 py-3">
        <h1 className="text-2xl md:text-3xl font-bold tracking-wide">BINGO 抽選スクリーン</h1>
        <div className="flex items-center gap-3">
          <div className="text-sm md:text-base text-gray-600">
            Room: <span className="font-mono">{roomParam}</span>
          </div>
          <button
            onClick={enterFullscreen}
            className="hidden sm:inline-flex px-3 py-1.5 rounded-lg border bg-white shadow text-sm hover:bg-gray-50"
          >
            フルスクリーン
          </button>
        </div>
      </header>

      {/* メイン：左右3カラム。履歴だけスクロール可能 */}
      <section className="w-full grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 px-4 md:px-6 flex-1 min-h-0">
        {/* 最新表示 */}
        <div className="lg:col-span-2 min-h-0">
          <div className="rounded-2xl shadow p-4 md:p-8 bg-white h-full flex items-center justify-center">
            {isLoading ? (
              <span className="text-lg md:text-xl text-gray-500">読み込み中…</span>
            ) : latest ? (
              <div className="text-center">
                <div className="text-xs md:text-sm text-gray-500 mb-2">最新の番号</div>
                {/* 画面基準で自動拡大（vw/vh） */}
                <div className="font-black tracking-widest leading-none">
                  <span className="align-middle text-[min(10vw,10vh)] mr-[1vw]">
                    {letterOf(latest)}
                  </span>
                  <span className="align-middle text-[min(22vw,22vh)] tabular-nums">
                    {latest}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-xl md:text-2xl text-gray-500">まだ番号は出ていません</div>
            )}
          </div>
        </div>

        {/* 履歴（最新15件） */}
        <aside className="lg:col-span-1 min-h-0">
          <div className="rounded-2xl shadow p-4 md:p-6 bg-white h-full flex flex-col">
            <div className="text-sm md:text-base text-gray-500 mb-3">直近の出目</div>
            <ul className="space-y-2 overflow-auto pr-1 flex-1">
              {[...numbers].reverse().slice(0, 15).map((n, i) => (
                <li
                  key={`${n}:${i}`}
                  className="flex items-center justify-between border-b last:border-none pb-2"
                >
                  <span className="text-base md:text-lg font-semibold tabular-nums">{n}</span>
                  <span className="text-xs md:text-sm text-gray-500">{letterOf(n)}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>

      {/* 盤面（1..75） */}
      <section className="w-full px-4 md:px-6 mt-4 md:mt-6 overflow-hidden">
        <div className="rounded-2xl shadow p-3 md:p-5 bg-white">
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
                          // 画面幅/高さ基準で拡大
                          'text-[min(3.2vw,3.2vh)] md:text-[min(2.4vw,2.4vh)]',
                          hit ? 'bg-black text-white border-black' : 'bg-gray-100 text-gray-700 border-gray-200',
                          isLatest(n) ? 'ring-4 md:ring-6 ring-offset-2 ring-emerald-400' : '',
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
  // a..b を生成
  return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}
  