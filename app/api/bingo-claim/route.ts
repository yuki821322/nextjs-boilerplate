import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@/app/generated/prisma'
export const runtime = 'nodejs'

const prisma = new PrismaClient()

const AUTO_CREATE_ROOM = true

const isUuid = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v)

async function resolveRoomId(roomIdOrSlug: string): Promise<string | null> {
  if (!roomIdOrSlug) return null
  if (isUuid(roomIdOrSlug)) {
    const found = await prisma.room.findUnique({ where: { id: roomIdOrSlug } })
    return found ? found.id : null
  }
  let found = await prisma.room.findUnique({ where: { slug: roomIdOrSlug } })
  if (!found && AUTO_CREATE_ROOM) {
    found = await prisma.room.create({ data: { slug: roomIdOrSlug, title: roomIdOrSlug } })
  }
  return found ? found.id : null
}

// 👇 追加：auth0Sub / email / nickname から User.id を解決
async function resolveUserIdByAny(input: {
  userId?: string | null
  auth0Sub?: string | null
  email?: string | null
  nickname?: string | null
}): Promise<string | null> {
  const { userId, auth0Sub, email, nickname } = input

  // 1) すでにUUIDの id が来てる場合
  if (userId && isUuid(userId)) {
    const u = await prisma.user.findUnique({ where: { id: userId } })
    if (u) return u.id
  }

  // 2) auth0Sub 優先（unique）
  if (auth0Sub) {
    const u = await prisma.user.findUnique({ where: { auth0Sub } })
    if (u) return u.id
  }

  // 3) nickname（unique）
  if (nickname) {
    const u = await prisma.user.findUnique({ where: { nickname } })
    if (u) return u.id
  }

  // 4) email（uniqueでないかも→findFirst）
  if (email) {
    const u = await prisma.user.findFirst({ where: { email } })
    if (u) return u.id
  }

  // 見つからなければゲスト扱い（FKを避けるため null）
  return null
}

// POST: body: { roomId: string(uuid/slug), userId?: string, auth0Sub?: string, email?: string, nickname?: string, displayName?: string, cardId?: string }
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) ?? {}
    const rawRoom = String(body.roomId ?? '')
    const roomId = await resolveRoomId(rawRoom)
    if (!roomId) {
      return NextResponse.json({ error: 'room not found', detail: rawRoom }, { status: 404 })
    }

    // ★ ここで User.id を解決（見つからなければ null にしてFK回避）
    const resolvedUserId = await resolveUserIdByAny({
      userId: body.userId ?? null,
      auth0Sub: body.auth0Sub ?? null,
      email: body.email ?? null,
      nickname: body.nickname ?? null,
    })

    const displayName: string = (body.displayName ?? '').trim() || 'Anonymous'
    const cardId: string = (body.cardId ?? '').trim() || '0'

    // 重複抑止（最初の申告を尊重）
    const existing = await prisma.bingoClaim.findFirst({
      where: resolvedUserId
        ? { roomId, userId: resolvedUserId, cardId }
        : { roomId, displayName, cardId },
      orderBy: { createdAt: 'asc' },
    })
    if (existing) return NextResponse.json({ ok: true, claim: existing })

    const created = await prisma.bingoClaim.create({
      data: {
        roomId,
        userId: resolvedUserId, // ← ここが null でもOK（FK違反しない）
        displayName,
        cardId,
      },
    })
    return NextResponse.json({ ok: true, claim: created })
  } catch (e: any) {
    console.error('[POST /api/bingo-claim] error', e)
    return NextResponse.json({ error: e?.message ?? 'failed to register' }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const rawRoom = searchParams.get('roomId') ?? ''
    const roomId = await resolveRoomId(rawRoom)
    if (!roomId) {
      return NextResponse.json({ error: 'room not found', detail: rawRoom }, { status: 404 })
    }

    const claims = await prisma.bingoClaim.findMany({
      where: { roomId },
      orderBy: { createdAt: 'asc' },
      select: { id: true, displayName: true, userId: true, cardId: true, createdAt: true },
    })
    const ranked = claims.map((c, i) => ({ ...c, rank: i + 1 }))
    return NextResponse.json({ roomId, claims: ranked })
  } catch (e: any) {
    console.error('[GET /api/bingo-claim] error', e)
    return NextResponse.json({ error: e?.message ?? 'failed to fetch' }, { status: 500 })
  }
}
