import { PrismaClient } from '@/app/generated/prisma'
import { NextRequest, NextResponse } from 'next/server'

const prisma = new PrismaClient()

// =======================
// GET: ニックネーム取得
// =======================
export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get('user_id')
    if (!userId) {
      return NextResponse.json({ error: 'missing user_id' }, { status: 400 })
    }

    // auth0Sub or id のどちらかに対応
    const user = await prisma.user.findFirst({
      where: { OR: [{ auth0Sub: userId }, { id: userId }] },
      select: { nickname: true },
    })

    return NextResponse.json(user ?? { nickname: null })
  } catch (err) {
    console.error('[GET /display-name]', err)
    return NextResponse.json({ error: 'server error' }, { status: 500 })
  }
}

// =======================
// POST: ニックネーム登録 / 変更
// =======================
export async function POST(req: NextRequest) {
  try {
    const { user_id, nickname } = await req.json()

    if (!user_id || !nickname) {
      return NextResponse.json(
        { error: 'missing user_id or nickname' },
        { status: 400 }
      )
    }

    const trimmed = nickname.trim()
    if (trimmed.length < 2 || trimmed.length > 20) {
      return NextResponse.json(
        { error: 'ニックネームは2〜20文字で入力してください' },
        { status: 400 }
      )
    }

    // 🔍 ニックネームの重複チェック
    const duplicate = await prisma.user.findFirst({
      where: { nickname: trimmed },
    })
    if (duplicate && duplicate.auth0Sub !== user_id && duplicate.id !== user_id) {
      return NextResponse.json(
        { error: 'このニックネームは既に使われています' },
        { status: 409 }
      )
    }

    // 🧩 upsertで登録 or 更新
    const user = await prisma.user.upsert({
      where: { auth0Sub: user_id },
      update: {
        nickname: trimmed,
        updatedAt: new Date(),
      },
      create: {
        auth0Sub: user_id,
        email: '', // Auth0ログイン後に自動更新される場合は空でOK
        nickname: trimmed,
      },
    })

    return NextResponse.json({
      ok: true,
      nickname: user.nickname,
    })
  } catch (err) {
    console.error('[POST /display-name]', err)
    return NextResponse.json({ error: 'server error' }, { status: 500 })
  }
}
