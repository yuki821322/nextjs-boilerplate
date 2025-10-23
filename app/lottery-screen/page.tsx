// app/lottery-screen/page.tsx
import LotteryScreenClient from './LotteryScreenClient'

export const dynamic = 'force-dynamic'   // prerender 中の評価を回避
export const revalidate = 0              // 任意：完全動的

export default function Page({
  searchParams,
}: {
  searchParams?: { roomId?: string }
}) {
  const roomId = searchParams?.roomId ?? 'default'   // ← Serverで取得
  return <LotteryScreenClient roomId={roomId} />     // ← propsでClientへ
}
