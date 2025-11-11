'use client'

import { useEffect, useState } from 'react'

export default function SetNicknamePage() {
  const [user, setUser] = useState<any>(null)
  const [nickname, setNickname] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetch('/api/auth/profile')
      .then(async (r) => {
        if (r.ok) {
          const data = await r.json()
          setUser(data)
        }
      })
      .finally(() => setLoading(false))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = nickname.trim()
    if (!trimmed) return

    // ✅ auth0Sub を最優先に送る（なければ sub → id）
    const userId = user?.auth0Sub ?? user?.sub ?? user?.id
    if (!userId) {
      setMessage('❌ ユーザーIDを取得できませんでした')
      return
    }

    setSubmitting(true)
    setMessage('')
    try {
      const res = await fetch('/api/auth/profile/display-name', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, nickname: trimmed }),
      })

      if (res.status === 409) {
        setMessage('⚠️ このニックネームは既に使用されています')
      } else if (res.ok) {
        setMessage('✅ 登録完了！リダイレクト中...')
        setTimeout(() => (window.location.href = '/'), 1200)
      } else {
        const err = await res.json().catch(() => ({}))
        setMessage(`❌ 登録に失敗しました${err?.error ? `：${err.error}` : ''}`)
      }
    } catch {
      setMessage('❌ 通信エラー')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading)
    return (
      <div className="fixed inset-0 grid place-items-center bg-gradient-to-b from-[#18203a] via-[#141824] to-[#10131a] text-white">
        読み込み中…
      </div>
    )

  if (!user)
    return (
      <div className="fixed inset-0 grid place-items-center bg-gradient-to-b from-[#18203a] via-[#141824] to-[#10131a] text-white">
        ログインが必要です
      </div>
    )

  return (
    <div className="fixed inset-0 h-[100svh] overflow-hidden bg-gradient-to-b from-[#18203a] via-[#141824] to-[#10131a] text-white">
      <main className="relative mx-auto h-full max-w-screen-md px-3 py-6 flex flex-col justify-center">
        {/* Glass panel (bingo-card に寄せた見た目) */}
        <div className="rounded-2xl border border-white/30 bg-black/30 p-6 sm:p-7 backdrop-blur-sm shadow-[0_6px_30px_rgba(255,255,255,0.08)]">
          <h1 className="mb-3 text-2xl font-bold tracking-wide text-white/95 drop-shadow-[0_1px_2px_rgba(255,255,255,0.18)]">
            ニックネーム設定
          </h1>
          <p className="mb-6 text-sm leading-relaxed text-white/80">
            初めてのご利用ありがとうございます。
            <br />
            ビンゴ大会で使うニックネームを登録してください！
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={20}
                placeholder="例：ゆうき777"
                className="w-full rounded-lg border border-white/30 bg-white/10 px-3 py-2 text-white placeholder-white/60 outline-none transition focus:ring-2 focus:ring-sky-400/70"
                autoComplete="nickname"
                autoFocus
              />
              <div className="mt-1 text-[11px] text-white/60">※ 20文字以内・公序良俗に反しない名称でお願いします</div>
            </div>

            <button
              type="submit"
              disabled={submitting || !nickname.trim()}
              className="w-full rounded-lg bg-gradient-to-r from-indigo-600 to-sky-600 py-2 font-semibold text-white shadow hover:from-indigo-500 hover:to-sky-500 disabled:opacity-50 disabled:grayscale"
            >
              {submitting ? '登録中…' : '登録する'}
            </button>
          </form>

          {message && (
            <p className="mt-4 text-center text-sm text-white/90">{message}</p>
          )}
        </div>

        {/* footer note to match bingo-card subtle style */}
        <p className="mt-4 text-center text-xs text-white/50">
          この設定は後から変更できません。重複は登録できません。
        </p>
      </main>

      {/* subtle vignette like bingo-card */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_40%_at_50%_0%,rgba(255,255,255,0.08),transparent_60%)]" aria-hidden />
    </div>
  )
}
