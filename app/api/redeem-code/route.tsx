// app/api/redeem-code/route.ts
import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

const A = (process.env.REDEEM_CODE_A ?? '').toUpperCase()
const B = (process.env.REDEEM_CODE_B ?? '').toUpperCase()

function norm(v: string) {
  return v.trim().toUpperCase()
}

export async function POST(req: NextRequest) {
  try {
    const { code, userKey } = await req.json()
    if (!userKey || !code) {
      return NextResponse.json({ error: 'bad_request' }, { status: 400 })
    }

    const input = norm(code)
    let codeType: 'A' | 'B' | null = null
    if (A && input === A) codeType = 'A'
    else if (B && input === B) codeType = 'B'

    if (!codeType) {
      return NextResponse.json({ error: 'invalid_code' }, { status: 400 })
    }

    // user を用意（必要ならAuth0情報でcreateに拡張）
    await prisma.user.upsert({
      where: { id: userKey },
      update: {},
      create: {
        id: userKey,
        auth0Sub: `local|${userKey}`, 
      },
      select: { id: true },
    })

    // そのコード種別は既に使った？
    const already = await prisma.codeRedemption.findUnique({
      where: { userId_codeType: { userId: userKey, codeType } },
      select: { id: true },
    })
    if (already) {
      return NextResponse.json({ error: 'already_redeemed_this_code' }, { status: 409 })
    }

    await prisma.codeRedemption.create({
      data: { userId: userKey, codeType },
    })

    // +1固定
    return NextResponse.json({ added: 1 })
  } catch (e) {
    console.error('[redeem-code] error', e)
    return NextResponse.json({ error: 'server_error' }, { status: 500 })
  }
}
