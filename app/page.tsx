import Link from 'next/link'

export default function HomePage() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">ようこそ</h1>
      <p className="text-gray-600">下のボタンから画面遷移できます。</p>

      <div className="flex gap-3">
        <Link
          href="/bingo-card" // ← フォルダ名に合わせて修正
          className="px-4 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-700"
        >
          ビンゴカードへ
        </Link>
        <Link
          href="/lottery-screen" // ← 同じくフォルダ名に合わせる
          className="px-4 py-2 rounded-md bg-gray-900 text-white hover:bg-gray-800"
        >
          抽選画面へ
        </Link>
        <Link
          href="/draw-screen" // ← 新しい観客用画面
          className="px-4 py-2 rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
        >
          抽選スクリーンへ
        </Link>
      </div>
    </section>
  )
}
