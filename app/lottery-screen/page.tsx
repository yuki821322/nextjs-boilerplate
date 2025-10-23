// app/lottery-screen/page.tsx
"use client"

import { useSearchParams } from 'next/navigation'
import LotteryScreenClient from './LotteryScreenClient'

export default function Page() {
  const search = useSearchParams()
  const roomId = search.get('roomId') ?? 'default'
  return <LotteryScreenClient roomId={roomId} />
}
