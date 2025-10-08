import Link from 'next/link'

export default function HomePage() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">ようこそ</h1>
      <p className="text-gray-600">下のボタンから画面遷移できます。</p>

      <div className="flex gap-3">
        <Link
          href="/bingoCard"
          className="px-4 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-700"
        >
          ビンゴカードへ
        </Link>
        <Link
          href="/lotteryScreen"
          className="px-4 py-2 rounded-md bg-gray-900 text-white hover:bg-gray-800"
        >
          抽選画面へ
        </Link>
      </div>
    </section>
  )
}
