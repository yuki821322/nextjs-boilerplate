'use client'

import { useEffect, useMemo, useState } from 'react'

type DrawnItem = { id: string; number: number; createdAt: string }

export default function LotteryScreen() {
  const [history, setHistory] = useState<DrawnItem[]>([])
  const [lastNumber, setLastNumber] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const usedSet = useMemo(() => new Set(history.map(h => h.number)), [history])
  const remainingCount = 75 - usedSet.size

  // 履歴取得
  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/drawNumber', { cache: 'no-store' })
      if (!res.ok) throw new Error('failed to fetch history')
      const json = await res.json()
      setHistory(json.history ?? [])
    } catch (e) {
      console.error(e)
      setError('履歴の取得に失敗しました')
    }
  }

  useEffect(() => {
    fetchHistory()
  }, [])

  // 抽選ボタン
  const handleDraw = async () => {
    setError(null)
    setLoading(true)
    try {
      const res = await fetch('/api/drawNumber', { method: 'POST' })
      if (res.status === 409) {
        setError('全ての番号が出終わっています')
        setLoading(false)
        return
      }
      if (!res.ok) throw new Error('failed to draw')

      const json = await res.json()
      const created: DrawnItem = json.created
      setLastNumber(created.number)
      setHistory((prev) => [created, ...prev])
    } catch (e) {
      console.error(e)
      setError('抽選に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="space-y-6">
      <header className="text-center">
        <h1 className="text-2xl font-bold">🎲 抽選画面（lotteryScreen）</h1>
        <p className="text-gray-600">残り {remainingCount} / 75</p>
      </header>

      <div className="flex items-center justify-center gap-3">
        <button
          onClick={handleDraw}
          disabled={loading || remainingCount === 0}
          className="rounded-lg bg-indigo-600 text-white px-5 py-3 text-lg font-semibold hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? '抽選中…' : '番号を出す'}
        </button>
        <button
          onClick={fetchHistory}
          className="rounded-lg border px-4 py-3 text-sm hover:bg-gray-50"
        >
          履歴を再取得
        </button>
      </div>

      {error && <p className="text-center text-red-600">{error}</p>}

      {lastNumber !== null && (
        <div className="text-center">
          <div className="mx-auto w-40 h-40 rounded-2xl bg-white shadow flex items-center justify-center text-6xl font-extrabold text-indigo-700">
            {lastNumber}
          </div>
          <p className="mt-2 text-gray-500 text-sm">最新の番号</p>
        </div>
      )}

      <section>
        <h2 className="text-lg font-semibold mb-2">出た番号一覧（新しい順）</h2>
        <div className="flex flex-wrap gap-2">
          {history.map((h) => (
            <div
              key={h.id}
              className="w-10 h-10 flex items-center justify-center rounded-md bg-gray-200 font-bold"
              title={new Date(h.createdAt).toLocaleString()}
            >
              {h.number}
            </div>
          ))}
          {history.length === 0 && (
            <p className="text-gray-500">まだ番号は出ていません</p>
          )}
        </div>
      </section>
    </section>
  )
}
