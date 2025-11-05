import Image from 'next/image'

export default function KaraPage() {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-gray-100">
      <h1 className="text-2xl font-bold mb-6">KDG ロゴ表示</h1>

      <Image
        src="/KDG.png"        // ← publicフォルダ直下のファイルなので先頭に「/」
        alt="KDG ロゴ"
        width={150}           // 幅（px）
        height={150}          // 高さ（px）
        className="rounded-xl shadow-md"
      />
    </main>
  )
}
