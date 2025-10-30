// /bingo-card 配下の見た目だけを微調整する専用レイアウト。
// 親 RootLayout の <main> をそのまま活かしつつ、カード用に余白と幅を最適化。
// ここではナビは表示されません（上の ConditionalAppNav が抑制）。

import type { Metadata } from 'next'
import { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'Bingo Card | Bingo App',
}

export default function BingoCardLayout({ children }: { children: ReactNode }) {
  return (
    // 追加のラッパーで余白・幅・背景などをカード向けに最適化（必要に応じて調整OK）
    <div className="min-h-[calc(100dvh-0px)] -mt-6 px-0 md:px-0">
      {/* ここで更に横幅を広げたい場合は下の max-w を外す/変更する */}
      <div className="mx-auto w-full max-w-screen-sm md:max-w-screen-md lg:max-w-screen-lg">
        {children}
      </div>
    </div>
  )
}
