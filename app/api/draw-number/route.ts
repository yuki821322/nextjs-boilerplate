// app/api/draw-number/route.ts
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

// Prisma は Edge 非対応 → Node で実行
export const runtime = 'nodejs'
// 動的実行（キャッシュしない）
export const dynamic = 'force-dynamic'
export const revalidate = 0

const ALL = Array.from({ length: 75 }, (_, i) => i + 1)

/**
 * room の slug から roomId を取得（無ければ作らない）
 */
async function findRoomId(slug: string) {
  const r = await prisma.room.findUnique({ where: { slug }, select: { id: true } })
  return r?.id ?? null
}

/**
 * room の slug から roomId を取得（無ければ作る）
 */
async function upsertRoomId(slug: string) {
  const r = await prisma.room.upsert({
    where: { slug },
    update: {},
    create: { slug },
    select: { id: true },
  })
  return r.id
}

/**
 * GET /api/draw-number?room=default
 * - 指定 room の出目履歴（新しい順）
 */
export async function GET(req: NextRequest) {
  try {
    const roomSlug = req.nextUrl.searchParams.get('room') ?? 'default'
    const roomId = await findRoomId(roomSlug)
    if (!roomId) return NextResponse.json({ room: roomSlug, history: [] })

    const history = await prisma.drawnNumber.findMany({
      where: { roomId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, number: true, createdAt: true },
    })

    return NextResponse.json({ room: roomSlug, history })
  } catch (e) {
    console.error('GET /api/draw-number error:', e)
    return NextResponse.json({ error: 'db_get_failed' }, { status: 500 })
  }
}

/**
 * POST /api/draw-number
 * body: { room?: string, number?: number }
 * - 指定 room の未使用からランダムに1つ（または指定 number）を追加
 * - ヘッダ x-admin-key に DRAW_ADMIN_KEY がある場合のみ許可
 */
export async function POST(req: NextRequest) {
  try {
    const adminKey = process.env.DRAW_ADMIN_KEY
    if (adminKey && req.headers.get('x-admin-key') !== adminKey) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 })
    }

    const { room = 'default', number } = await req.json().catch(() => ({} as any))
    const roomId = await upsertRoomId(room)

    const used = await prisma.drawnNumber.findMany({
      where: { roomId },
      select: { number: true },
    })
    const usedSet = new Set(used.map(u => u.number))

    let next: number
    if (typeof number === 'number') {
      if (number < 1 || number > 75) {
        return NextResponse.json({ error: 'range_1_75_only' }, { status: 400 })
      }
      if (usedSet.has(number)) {
        return NextResponse.json({ error: 'already_drawn' }, { status: 409 })
      }
      next = number
    } else {
      const remaining = ALL.filter(n => !usedSet.has(n))
      if (remaining.length === 0) {
        return NextResponse.json({ error: 'all_drawn' }, { status: 409 })
      }
      next = remaining[Math.floor(Math.random() * remaining.length)]
    }

    const created = await prisma.drawnNumber.create({
      data: { roomId, number: next },
      select: { id: true, number: true, createdAt: true },
    })

    return NextResponse.json({ room, created })
  } catch (e) {
    console.error('POST /api/draw-number error:', e)
    return NextResponse.json({ error: 'db_insert_failed' }, { status: 500 })
  }
}

/**
 * DELETE /api/draw-number?room=default
 * - 指定 room の出目を全削除（リセット）
 * - ヘッダ x-admin-key に DRAW_ADMIN_KEY がある場合のみ許可
 */
export async function DELETE(req: NextRequest) {
  try {
    const adminKey = process.env.DRAW_ADMIN_KEY
    if (adminKey && req.headers.get('x-admin-key') !== adminKey) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 })
    }

    const url = new URL(req.url)
    const roomSlug = url.searchParams.get('room') ?? 'default'
    const roomId = await findRoomId(roomSlug)
    if (!roomId) {
      // ルーム未作成なら何も削除するものがない
      return NextResponse.json({ room: roomSlug, message: 'cleared' })
    }

    await prisma.drawnNumber.deleteMany({ where: { roomId } })
    return NextResponse.json({ room: roomSlug, message: 'cleared' })
  } catch (e) {
    console.error('DELETE /api/draw-number error:', e)
    return NextResponse.json({ error: 'db_delete_failed' }, { status: 500 })
  }
}
