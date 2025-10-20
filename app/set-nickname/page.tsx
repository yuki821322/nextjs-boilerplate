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

  if (loading) return <div className="flex h-screen items-center justify-center">読み込み中…</div>
  if (!user) return <div className="flex h-screen items-center justify-center">ログインが必要です</div>

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lg">
        <h1 className="text-2xl font-bold text-gray-800 mb-4">ニックネーム設定</h1>
        <p className="text-gray-600 text-sm mb-6">
          初めてのご利用ありがとうございます。<br />
          ビンゴ大会で使うニックネームを登録してください！
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={20}
            placeholder="例：ゆうき777"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:ring-2 focus:ring-indigo-500"
            autoComplete="nickname"
            autoFocus
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-indigo-600 py-2 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? '登録中…' : '登録する'}
          </button>
        </form>
        {message && <p className="mt-4 text-center text-sm text-gray-700">{message}</p>}
      </div>
    </main>
  )
}
