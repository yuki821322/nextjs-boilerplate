'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMemo } from 'react'

const links = [
  { href: '/', label: 'Home' },
  { href: '/bingoCard', label: 'Bingo Card' },
  { href: '/lotteryScreen', label: 'Lottery' },
]

export default function AppNav() {
  const pathname = usePathname()
  const items = useMemo(() => links, [])

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur border-b border-gray-200">
      <div className="mx-auto max-w-screen-md px-4 py-2 flex gap-2">
        {items.map(({ href, label }) => {
          const active = pathname === href
          return (
            <Link
              key={href}
              href={href}
              className={[
                'px-3 py-2 rounded-md text-sm font-medium transition',
                active
                  ? 'bg-indigo-600 text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              ].join(' ')}
              aria-current={active ? 'page' : undefined}
            >
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
