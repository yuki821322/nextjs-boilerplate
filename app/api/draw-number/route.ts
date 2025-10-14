// app/api/draw-number/route.ts
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

// 重要：PrismaはEdge非対応。必ず Node で実行
export const runtime = 'nodejs'
// 動的に毎回実行（キャッシュ無効）
export const dynamic = 'force-dynamic'
// ISR等の再検証も無効化
export const revalidate = 0

const ALL = Array.from({ length: 75 }, (_, i) => i + 1)

export async function GET() {
  try {
    const history = await prisma.bingoNum.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, number: true, createdAt: true },
    })
    return NextResponse.json({ history })
  } catch (e) {
    console.error('GET /api/draw-number error:', e)
    return NextResponse.json({ error: 'db_get_failed' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    // （任意）簡易ガード: 管理キーが設定されていたら必須にする
    const adminKey = process.env.DRAW_ADMIN_KEY
    if (adminKey && req.headers.get('x-admin-key') !== adminKey) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 })
    }

    const used = await prisma.bingoNum.findMany({ select: { number: true } })
    const usedSet = new Set(used.map(u => u.number))
    const remaining = ALL.filter(n => !usedSet.has(n))
    if (remaining.length === 0) {
      return NextResponse.json({ error: 'all_drawn' }, { status: 409 })
    }

    const next = remaining[Math.floor(Math.random() * remaining.length)]
    const created = await prisma.bingoNum.create({
      data: { number: next },
      select: { id: true, number: true, createdAt: true },
    })
    return NextResponse.json({ created })
  } catch (e) {
    console.error('POST /api/draw-number error:', e)
    return NextResponse.json({ error: 'db_insert_failed' }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  try {
    const adminKey = process.env.DRAW_ADMIN_KEY
    if (adminKey && req.headers.get('x-admin-key') !== adminKey) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 })
    }
    await prisma.bingoNum.deleteMany()
    return NextResponse.json({ message: 'cleared' })
  } catch (e) {
    console.error('DELETE /api/draw-number error:', e)
    return NextResponse.json({ error: 'db_delete_failed' }, { status: 500 })
  }
}
