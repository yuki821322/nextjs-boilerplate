'use client'

export default function LandingPage() {
  return (
    <div className="fixed inset-0 h-[100svh] overflow-hidden bg-gradient-to-br from-gray-900 via-indigo-900 to-purple-900 flex items-center justify-center px-4">
      <div className="bg-white/10 backdrop-blur-md p-6 md:p-8 rounded-2xl shadow-2xl border border-white/20 w-full max-w-sm">
        <div className="text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-3 md:mb-4 tracking-wider drop-shadow-lg">
            KDG BINGO
          </h1>
          <p className="text-gray-300 mb-6 md:mb-8 text-sm md:text-base">
            ログインまたは新規登録
          </p>

          <div className="space-y-3 md:space-y-4">
            {/* サインイン */}
            <a
              href="/api/auth/login"
              className="w-full bg-gradient-to-r from-indigo-500 to-blue-500 active:scale-95 text-white font-semibold py-3 md:py-3.5 px-4 rounded-xl transition duration-200 block text-center shadow-md active:shadow-inner"
            >
              サインイン
            </a>

            {/* サインアップ */}
            <a
              href="/api/auth/login?screen_hint=signup"
              className="w-full bg-gradient-to-r from-pink-500 to-purple-500 active:scale-95 text-white font-semibold py-3 md:py-3.5 px-4 rounded-xl transition duration-200 block text-center shadow-md active:shadow-inner"
            >
              新規登録
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
