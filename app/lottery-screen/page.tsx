'use client'

import { useEffect, useMemo, useState } from 'react'

type DrawnItem = { id: string; number: number; createdAt: string }

export default function DrawNumberPage() {
  const [history, setHistory] = useState<DrawnItem[]>([])
  const [lastNumber, setLastNumber] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ===== Utility: 共通fetch関数（エラーを可視化） =====
  const fetchJson = async (input: RequestInfo, init?: RequestInit) => {
    const res = await fetch(input, { cache: 'no-store', ...init })
    let body: any = null
    try {
      body = await res.json()
    } catch {
      // レスポンスが空の場合もある
    }
    if (!res.ok) {
      const code = body?.error || `status_${res.status}`
      throw new Error(code)
    }
    return body
  }

  // ===== Derived =====
  const usedSet = useMemo(() => new Set(history.map((h) => h.number)), [history])
  const remainingCount = 75 - usedSet.size

  // ===== 抽選履歴の取得 =====
  const fetchHistory = async () => {
    try {
      const json = await fetchJson('/api/draw-number')
      setHistory(json.history ?? [])
    } catch (e: any) {
      console.error('fetchHistory error:', e)
      setError(`履歴の取得に失敗しました (${e.message})`)
    }
  }

  useEffect(() => {
    fetchHistory()
  }, [])

  // ===== 抽選 =====
  const handleDraw = async () => {
    setError(null)
    setLoading(true)
    try {
      const json = await fetchJson('/api/draw-number', { method: 'POST' })
      const created: DrawnItem = json.created
      setLastNumber(created.number)
      setHistory((prev) => [created, ...prev])
    } catch (e: any) {
      console.error('handleDraw error:', e)
      let msg = '抽選に失敗しました'
      if (e.message === 'all_drawn') msg = '全ての番号が出終わっています'
      else if (e.message === 'forbidden') msg = '権限がありません（管理キーを確認）'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  // ===== リセット =====
  const handleReset = async () => {
    if (!confirm('全ての抽選履歴を削除します。よろしいですか？')) return
    try {
      await fetchJson('/api/draw-number', { method: 'DELETE' })
      setHistory([])
      setLastNumber(null)
      alert('抽選履歴をリセットしました！')
    } catch (e: any) {
      console.error('handleReset error:', e)
      const msg =
        e.message === 'forbidden'
          ? '権限がありません（管理キーを確認）'
          : 'リセットに失敗しました'
      setError(msg)
    }
  }

  // ===== JSX =====
  return (
    <section className="space-y-6 px-4 py-6">
      {/* ヘッダー */}
      <header className="text-center">
        <h1 className="text-3xl font-bold text-indigo-700">🎲 抽選画面</h1>
        <p className="text-gray-600 mt-1">残り {remainingCount} / 75</p>
      </header>

      {/* 操作ボタン */}
      <div className="flex flex-wrap justify-center gap-3">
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

        <button
          onClick={handleReset}
          className="rounded-lg border border-red-300 text-red-600 px-4 py-3 text-sm hover:bg-red-50"
        >
          🔁 リセット
        </button>
      </div>

      {/* エラー */}
      {error && <p className="text-center text-red-600">{error}</p>}

      {/* 最新番号 */}
      {lastNumber !== null && (
        <div className="text-center mt-4">
          <div className="mx-auto w-40 h-40 rounded-2xl bg-white shadow flex items-center justify-center text-6xl font-extrabold text-indigo-700">
            {lastNumber}
          </div>
          <p className="mt-2 text-gray-500 text-sm">最新の番号</p>
        </div>
      )}

      {/* 履歴一覧 */}
      <section>
        <h2 className="text-lg font-semibold mb-2">出た番号一覧（新しい順）</h2>
        <div className="flex flex-wrap gap-2">
          {history.length > 0 ? (
            history.map((h) => (
              <div
                key={h.id}
                className="w-10 h-10 flex items-center justify-center rounded-md bg-gray-200 font-bold"
                title={new Date(h.createdAt).toLocaleString()}
              >
                {h.number}
              </div>
            ))
          ) : (
            <p className="text-gray-500">まだ番号は出ていません</p>
          )}
        </div>
      </section>
    </section>
  )
}
