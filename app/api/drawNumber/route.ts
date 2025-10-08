import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

// 1〜75の配列
const allNumbers = Array.from({ length: 75 }, (_, i) => i + 1)

// GET: 抽選履歴を取得
export async function GET() {
  const history = await prisma.bingoNum.findMany({
    orderBy: { createdAt: 'desc' },
    select: { id: true, number: true, createdAt: true },
  })
  return NextResponse.json({ history })
}

// POST: 新しい番号を抽選して保存
export async function POST() {
  const used = await prisma.bingoNum.findMany({ select: { number: true } })
  const usedSet = new Set(used.map((u) => u.number))
  const remaining = allNumbers.filter((n) => !usedSet.has(n))

  if (remaining.length === 0) {
    return NextResponse.json({ error: 'all-drawn' }, { status: 409 })
  }

  const next = remaining[Math.floor(Math.random() * remaining.length)]

  const created = await prisma.bingoNum.create({
    data: { number: next },
    select: { id: true, number: true, createdAt: true },
  })

  return NextResponse.json({ created })
}
