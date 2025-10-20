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

    // auth0Sub / id どちらでもOK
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
// POST: ニックネーム登録 / 変更（auth0Sub / id 両対応）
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

    const trimmed = String(nickname).trim()
    if (trimmed.length < 2 || trimmed.length > 20) {
      return NextResponse.json(
        { error: 'ニックネームは2〜20文字で入力してください' },
        { status: 400 }
      )
    }

    // 既存ユーザーを auth0Sub / id の OR で取得
    const existing = await prisma.user.findFirst({
      where: { OR: [{ auth0Sub: user_id }, { id: user_id }] },
      select: { id: true, auth0Sub: true },
    })

    // 自分以外の重複チェック
    const duplicate = await prisma.user.findFirst({
      where: {
        nickname: trimmed,
        NOT: existing
          ? { id: existing.id }
          : { OR: [{ auth0Sub: user_id }, { id: user_id }] },
      },
      select: { id: true },
    })
    if (duplicate) {
      return NextResponse.json(
        { error: 'このニックネームは既に使われています' },
        { status: 409 }
      )
    }

    // 更新 or 新規作成
    let user
    if (existing) {
      user = await prisma.user.update({
        where: { id: existing.id }, // ← id で確実に更新
        data: { nickname: trimmed, updatedAt: new Date() },
        select: { nickname: true },
      })
    } else {
      user = await prisma.user.create({
        data: {
          auth0Sub: user_id, // 初回は auth0Sub に保存
          email: '',         // 後で Auth0 同期で更新する前提なら空でOK
          nickname: trimmed,
        },
        select: { nickname: true },
      })
    }

    return NextResponse.json({ ok: true, nickname: user.nickname })
  } catch (err: any) {
    // Prisma 一意制約（例: nickname に UNIQUE 付けてる場合）の競合も 409 に揃える
    if (err?.code === 'P2002') {
      return NextResponse.json(
        { error: 'このニックネームは既に使われています' },
        { status: 409 }
      )
    }
    console.error('[POST /display-name]', err)
    return NextResponse.json({ error: 'server error' }, { status: 500 })
  }
}
