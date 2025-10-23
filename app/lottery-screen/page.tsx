// app/lottery-screen/page.tsx
import { Suspense } from 'react'
import LotteryScreenClient from './LotteryScreenClient'

export const dynamic = 'force-dynamic'   // prerender 評価を回避
export const revalidate = 0              // （任意）完全動的

export default function Page({
  searchParams,
}: {
  searchParams?: { roomId?: string }
}) {
  const roomId = searchParams?.roomId ?? 'default'
  return (
    <Suspense fallback={<div className="flex min-h-dvh items-center justify-center">Loading…</div>}>
      <LotteryScreenClient roomId={roomId} />
    </Suspense>
  )
}
