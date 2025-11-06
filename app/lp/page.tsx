// app/lp/page.tsx
'use client'

import { useMemo } from 'react'

export default function LandingPage() {
  // 現在URLを returnTo に付けて、ログイン後に戻れるように
  const returnTo = useMemo(() => {
    if (typeof window === 'undefined') return `${process.env.NEXT_PUBLIC_BASE_URL}/bingo-card`
    return window.location.href
  }, [])

  const loginHref = useMemo(
    () => `/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`,
    [returnTo],
  )
  const signupHref = useMemo(
    () => `/api/auth/login?screen_hint=signup&returnTo=${encodeURIComponent(returnTo)}`,
    [returnTo],
  )

  return (
    <div className="fixed inset-0 h-[100svh] overflow-hidden bg-gradient-to-b from-[#18203a] via-[#141824] to-[#10131a] flex items-center justify-center px-4">
      {/* カード本体：くっきり線＆明るめガラス感 */}
      <div className="w-full max-w-sm rounded-2xl border border-white/40 bg-white/15 backdrop-blur-md shadow-[0_25px_60px_-10px_rgba(0,0,0,.7)] px-5 py-6 sm:px-7 sm:py-8">
        <div className="text-center">
          <h1 className="text-[clamp(28px,8vw,40px)] font-extrabold tracking-wider text-white drop-shadow-[0_2px_4px_rgba(255,255,255,.25)]">
            KDG BINGO
          </h1>
          <p className="mt-2 text-[15px] sm:text-base text-white/80">
            ログインまたは新規登録
          </p>

          <div className="mt-6 space-y-3">
            {/* サインイン */}
            <a
              href={loginHref}
              className="block w-full rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 text-white font-semibold py-3 active:scale-[0.98] transition shadow-[0_10px_25px_rgba(37,99,235,.35)] ring-1 ring-white/30 border border-white/40 text-[15px]"
            >
              ログイン
            </a>

            {/* サインアップ */}
            <a
              href={signupHref}
              className="block w-full rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 text-white font-semibold py-3 active:scale-[0.98] transition shadow-[0_10px_25px_rgba(168,85,247,.35)] ring-1 ring-white/30 border border-white/40 text-[15px]"
            >
              新規登録
            </a>
          </div>

          {/* 注意や補足が必要ならここに */}
          <p className="mt-5 text-xs text-white/70">
            サインイン後、このページに戻ります。
          </p>
        </div>
      </div>

      {/* デコ要素：bingo-card と同系色・濃い線 */}
      <div className="pointer-events-none absolute -top-8 -left-8 h-[40vh] w-[80vw] rounded-[120px] bg-gradient-to-br from-violet-700/40 via-indigo-500/30 to-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute right-6 top-24 h-44 w-44 rounded-full border border-white/50" />
      <div className="pointer-events-none absolute right-10 top-40 h-44 w-44 rounded-full border border-white/50" />
      <div className="pointer-events-none absolute right-6 top-60 h-44 w-44 rounded-full border border-white/50" />
    </div>
  )
}
