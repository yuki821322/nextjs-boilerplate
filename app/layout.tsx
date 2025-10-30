// app/layout.tsx
import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { Suspense } from 'react'
import ConditionalAppNav from './components/conditional-app-nav' // ← 追加（AppNavを包む制御コンポーネント）

// ===== フォント設定 =====
const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

// ===== メタデータ =====
export const metadata: Metadata = {
  title: 'Bingo App',
  description: 'ビンゴ大会用アプリ',
}

// ===== ルートレイアウト =====
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {

  return (
    <html lang="ja" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-gray-50`}
      >
        {/* 
          共通ナビ：
          ConditionalAppNav が /bingo-card と / 配下ではナビを非表示にする。
          他の全ページでは今まで通り AppNav を表示。
        */}
        <ConditionalAppNav />

        {/* 各ページの中身（ページ側で usePathname/useSearchParams を使っても安全に） */}
        <Suspense fallback={null}>
          <main className="mx-auto max-w-screen-md px-4 py-6 relative z-0">
            {children}
          </main>
        </Suspense>
      </body>
    </html>
  )
}
