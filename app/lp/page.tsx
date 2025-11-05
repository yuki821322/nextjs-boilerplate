'use client'

export default function LandingPage() {
  return (
    <div className="h-screen overflow-hidden bg-gradient-to-br from-gray-900 via-indigo-900 to-purple-900 flex items-center justify-center">
      <div className="bg-white/10 backdrop-blur-md p-8 rounded-2xl shadow-2xl border border-white/20 max-w-md w-full mx-4">
        <div className="text-center">
          <h1 className="text-5xl font-extrabold text-white mb-4 tracking-wider drop-shadow-lg">
            BINGO
          </h1>
          <p className="text-gray-300 mb-8">
            ログインまたは新規登録してゲームを始めよう
          </p>

          <div className="space-y-4">
            {/* サインイン：APIルートへ“ブラウザ遷移” */}
            <a
              href="/api/auth/login"
              className="w-full bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 text-white font-semibold py-3 px-4 rounded-xl transition duration-300 block text-center shadow-lg hover:shadow-indigo-500/30"
            >
              サインイン
            </a>

            {/* サインアップ誘導（screen_hint=signup） */}
            <a
              href="/api/auth/login?screen_hint=signup"
              className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-400 hover:to-purple-400 text-white font-semibold py-3 px-4 rounded-xl transition duration-300 block text-center shadow-lg hover:shadow-pink-500/30"
            >
              新規登録
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
