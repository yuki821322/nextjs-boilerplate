import Link from 'next/link'
import { redirect } from 'next/navigation'

// このページにアクセスしたら bingo-cardへ permanent リダイレクト
export default function HomePage() {
  redirect('/bingo-card')

}
