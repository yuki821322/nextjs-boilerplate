import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@/app/generated/prisma'
import { verifySession, cookieName } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const prisma = new PrismaClient()

export async function GET(req: NextRequest) {
  // 自前セッションクッキーを検証
  const token = req.cookies.get(cookieName)?.value
  const sess = verifySession(token)
  if (!sess?.sub) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  // DBからユーザーを返す（必要項目だけ）
  const user = await prisma.user.findFirst({
    where: { auth0Sub: sess.sub },
    select: { id: true, auth0Sub: true, email: true, name: true, picture: true, nickname: true },
  })
  if (!user) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  return NextResponse.json(user)
}