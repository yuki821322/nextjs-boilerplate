'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

const links = [
  { href: '/', label: 'Home' },
  { href: '/bingo-card', label: 'Bingo Card' },
  { href: '/lottery-screen', label: 'Lottery Screen' },
  { href: '/draw-screen', label: 'Draw Screen' },
]

export default function AppNav() {
  // ← next/navigation は使わない。window.location で十分。
  const [pathname, setPathname] = useState<string>(
    typeof window !== 'undefined' ? window.location.pathname : '/'
  )

  const [user, setUser] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // ルート変更検知（ブラウザの履歴操作）
    const onPop = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    // 認証チェック
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth/profile', { cache: 'no-store' })
        if (res.ok) setUser(await res.json())
      } catch {}
      setIsLoading(false)
    }
    checkAuth()
  }, [])

  const go = (href: string) => (e?: React.MouseEvent) => {
    e?.preventDefault()
    window.location.assign(href) // ← フックを使わず遷移
  }

  return (
    <nav className="fixed top-0 left-0 w-full bg-white/90 backdrop-blur border-b border-gray-200 z-[999999]">
      <div className="mx-auto max-w-screen-md px-4 py-2 flex justify-between items-center">
        <div className="flex gap-2">
          {links.map(({ href, label }) => {
            const active = pathname === href
            return (
              <Link
                key={href}
                href={href}
                onClick={go(href)}
                className={[
                  'px-3 py-2 rounded-md text-sm font-medium transition',
                  active ? 'bg-indigo-600 text-white' : 'text-gray-700 hover:bg-gray-100',
                ].join(' ')}
              >
                {label}
              </Link>
            )
          })}
        </div>

        <div>
          {isLoading ? (
            <span className="text-gray-400 text-sm">Loading...</span>
          ) : user ? (
            <a
              href="/api/auth/logout"
              onClick={go('/api/auth/logout')}
              className="bg-gradient-to-r from-pink-400 to-rose-400 hover:from-pink-500 hover:to-rose-500 text-white px-4 py-2 rounded-lg font-medium shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-105"
              rel="nofollow"
            >
              Logout
            </a>
          ) : (
            <a
              href="/api/auth/login"
              onClick={go('/api/auth/login')}
              className="bg-gradient-to-r from-purple-400 to-indigo-400 hover:from-purple-500 hover:to-indigo-500 text-white px-4 py-2 rounded-lg font-medium shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-105"
              rel="nofollow"
            >
              Login
            </a>
          )}
        </div>
      </div>
    </nav>
  )
}
