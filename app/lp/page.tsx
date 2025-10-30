'use client'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-indigo-50 flex items-center justify-center">
      <div className="bg-white/70 backdrop-blur-sm p-8 rounded-2xl shadow-xl border border-white/30 max-w-md w-full mx-4">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-purple-800 mb-4">BINGO</h1>

          <div className="space-y-4">
            {/* サインイン：APIルートへ“ブラウザ遷移” */}
            <a
              href="/api/auth/login"
              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-3 px-4 rounded-xl transition duration-300 block text-center shadow-lg transform hover:scale-105"
            >
              Sign In
            </a>

            {/* サインアップ誘導（screen_hint=signup） */}
            <a
              href="/api/auth/login?screen_hint=signup"
              className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600 text-white font-bold py-3 px-4 rounded-xl transition duration-300 block text-center shadow-lg transform hover:scale-105"
            >
              Sign Up
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
