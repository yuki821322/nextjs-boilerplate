// app/components/AppShell.tsx
'use client'

import { usePathname } from 'next/navigation'
import { PropsWithChildren } from 'react'

export default function AppShell({ children }: PropsWithChildren) {
  const pathname = usePathname()
  const isFull = pathname === '/draw-screen' // ここで判定

  if (isFull) {
    // 全幅＆余白ナシ（左の黒帯が出ない）
    return (
      <main className="min-h-screen w-screen max-w-none overflow-hidden bg-gray-50">
        {children}
      </main>
    )
  }

  // 通常ページは中央寄せ
  return (
    <main className="mx-auto max-w-screen-xl p-4">
      {children}
    </main>
  )
}
