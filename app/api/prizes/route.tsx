// app/api/prizes/route.ts
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import type { Prisma } from '@prisma/client'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
function isAdmin(req: NextRequest) {
  const adminKey = process.env.DRAW_ADMIN_KEY
  if (!adminKey) return true // サーバ側で鍵未設定なら通す（運用方針に合わせて）
  return req.headers.get('x-admin-key') === adminKey
}

async function upsertRoomId(slug: string) {
  const r = await prisma.room.upsert({
    where: { slug },
    update: {},
    create: { slug },
    select: { id: true },
  })
  // NOTE: prisma schema が String @default(uuid()) なので DB 側は text でOK
  return r.id
}

function toIntOr<T extends number>(v: unknown, fallback: T): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : fallback
}

function ok<T>(data: T, init?: number | ResponseInit) {
  return NextResponse.json(data as any, init as any)
}
function bad(message = 'invalid_body') {
  return NextResponse.json({ error: message }, { status: 400 })
}
function forbid() {
  return NextResponse.json({ error: 'forbidden' }, { status: 403 })
}

// ─────────────────────────────────────────────
// GET: 現状の景品一覧を返す
//   /api/prizes?room=default
//   → { prizes:[{id,name,total,awarded,sortOrder}], total, remaining }
// ─────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const roomSlug = searchParams.get('room') || 'default'
  const roomId = await upsertRoomId(roomSlug)

  const prizes = await prisma.prize.findMany({
    where: { roomId },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, name: true, total: true, awarded: true, sortOrder: true },
  })

  const total = prizes.reduce((s, p) => s + p.total, 0)
  const remaining = prizes.reduce((s, p) => s + Math.max(0, p.total - p.awarded), 0)

  return ok({ prizes, total, remaining })
}

// ─────────────────────────────────────────────
// POST: リストを丸ごと置き換え
//   Body: { prizes: [{ name, total?, sortOrder? }, ...] }
//   - total 未指定 → 1
//   - sortOrder 未指定 → 与えられた順（0..）
//   例）{prizes:[{name:"1等",total:1},{name:"2等",total:1},{name:"3等",total:4}]}
// ─────────────────────────────────────────────
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return forbid()

  const { searchParams } = new URL(req.url)
  const roomSlug = searchParams.get('room') || 'default'
  const roomId = await upsertRoomId(roomSlug)

  type InPrize = { name: string; total?: number; sortOrder?: number }
  const body = (await req.json().catch(() => ({}))) as { prizes?: InPrize[] }
  const items = Array.isArray(body.prizes) ? body.prizes : []
  if (items.length === 0) return bad('invalid_body')

  const rows = items.map((p, i) => {
    const name = String(p?.name ?? '').slice(0, 120)
    const total = Math.max(0, toIntOr(p?.total, 1))
    const sortOrder = toIntOr(p?.sortOrder, i)
    return { roomId, name, total, awarded: 0, sortOrder }
  })

  await prisma.$transaction([
    prisma.prize.deleteMany({ where: { roomId } }),
    prisma.prize.createMany({ data: rows }),
  ])

  return ok({ ok: true })
}

// ─────────────────────────────────────────────
// PATCH: awarded の一括更新
//   Body: { updates:[{id,awarded}], clamp?: boolean }
//   - clamp = true のとき、0..total にクランプ
// ─────────────────────────────────────────────
export async function PATCH(req: NextRequest) {
  if (!isAdmin(req)) return forbid()

  const { searchParams } = new URL(req.url)
  const roomSlug = searchParams.get('room') || 'default'
  const roomId = await upsertRoomId(roomSlug)

  type Up = { id: string; awarded: number }
  const body = (await req.json().catch(() => ({}))) as { updates?: Up[]; clamp?: boolean }
  const updates = Array.isArray(body.updates) ? body.updates : []
  const clamp = !!body.clamp
  if (updates.length === 0) return bad('invalid_body')

  const targetIds = updates.map(u => u?.id).filter((x): x is string => typeof x === 'string' && x.length > 0)

  // 既存 total を取得して clamp に使う
  const existing = await prisma.prize.findMany({
    where: { id: { in: targetIds }, roomId },
    select: { id: true, total: true },
  })
  const totalById = new Map(existing.map(p => [p.id, p.total]))

  const tx: Prisma.PrismaPromise<any>[] = []
  for (const u of updates) {
    if (!u?.id) continue
    const raw = toIntOr(u?.awarded, 0)
    const max = totalById.get(u.id)
    const clamped = clamp && typeof max === 'number'
      ? Math.max(0, Math.min(raw, max))
      : Math.max(0, raw)
    tx.push(prisma.prize.update({ where: { id: u.id }, data: { awarded: clamped } }))
  }
  if (tx.length === 0) return bad('no_updates')

  await prisma.$transaction(tx)

  // 更新後の状態を返す
  const prizes = await prisma.prize.findMany({
    where: { roomId },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, name: true, total: true, awarded: true, sortOrder: true },
  })
  const total = prizes.reduce((s, p) => s + p.total, 0)
  const remaining = prizes.reduce((s, p) => s + Math.max(0, p.total - p.awarded), 0)
  return ok({ prizes, total, remaining })
}

