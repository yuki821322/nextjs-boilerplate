// 'use client'

// import { useEffect, useState } from 'react'
// import Link from 'next/link'

// export default function Navbar() {
//   const [user, setUser] = useState<any>(null)
//   const [isLoading, setIsLoading] = useState(true)

//   useEffect(() => {
//     const checkAuth = async () => {
//       try {
//         const res = await fetch('/api/auth/profile', { cache: 'no-store' })
//         if (res.ok) setUser(await res.json())
//       } catch {
//         // not auth
//       } finally {
//         setIsLoading(false)
//       }
//     }
//     checkAuth()
//   }, [])

//   if (isLoading) return <div>Loading...</div>

//   // APIルートへは <a> でフルナビ or window.location.assign で遷移させる
//   const go = (href: string) => () => window.location.assign(href)

//   return (
//     <nav className="bg-white/80 backdrop-blur-md border-b border-pink-200 shadow-sm">
//       <div className="container mx-auto flex justify-between items-center p-4">
//         {/* ← ここはページなので Link のままでOK */}
//         <Link href="/" className="text-2xl font-bold text-purple-600 hover:text-purple-700 transition-colors">
//           ✨ Todo App
//         </Link>

//         <div className="space-x-4">
//           {user ? (
//             <div className="flex items-center space-x-4">
//               <span className="text-purple-600 font-medium">
//                 Welcome, {user.name || user.email}! 🌸
//               </span>

//               {/* ✅ API には <a> か onClick で遷移 */}
//               <a
//                 href="/api/auth/logout"
//                 onClick={(e) => { e.preventDefault(); go('/api/auth/logout')() }}
//                 className="bg-gradient-to-r from-pink-400 to-rose-400 hover:from-pink-500 hover:to-rose-500 text-white px-4 py-2 rounded-lg font-medium shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-105"
//                 rel="nofollow"
//               >
//                 Logout
//               </a>
//             </div>
//           ) : (
//             <a
//               href="/api/auth/login"
//               onClick={(e) => { e.preventDefault(); go('/api/auth/login')() }}
//               className="bg-gradient-to-r from-purple-400 to-indigo-400 hover:from-purple-500 hover:to-indigo-500 text-white px-4 py-2 rounded-lg font-medium shadow-sm hover:shadow-md transition-all duration-200 transform hover:scale-105"
//               rel="nofollow"
//             >
//               Login
//             </a>
//           )}
//         </div>
//       </div>
//     </nav>
//   )
// }
