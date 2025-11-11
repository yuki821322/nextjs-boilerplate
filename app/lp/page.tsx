// app/lp/page.tsx
'use client'

import Image from 'next/image'

export default function LandingPage() {
  // 環境変数から固定URLを作る（SSR/CSRで一致）
  const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || ''
  // ログイン後に遷移させたいページ（例：/bingo-card）
  const returnToAbs = `${BASE_URL}/bingo-card`

  const loginHref  = `/api/auth/login?prompt=login&returnTo=${encodeURIComponent(returnToAbs)}`
  const signupHref = `/api/auth/login?screen_hint=signup&prompt=login&returnTo=${encodeURIComponent(returnToAbs)}`

  return (
    <div className="fixed inset-0 h-[100svh] overflow-hidden bg-gradient-to-b from-[#18203a] via-[#141824] to-[#10131a] flex items-center justify-center px-4">
      {/* カード本体：黒めガラス調 + 濃いめの線 */}
      <div className="w-full max-w-sm rounded-2xl border border-white/60 bg-black/40 backdrop-blur-md shadow-[0_25px_60px_-10px_rgba(0,0,0,.8)] px-5 py-6 sm:px-7 sm:py-8">
        <div className="text-center">
          {/* ロゴとタイトル */}
          <div className="flex items-center justify-center gap-2 mb-3">
            <Image
              src="/kdg.svg"
              alt="KDG logo"
              width={60}
              height={60}
              className="w-[clamp(65px,7vw,60px)] h-auto drop-shadow-[0_0_6px_rgba(255,255,255,.4)]"
              priority
            />
            <h1 className="text-[clamp(45px,8vw,40px)] font-extrabold tracking-wider text-white drop-shadow-[0_2px_4px_rgba(255,255,255,.25)]">
              BINGO
            </h1>
          </div>

          <p className="mt-1 text-[15px] sm:text-base text-white/80">ログインまたは新規登録</p>

          <div className="mt-6 space-y-3">
            {/* サインイン */}
            <a
              href={loginHref}
              className="block w-full rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 text-white font-semibold py-3 active:scale-[0.98] transition shadow-[0_10px_25px_rgba(37,99,235,.45)] ring-1 ring-white/40 border border-white/60 text-[15px]"
            >
              ログイン
            </a>

            {/* サインアップ */}
            <a
              href={signupHref}
              className="block w-full rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 text-white font-semibold py-3 active:scale-[0.98] transition shadow-[0_10px_25px_rgba(168,85,247,.45)] ring-1 ring-white/40 border border-white/60 text-[15px]"
            >
              新規登録
            </a>
          </div>

          <p className="mt-5 text-xs text-white/70">サインイン後、ビンゴカードへ移動します。</p>
        </div>
      </div>

      {/* デコ要素：bingo-card と同系色、線も少し濃ゆめ */}
      <div className="pointer-events-none absolute -top-8 -left-8 h-[40vh] w-[80vw] rounded-[120px] bg-gradient-to-br from-violet-700/50 via-indigo-500/40 to-sky-500/25 blur-3xl" />
      <div className="pointer-events-none absolute right-6 top-24 h-44 w-44 rounded-full border border-white/60" />
      <div className="pointer-events-none absolute right-10 top-40 h-44 w-44 rounded-full border border-white/60" />
      <div className="pointer-events-none absolute right-6 top-60 h-44 w-44 rounded-full border border-white/60" />
    </div>
  )
}
