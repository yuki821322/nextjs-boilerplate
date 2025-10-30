'use client'

import { Suspense } from 'react'
import { usePathname } from 'next/navigation'
import AppNav from './app-nav'

/**
 * 指定パス配下ではナビを出さないための薄いゲート。
 * 既存の AppNav 機能は一切削らない＆他ページはそのまま表示。
 */
export default function ConditionalAppNav() {
  const pathname = usePathname() || '/'
  const HIDE_NAV_PREFIXES = ['/bingo-card', '/'] // 将来増やすなら配列に追加

  const hide = HIDE_NAV_PREFIXES.some((p) =>
    pathname === p || pathname.startsWith(`${p}/`)
  )

  if (hide) return null
  return (
    <Suspense fallback={null}>
      <AppNav />
    </Suspense>
  )
}
