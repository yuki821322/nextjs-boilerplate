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

  // 部屋全体リセット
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
    <section className="min-h-screen bg-gradient-to-b from-[#18203a] via-[#141824] to-[#10131a] text-white selection:bg-white/20 selection:text-white">
      {/* ヘッダー（濃背景 × 白線 × 太字） */}
      <header className="sticky top-0 z-10 border-b border-white/30 bg-[#121625]/90 backdrop-blur px-4 py-3">
        <div className="mx-auto max-w-6xl flex items-center justify-between">
          <div className="flex items-baseline gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[0.02em] text-white">
              抽選管理
            </h1>
            <p className="text-xs sm:text-sm text-white/70">
              ルーム: <span className="font-mono tabular-nums text-white">{roomId}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <BtnPrimary onClick={handleDraw} disabled={loading || remainingCount === 0} title="番号を出す（D）">
              {loading ? '抽選中…' : '番号を出す'}
            </BtnPrimary>
            <BtnGhost onClick={fetchHistory} title="履歴を再取得（Shift+D）">再取得</BtnGhost>
            <BtnDanger onClick={handleReset} title="リセット（R）">リセット</BtnDanger>
            <BtnGhost onClick={toggleFullscreen} title="フルスクリーン切替（F）">
              {isFullscreen ? '⛶ 解除' : '⛶ 全画面'}
            </BtnGhost>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-5 sm:py-6">
        {error && (
          <div className="mb-4 rounded-xl border border-rose-400/60 bg-rose-600/15 px-4 py-3 text-rose-200 text-base">
            {error}
          </div>
        )}

        {/* ステータス（白線・濃背景・はっきり文字） */}
        <section className="grid grid-cols-3 gap-3 sm:gap-4">
          <StatCard label="残り" value={`${remainingCount}`} sub={`/ ${TOTAL}`} />
          <StatCard label="累計" value={`${drawnCount}`} />
          <StatCard label="ルーム" value={roomId} mono />
        </section>

        {/* 最新番号（中央の光るパネル） */}
        <section className="mt-6 sm:mt-8">
          <div className="mx-auto flex items-center justify-center">
            <div className="relative w-40 h-40 sm:w-48 sm:h-48 rounded-2xl bg-[#0f131c] text-white shadow-[0_25px_60px_-10px_rgba(0,0,0,.7)] border border-white/40 ring-1 ring-white/20 flex items-center justify-center">
              <span
                className="text-5xl sm:text-7xl font-extrabold font-mono tabular-nums leading-none drop-shadow-[0_2px_6px_rgba(255,255,255,.25)]"
                aria-live="polite"
              >
                {lastNumber ?? '—'}
              </span>
              <span className="pointer-events-none absolute inset-0 rounded-2xl"
                style={{ background: 'radial-gradient(360px 160px at 50% 50%, rgba(255,255,255,.12), transparent 55%)' }} />
            </div>
          </div>
          <p className="mt-2 text-center text-sm sm:text-base text-white/80">最新の番号</p>
        </section>

        {/* 履歴（自動段組でスマホに収まる） */}
        <HistoryList history={history} />

        {/* ランキング（白線・濃背景） */}
        <BingoRanking roomId={roomId} />

        {/* 🎁 景品の設定・配布（追加機能） */}
        <PrizeManager roomId={roomId} />
      </div>
    </section>
  )
}

/* ====== 共通ボタン（bingo-card 風） ====== */
function BtnPrimary(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className = '', ...rest } = props
  return (
    <button
      {...rest}
      className={[
        "rounded-xl bg-indigo-600 text-white px-4 sm:px-5 py-2.5 sm:py-3",
        "text-base font-extrabold tracking-wide",
        "hover:bg-indigo-500 active:scale-[0.98] disabled:opacity-50",
        "border border-white/40 ring-1 ring-white/20 shadow-[0_0_18px_rgba(37,99,235,.45)]",
        className,
      ].join(' ')}
    />
  )
}

function BtnGhost(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className = '', ...rest } = props
  return (
    <button
      {...rest}
      className={[
        "rounded-xl px-4 py-2.5 text-sm sm:text-base font-semibold",
        "text-white bg-white/5 hover:bg-white/10 active:scale-[0.98]",
        "border border-white/40 ring-1 ring-white/20",
        className,
      ].join(' ')}
    />
  )
}

function BtnDanger(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className = '', ...rest } = props
  return (
    <button
      {...rest}
      className={[
        "rounded-xl px-4 py-2.5 text-sm sm:text-base font-extrabold",
        "text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 active:scale-[0.98]",
        "border border-rose-300/70 ring-1 ring-white/10",
        className,
      ].join(' ')}
    />
  )
}

/* ====== ステータスカード ====== */
function StatCard({ label, value, sub, mono }: { label: string; value: string; sub?: string; mono?: boolean }) {
  return (
    <div className="rounded-2xl border border-white/40 ring-1 ring-white/20 bg-[#0f131c] px-4 py-3 shadow-[0_20px_40px_-12px_rgba(0,0,0,.5)]">
      <p className="text-xs sm:text-sm text-white/80">{label}</p>
      <div className="mt-1 flex items-end gap-1">
        <span className={`text-3xl sm:text-4xl font-extrabold text-white drop-shadow-[0_2px_4px_rgba(255,255,255,.2)] ${mono ? 'font-mono tabular-nums' : 'tabular-nums'}`}>
          {value}
        </span>
        {sub ? <span className="text-sm sm:text-base text-white/60">{sub}</span> : null}
      </div>
    </div>
  )
}

/* ====== 履歴（自動フィットのグリッド） ====== */
function HistoryList({ history }: { history: DrawnItem[] }) {
  const list = history.slice(0, 100)
  return (
    <section className="mt-8">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-[0.02em]">履歴（新しい順）</h2>
        <span className="text-sm text-white/80">表示: {list.length}件</span>
      </div>

      {list.length === 0 ? (
        <p className="text-white/80 text-base">まだ番号は出ていません</p>
      ) : (
        <div
          className="gap-2"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))',
          }}
        >
          {list.map(h => (
            <div
              key={h.id}
              className="h-11 sm:h-12 rounded-lg border border-white/40 bg-white/10 text-white font-extrabold flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(0,0,0,.5)] font-mono tabular-nums text-base sm:text-lg"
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
      <h2 className="text-lg sm:text-xl font-extrabold text-white mb-2 tracking-[0.02em]">🏆 BINGO 順位</h2>
      {claims.length === 0 ? (
        <p className="text-white/80 text-base">まだBINGO申告はありません</p>
      ) : (
        <ol className="mx-auto max-w-2xl divide-y divide-white/20 rounded-2xl border border-white/40 ring-1 ring-white/10 bg-[#0f131c]">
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
        <span className="w-8 text-right font-extrabold text-yellow-300 tabular-nums text-base sm:text-lg drop-shadow-[0_2px_4px_rgba(255,255,255,.2)]">
          {claim.rank}.
        </span>
        <span className="font-bold text-white text-base sm:text-lg">
          {claim.displayName ?? 'Anonymous'}
        </span>
      </div>
      <span className="text-sm text-white/70 tabular-nums">
        {new Date(claim.createdAt).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
    </li>
  )
}

/* ====== 追加：景品マネージャ ====== */
function PrizeManager({ roomId }: { roomId: string }) {
  type Prize = { id?: string; name: string; total: number; awarded: number; sortOrder: number }
  const [serverPrizes, setServerPrizes] = useState<Prize[]>([])
  const [draft, setDraft] = useState<Prize[]>([])
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const fetchPrizes = async () => {
    try {
      const res = await fetch(`/api/prizes?room=${encodeURIComponent(roomId)}`, { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      const list: Prize[] = (data.prizes ?? []).map((p: any, i: number) => ({
        id: p.id, name: p.name, total: p.total, awarded: p.awarded, sortOrder: Number.isFinite(p.sortOrder) ? p.sortOrder : i,
      }))
      setServerPrizes(list)
      setDraft(list)
    } catch (e) { console.error(e) }
  }

  useEffect(() => { fetchPrizes() }, [roomId])

  // 初期テンプレート（空なら差し込む）
  useEffect(() => {
    if (serverPrizes.length === 0) {
      setDraft([
        { name: '1等', total: 1, awarded: 0, sortOrder: 0 },
        { name: '2等', total: 1, awarded: 0, sortOrder: 1 },
        { name: '3等', total: 4, awarded: 0, sortOrder: 2 },
      ])
    }
  }, [serverPrizes.length])

  const setRow = (idx: number, patch: Partial<Prize>) =>
    setDraft(cur => cur.map((p, i) => (i === idx ? { ...p, ...patch } : p)))

  const addRow = () =>
    setDraft(cur => [...cur, { name: `新しい景品`, total: 1, awarded: 0, sortOrder: cur.length }])

  const removeRow = (idx: number) =>
    setDraft(cur => cur.filter((_, i) => i !== idx).map((p, i) => ({ ...p, sortOrder: i })))

  const saveAll = async () => {
    setLoading(true); setMsg(null)
    try {
      const body = {
        prizes: draft.map((p, i) => ({ name: p.name || `景品${i + 1}`, total: Math.max(0, Math.trunc(p.total || 0)), sortOrder: i })),
      }
      const headers: HeadersInit = { 'Content-Type': 'application/json' }
      if (process.env.NEXT_PUBLIC_DRAW_ADMIN_KEY) headers['x-admin-key'] = process.env.NEXT_PUBLIC_DRAW_ADMIN_KEY!
      const res = await fetch(`/api/prizes?room=${encodeURIComponent(roomId)}`, { method: 'POST', headers, body: JSON.stringify(body) })
      if (!res.ok) throw new Error('保存に失敗しました')
      await fetchPrizes()
      setMsg('保存しました')
    } catch (e: any) {
      setMsg(e.message || '保存に失敗しました')
    } finally { setLoading(false) }
  }

  // awarded を PATCH（チェックボックスの合計 = awarded）
  const pushAwarded = async (index: number, newAwarded: number) => {
    try {
      const target = serverPrizes[index]
      if (!target?.id) return
      const headers: HeadersInit = { 'Content-Type': 'application/json' }
      if (process.env.NEXT_PUBLIC_DRAW_ADMIN_KEY) headers['x-admin-key'] = process.env.NEXT_PUBLIC_DRAW_ADMIN_KEY!
      const res = await fetch(`/api/prizes?room=${encodeURIComponent(roomId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ updates: [{ id: target.id, awarded: newAwarded }], clamp: true }),
      })
      if (!res.ok) throw new Error('更新に失敗しました')
      const data = await res.json()
      const list: Prize[] = (data.prizes ?? []).map((p: any, i: number) => ({
        id: p.id, name: p.name, total: p.total, awarded: p.awarded, sortOrder: Number.isFinite(p.sortOrder) ? p.sortOrder : i,
      }))
      setServerPrizes(list)
      setDraft(list)
    } catch (e) { console.error(e) }
  }

  return (
    <section className="mt-10">
      <h2 className="text-lg sm:text-xl font-extrabold text-white mb-2 tracking-[0.02em]">🎁 景品の設定・配布</h2>

      {/* 編集テーブル */}
      <div className="overflow-x-auto rounded-2xl border border-white/40 ring-1 ring-white/20 bg-[#0f131c]">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-white/80">
            <tr className="border-b border-white/20">
              <th className="px-3 py-2 text-left">並び</th>
              <th className="px-3 py-2 text-left">景品名</th>
              <th className="px-3 py-2 text-right">用意数</th>
              <th className="px-3 py-2 text-left">配布チェック</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {draft.map((p, i) => {
              const checks = Math.max(0, Math.trunc(p.total || 0))
              const awarded = Math.max(0, Math.min(checks, Math.trunc(p.awarded || 0)))
              return (
                <tr key={i} className="border-b border-white/10">
                  <td className="px-3 py-2 text-white/80 tabular-nums">{i + 1}</td>
                  <td className="px-3 py-2">
                    <input
                      className="w-full rounded-md bg-white/10 border border-white/30 px-2 py-1 text-white"
                      value={p.name}
                      onChange={e => setRow(i, { name: e.target.value })}
                      placeholder={`例) ${i + 1}等`}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      className="w-20 text-right rounded-md bg-white/10 border border-white/30 px-2 py-1 text-white"
                      value={p.total}
                      onChange={e => setRow(i, { total: Math.max(0, Math.trunc(+e.target.value || 0)) })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    {/* サーバに既に存在する行だけ、配布チェックを有効化 */}
                    {serverPrizes[i]?.id ? (
                      <div className="flex flex-wrap gap-2">
                        {Array.from({ length: checks }).map((_, j) => {
                          const checked = j < awarded
                          return (
                            <label key={j} className="inline-flex items-center gap-2">
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-sky-400"
                                checked={checked}
                                onChange={() => {
                                  const next = checked ? awarded - 1 : awarded + 1
                                  pushAwarded(i, next)
                                }}
                              />
                              <span className="text-white/80 text-xs">#{j + 1}</span>
                            </label>
                          )
                        })}
                        {checks === 0 && <span className="text-white/50 text-xs">用意数が 0 のためチェックなし</span>}
                      </div>
                    ) : (
                      <span className="text-white/50 text-xs">保存後にチェック可能</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      className="rounded-md px-2 py-1 text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-300/70"
                      onClick={() => removeRow(i)}
                      title="この行を削除"
                    >
                      削除
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* 操作ボタン */}
      <div className="mt-3 flex items-center gap-2">
        <button
          onClick={addRow}
          className="rounded-xl px-4 py-2 text-sm font-semibold text-white bg-white/5 hover:bg-white/10 border border-white/40 ring-1 ring-white/20"
        >
          行を追加
        </button>
        <button
          onClick={saveAll}
          disabled={loading}
          className="rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-extrabold hover:bg-indigo-500 disabled:opacity-60 border border-white/40 ring-1 ring-white/20 shadow-[0_0_18px_rgba(37,99,235,.45)]"
        >
          {loading ? '保存中…' : '保存（全置換）'}
        </button>
        {msg && <span className="text-white/80 text-sm">{msg}</span>}
      </div>
    </section>
  )
}
