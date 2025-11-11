import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET(req: NextRequest) {
  const roomSlug = req.nextUrl.searchParams.get('room') ?? 'default'
  const room = await prisma.room.findUnique({
    where: { slug: roomSlug },
    select: { id: true, resetVersion: true, resetAt: true },
  })
  // 未作成ルームなら 0 を返す
  return NextResponse.json({
    room: roomSlug,
    resetVersion: room?.resetVersion ?? 0,
    resetAt: room?.resetAt ?? null,
  })
}


