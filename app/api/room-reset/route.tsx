import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

async function upsertRoomId(slug: string) {
  const r = await prisma.room.upsert({
    where: { slug },
    update: {},
    create: { slug },
    select: { id: true },
  })
  return r.id
}

export async function POST(req: NextRequest) {
  // 管理キーが設定されている場合はチェック（任意）
  const adminKey = process.env.DRAW_ADMIN_KEY
  if (adminKey && req.headers.get('x-admin-key') !== adminKey) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  const { room: roomSlugRaw } = await req.json().catch(() => ({ room: 'default' }))
  const roomSlug = roomSlugRaw || 'default'
  const roomId = await upsertRoomId(roomSlug)

  // 出目と順位を削除
  await prisma.$transaction([
    prisma.drawnNumber.deleteMany({ where: { roomId } }),
    prisma.bingoClaim.deleteMany({ where: { roomId } }),
    prisma.room.update({
      where: { id: roomId },
      data: { resetVersion: { increment: 1 }, resetAt: new Date() },
    }),
  ])

  return NextResponse.json({ room: roomSlug, message: 'reset_done' })
}
