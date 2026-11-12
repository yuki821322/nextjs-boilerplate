// app/lp/page.tsx
'use client'

import Image from 'next/image'
import SpecularButton from '../components/SpecularButton/SpecularButton'
import HexGlowBackground from '../components/HexGlowBackground/HexGlowBackground'

// ボタンを押した時の光が広がるのを見せてから遷移するための待ち時間(ms)
const NAV_DELAY = 650

export default function LandingPage() {
  // 環境変数から固定URLを作る（SSR/CSRで一致）
  const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || ''
  // ログイン後に遷移させたいページ（例：/bingo-card）
  const returnToAbs = `${BASE_URL}/bingo-card`

  const loginHref  = `/api/auth/login?prompt=login&returnTo=${encodeURIComponent(returnToAbs)}`
  const signupHref = `/api/auth/login?screen_hint=signup&prompt=login&returnTo=${encodeURIComponent(returnToAbs)}`

  const goLater = (href: string) => () => {
    window.setTimeout(() => { window.location.href = href }, NAV_DELAY)
  }

  return (
    <div className="fixed inset-0 h-[100svh] overflow-hidden bg-[#0b0b0b] flex items-center justify-center px-4">
      {/* 背景：六角形グリッドの光（ボタンを押すと光が広がる） */}
      <HexGlowBackground
        fullscreen={false}
        className="absolute inset-0"
        config={{ rippleSelector: '[data-ripple]' }}
      />

      {/* カード本体：黒めガラス調 + 濃いめの線 */}
      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-white/60 bg-black/40 backdrop-blur-md shadow-[0_25px_60px_-10px_rgba(0,0,0,.8)] px-5 py-6 sm:px-7 sm:py-8">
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

          <div className="mt-6 flex flex-col gap-4">
            {/* サインイン */}
            <SpecularButton
              size="lg"
              radius={18}
              tint="#ff822b"
              tintOpacity={0.4}
              textColor="#ffffff"
              lineColor="#ffffff"
              baseColor="#ff822b"
              intensity={1}
              idleIntensity={0.35}
              shineSize={10}
              shineFade={34}
              thickness={1.2}
              glow={1}
              followMouse
              proximity={250}
              onClick={goLater(loginHref)}
              data-ripple
              className="w-full [text-shadow:0_1px_3px_rgba(0,0,0,.6)]"
              style={{ fontWeight: 800, letterSpacing: '0.08em' }}
            >
              ログイン
            </SpecularButton>

            {/* サインアップ */}
            <SpecularButton
              size="lg"
              radius={18}
              tint="#2b8cff"
              tintOpacity={0.4}
              textColor="#ffffff"
              lineColor="#ffffff"
              baseColor="#2b8cff"
              intensity={1}
              idleIntensity={0.35}
              shineSize={10}
              shineFade={34}
              thickness={1.2}
              glow={1}
              followMouse
              proximity={250}
              onClick={goLater(signupHref)}
              data-ripple
              className="w-full [text-shadow:0_1px_3px_rgba(0,0,0,.6)]"
              style={{ fontWeight: 800, letterSpacing: '0.08em' }}
            >
              新規登録
            </SpecularButton>
          </div>

          <p className="mt-5 text-xs text-white/70">サインイン後、ビンゴカードへ移動します。</p>
        </div>
      </div>

    </div>
  )
}
