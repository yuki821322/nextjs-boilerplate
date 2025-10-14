// app/components/app-nav.tsx（クリック強制有効版）
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const links = [
  { href: '/', label: 'Home' },
  { href: '/bingo-card', label: 'Bingo Card' },
  { href: '/lottery-screen', label: 'Lottery Screen' },
  { href: '/draw-screen', label: 'Draw Screen' },
]

export default function AppNav() {
  const pathname = usePathname()

  return (
    <nav
      className="fixed top-0 left-0 w-full bg-white/90 backdrop-blur border-b border-gray-200 z-[999999]"
      style={{ pointerEvents: 'auto' }}
    >
      <div className="mx-auto max-w-screen-md px-4 py-2 flex gap-2">
        {links.map(({ href, label }, i) => {
          const active = pathname === href
          return (
            <Link
              key={`${href}-${i}`}
              href={href}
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
    </nav>
  )
}
