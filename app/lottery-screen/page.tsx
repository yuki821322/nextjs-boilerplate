'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'

export const dynamic = 'force-dynamic' // ← prerender 中の評価を回避（必須）

// ========= 型 =========
type DrawnItem = { id: string; number: number; createdAt: string }
type Claim = { id: string; displayName: string | null; createdAt: string; rank: number }

// ========= 内側（Suspense 内で useSearchParams を使う） =========
function LotteryScreenInner() {
  const [history, setHistory] = useState<DrawnItem[]>([])
  const [lastNumber, setLastNumber] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ← URL から roomId を取得（無ければ 'default'）
  const search = useSearchParams()
  const roomId = search.get('roomId') ?? 'default'

  const fetchJson = async (input: RequestInfo, init?: RequestInit) => {
    const res = await fetch(input, { cache: 'no-store', ...init })
    let body: any = null
    try { body = await res.json() } catch {}
    if (!res.ok) throw new Error(body?.error || `status_${res.status}`)
    return body
  }

  const usedSet = useMemo(() => new Set(history.map(h => h.number)), [history])
  const remainingCount = 75 - usedSet.size

  const fetchHistory = async () => {
    try {
      // ✅ room クエリを付与
      const json = await fetchJson(`/api/draw-number?room=${encodeURIComponent(roomId)}`)
      setHistory(json.history ?? [])
    } catch (e: any) {
      console.error('fetchHistory error:', e)
      setError(`履歴の取得に失敗しました (${e.message})`)
    }
  }

  // ✅ roomId が変わっても再取得
  useEffect(() => { fetchHistory() }, [roomId])

  const handleDraw = async () => {
    setError(null); setLoading(true)
    try {
      // ✅ 抽選（POST）でも room を明示
      const json = await fetchJson('/api/draw-number', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room: roomId }),
      })
      const created: DrawnItem = json.created
      setLastNumber(created.number)
      setHistory(prev => [created, ...prev])
    } catch (e: any) {
      console.error('handleDraw error:', e)
      setError(e.message === 'all_drawn'
        ? '全ての番号が出終わっています'
        : e.message === 'forbidden'
        ? '権限がありません（管理キーを確認）'
        : '抽選に失敗しました')
    } finally { setLoading(false) }
  }

  const handleReset = async () => {
    if (!confirm('全ての抽選履歴を削除します。よろしいですか？')) return
    try {
      // ✅ リセット（DELETE）でも room を明示
      await fetchJson(`/api/draw-number?room=${encodeURIComponent(roomId)}`, { method: 'DELETE' })
      setHistory([]); setLastNumber(null)
      alert('抽選履歴をリセットしました！')
    } catch (e: any) {
      console.error('handleReset error:', e)
      setError(e.message === 'forbidden' ? '権限がありません（管理キーを確認）' : 'リセットに失敗しました')
    }
  }

  return (
    <section className="space-y-6 px-4 py-6 min-h-screen bg-gray-50">
      <header className="text-center">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-indigo-700">🎲 抽選画面</h1>
        <p className="text-gray-600 mt-1 text-sm sm:text-base">
          残り <span className="font-semibold">{remainingCount}</span> / 75
        </p>
      </header>

      <div className="flex flex-wrap justify-center gap-3">
        <button
          onClick={handleDraw}
          disabled={loading || remainingCount === 0}
          className="rounded-lg bg-indigo-600 text-white px-5 py-3 text-lg font-semibold hover:bg-indigo-700 disabled:opacity-50 transition"
        >
          {loading ? '抽選中…' : '番号を出す'}
        </button>
        <button
          onClick={fetchHistory}
          className="rounded-lg border border-gray-300 text-gray-700 px-4 py-3 text-sm hover:bg-gray-100"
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

      {error && <p className="text-center text-red-600 font-semibold">{error}</p>}

      {lastNumber !== null && (
        <div className="flex flex-col items-center mt-6">
          <div className="w-40 h-40 sm:w-52 sm:h-52 rounded-2xl bg-white shadow-lg flex items-center justify-center text-6xl sm:text-7xl font-extrabold text-indigo-700 border-4 border-indigo-200">
            {lastNumber}
          </div>
          <p className="mt-2 text-gray-500 text-sm">最新の番号</p>
        </div>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-semibold mb-2">出た番号一覧（新しい順）</h2>
        <div className="flex flex-wrap gap-2">
          {history.length > 0 ? history.map(h => (
            <div
              key={h.id}
              className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center rounded-md bg-indigo-100 text-indigo-700 font-bold shadow-sm"
              title={new Date(h.createdAt).toLocaleString()}
            >
              {h.number}
            </div>
          )) : <p className="text-gray-500">まだ番号は出ていません</p>}
        </div>
      </section>

      {/* 🏆 ここで順位を表示（roomId は URL から） */}
      <BingoRanking roomId={roomId} />
    </section>
  )
}

// ========= 順位リスト =========
function BingoRanking({ roomId }: { roomId: string }) {
  const [claims, setClaims] = useState<Claim[]>([])

  useEffect(() => {
    let alive = true
    const url = `/api/bingo-claim?roomId=${encodeURIComponent(roomId)}`
    const fetchClaims = async () => {
      try {
        const res = await fetch(url, { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (alive) setClaims(data.claims ?? [])
      } catch (e) {
        console.error('fetchClaims error', e)
      }
    }
    fetchClaims()
    const id = setInterval(fetchClaims, 2000)
    return () => { alive = false; clearInterval(id) }
  }, [roomId])

  return (
    <section className="mt-10">
      <h2 className="text-lg font-bold text-center text-indigo-700 mb-3">🏆 BINGO 順位（{roomId}）</h2>
      {claims.length === 0 ? (
        <p className="text-center text-gray-500">まだBINGO申告はありません</p>
      ) : (
        <ol className="mx-auto max-w-md space-y-2">
          {claims.map(c => (
            <li
              key={c.id}
              className="flex items-center justify-between rounded-lg bg-white shadow-sm px-4 py-2 border border-gray-200"
            >
              <div className="flex items-center gap-3">
                <span className="text-yellow-500 font-bold w-8 text-right">{c.rank}.</span>
                <span className="font-semibold text-gray-800">{c.displayName ?? 'Anonymous'}</span>
              </div>
              <span className="text-xs text-gray-400">
                {new Date(c.createdAt).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

// ========= ページ本体（外側で Suspense で包む） =========
export default function LotteryScreenPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading…</div>}>
      <LotteryScreenInner />
    </Suspense>
  )
}
