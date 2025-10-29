// app/lottery-screen/LotteryScreenClient.tsx
'use client'

import { useEffect, useMemo, useState } from 'react'

type DrawnItem = { id: string; number: number; createdAt: string }
type Claim = { id: string; displayName: string | null; createdAt: string; rank: number }

const TOTAL = 75

export default function LotteryScreenClient({ roomId }: { roomId: string }) {
  const [history, setHistory] = useState<DrawnItem[]>([])
  const [lastNumber, setLastNumber] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const fetchJson = async (input: RequestInfo, init?: RequestInit) => {
    const res = await fetch(input, { cache: 'no-store', ...init })
    let body: any = null
    try { body = await res.json() } catch {}
    if (!res.ok) throw new Error(body?.error || `status_${res.status}`)
    return body
  }

  const usedSet = useMemo(() => new Set(history.map(h => h.number)), [history])
  const remainingCount = TOTAL - usedSet.size
  const drawnCount = usedSet.size

  const fetchHistory = async () => {
    try {
      const json = await fetchJson(`/api/draw-number?room=${encodeURIComponent(roomId)}`)
      const list: DrawnItem[] = json.history ?? []
      setHistory(list)
      setLastNumber(list[0]?.number ?? null)
    } catch (e: any) {
      console.error('fetchHistory error:', e)
      setError(`履歴の取得に失敗しました (${e.message})`)
    }
  }

  useEffect(() => { fetchHistory() }, [roomId])

  // D=抽選 / Shift+D=再取得 / R=リセット / F=フルスクリーン
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase()
      if (k === 'd' && !ev.shiftKey) { ev.preventDefault(); handleDraw() }
      else if (k === 'd' && ev.shiftKey) { ev.preventDefault(); fetchHistory() }
      else if (k === 'r') { ev.preventDefault(); handleReset() }
      else if (k === 'f') { ev.preventDefault(); toggleFullscreen() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [roomId, loading, remainingCount])

  // フルスクリーン状態同期
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const el: any = document.documentElement
        await (el.requestFullscreen?.() || el.webkitRequestFullscreen?.())
      } else {
        await (document.exitFullscreen?.() || (document as any).webkitExitFullscreen?.())
      }
    } catch (e) {
      console.error('fullscreen error', e)
    }
  }

  const handleDraw = async () => {
    if (loading || remainingCount === 0) return
    setError(null); setLoading(true)
    try {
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

  // ★ 部屋全体リセット（/api/room-reset を叩く → 参加者側は自動初期化）
  const handleReset = async () => {
    if (!confirm('部屋全体を初期状態に戻します（出目・順位・参加者のカード構成）。よろしいですか？')) return
    try {
      await fetchJson('/api/room-reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.NEXT_PUBLIC_DRAW_ADMIN_KEY
            ? { 'x-admin-key': process.env.NEXT_PUBLIC_DRAW_ADMIN_KEY }
            : {}),
        },
        body: JSON.stringify({ room: roomId }),
      })
      await fetchHistory()
      alert('部屋をリセットしました！参加者側は自動的に初期化されます。')
    } catch (e: any) {
      console.error('handleReset error:', e)
      setError(e.message === 'forbidden' ? '権限がありません（管理キーを確認）' : 'リセットに失敗しました')
    }
  }

  return (
    <section className="min-h-screen bg-white text-gray-900 selection:bg-indigo-100 selection:text-gray-900">
      {/* ヘッダー */}
      <header className="sticky top-0 z-10 border-b bg-white/95 backdrop-blur px-4 py-3">
        <div className="mx-auto max-w-6xl flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">抽選管理</h1>
            <p className="text-sm sm:text-base text-gray-600">
              ルーム: <span className="font-mono tabular-nums text-gray-800">{roomId}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={handleDraw}
              disabled={loading || remainingCount === 0}
              className="rounded-xl bg-indigo-600 text-white px-4 sm:px-5 py-2.5 sm:py-3 text-base font-bold hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm"
              aria-label="番号を出す (D)"
              title="番号を出す（D）"
            >
              {loading ? '抽選中…' : '番号を出す'}
            </button>
            <button
              onClick={fetchHistory}
              className="rounded-xl border border-gray-300 text-gray-800 px-4 py-2.5 text-sm sm:text-base font-medium hover:bg-gray-50 transition"
              aria-label="履歴を再取得 (Shift+D)"
              title="履歴を再取得（Shift+D）"
            >
              再取得
            </button>
            <button
              onClick={handleReset}
              className="rounded-xl border border-red-300 text-red-600 px-4 py-2.5 text-sm sm:text-base font-semibold hover:bg-red-50 transition"
              aria-label="リセット (R)"
              title="リセット（R）"
            >
              リセット
            </button>
            <button
              onClick={toggleFullscreen}
              className="rounded-xl border border-gray-300 text-gray-800 px-3 py-2 text-sm sm:text-base hover:bg-gray-50 transition"
              aria-label="フルスクリーン切替 (F)"
              title="フルスクリーン切替（F）"
            >
              {isFullscreen ? '⛶ 解除' : '⛶ 全画面'}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-5 sm:py-6">
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700 text-base">
            {error}
          </div>
        )}

        {/* ステータス */}
        <section className="grid grid-cols-3 gap-3 sm:gap-4">
          <StatCard label="残り" value={`${remainingCount}`} sub={`/ ${TOTAL}`} />
          <StatCard label="累計" value={`${drawnCount}`} />
          <StatCard label="ルーム" value={roomId} mono />
        </section>

        {/* 最新番号 */}
        <section className="mt-6 sm:mt-8">
          <div className="mx-auto flex items-center justify-center">
            <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-2xl bg-gray-900 text-white shadow-xl flex items-center justify-center border border-gray-800">
              <span
                className="text-5xl sm:text-7xl font-extrabold font-mono tabular-nums leading-none"
                aria-live="polite"
              >
                {lastNumber ?? '—'}
              </span>
            </div>
          </div>
          <p className="mt-2 text-center text-base text-gray-600">最新の番号</p>
        </section>

        <HistoryList history={history} />
        <BingoRanking roomId={roomId} />
      </div>
    </section>
  )
}

function StatCard({ label, value, sub, mono }: { label: string; value: string; sub?: string; mono?: boolean }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3">
      <p className="text-sm text-gray-600">{label}</p>
      <div className="mt-1 flex items-end gap-1">
        <span className={`text-3xl sm:text-4xl font-extrabold ${mono ? 'font-mono tabular-nums' : 'tabular-nums'}`}>
          {value}
        </span>
        {sub ? <span className="text-base text-gray-400">{sub}</span> : null}
      </div>
    </div>
  )
}

function HistoryList({ history }: { history: DrawnItem[] }) {
  const list = history.slice(0, 80)
  return (
    <section className="mt-8">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 tracking-tight">履歴（新しい順）</h2>
        <span className="text-sm text-gray-600">表示: {list.length}件</span>
      </div>

      {list.length === 0 ? (
        <p className="text-gray-600 text-base">まだ番号は出ていません</p>
      ) : (
        <div className="grid grid-cols-10 sm:grid-cols-12 md:grid-cols-15 gap-2">
          {list.map(h => (
            <div
              key={h.id}
              className="h-11 sm:h-12 rounded-lg border border-gray-200 bg-gray-50 text-gray-900 font-extrabold flex items-center justify-center shadow-sm font-mono tabular-nums text-base sm:text-lg"
              title={new Date(h.createdAt).toLocaleString('ja-JP')}
            >
              {h.number}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/* ====== ランキング ====== */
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
    <section className="mt-10" aria-live="polite">
      <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 mb-2 tracking-tight">🏆 BINGO 順位</h2>
      {claims.length === 0 ? (
        <p className="text-gray-600 text-base">まだBINGO申告はありません</p>
      ) : (
        <ol className="mx-auto max-w-2xl divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white">
          {claims.map((c, i) => (
            <RankRow key={c.id} claim={c} delayMs={Math.min(i * 60, 600)} />
          ))}
        </ol>
      )}
    </section>
  )
}

function RankRow({ claim, delayMs = 0 }: { claim: Claim; delayMs?: number }) {
  const [enter, setEnter] = useState(true)
  useEffect(() => {
    const id = requestAnimationFrame(() => setEnter(false))
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <li
      className={[
        "flex items-center justify-between px-4 py-2.5",
        "will-change-transform will-change-opacity",
        "transition-all duration-500 ease-out motion-safe:transform",
        enter ? "translate-x-8 opacity-0" : "translate-x-0 opacity-100",
      ].join(' ')}
      style={{ transitionDelay: `${delayMs}ms` }}
    >
      <div className="flex items-center gap-3">
        <span className="w-8 text-right font-extrabold text-yellow-600 tabular-nums text-base sm:text-lg">
          {claim.rank}.
        </span>
        <span className="font-bold text-gray-900 text-base sm:text-lg">
          {claim.displayName ?? 'Anonymous'}
        </span>
      </div>
      <span className="text-sm text-gray-500 tabular-nums">
        {new Date(claim.createdAt).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
    </li>
  )
}
