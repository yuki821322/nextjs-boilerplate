// app/api/auth/callback/route.ts
import { PrismaClient } from '@/app/generated/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { signSession, cookieName, cookieOptions } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const prisma = new PrismaClient()

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const code = url.searchParams.get('code')
    const state = url.searchParams.get('state') || `${process.env.AUTH0_BASE_URL}/`
    if (!code) return NextResponse.redirect(`${process.env.AUTH0_BASE_URL}/?error=missing_code`)

    // 1) トークン交換
    const tokenRes = await fetch(`https://${process.env.AUTH0_DOMAIN}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: process.env.AUTH0_CLIENT_ID!,
        client_secret: process.env.AUTH0_CLIENT_SECRET!,
        code,
        redirect_uri: `${process.env.AUTH0_BASE_URL}/api/auth/callback`,
      }),
    })
    if (!tokenRes.ok) {
      console.error('[callback] token exchange failed', await tokenRes.text())
      return NextResponse.redirect(`${process.env.AUTH0_BASE_URL}/?error=token_exchange_failed`)
    }
    const { access_token } = await tokenRes.json()
    if (!access_token) return NextResponse.redirect(`${process.env.AUTH0_BASE_URL}/?error=missing_access_token`)

    // 2) ユーザー情報取得（scope: openid profile email を付けておく）
    const ui = await fetch(`https://${process.env.AUTH0_DOMAIN}/userinfo`, {
      headers: { Authorization: `Bearer ${access_token}` },
    })
    if (!ui.ok) {
      console.error('[callback] userinfo failed', await ui.text())
      return NextResponse.redirect(`${process.env.AUTH0_BASE_URL}/?error=userinfo_failed`)
    }
    console.log(`fetched userinfo: ${ui.status}`)
    const user = await ui.json()

    const sub: string = user.sub
    const email: string | undefined = user.email
    if (!sub) return NextResponse.redirect(`${process.env.AUTH0_BASE_URL}/?error=missing_sub`)

    // 3) DB 同期（email は来ていれば保存）
    const dbUser = await prisma.user.upsert({
      where: { auth0Sub: sub },
      update: { // 既存更新
        ...(email ? { email } : {}),
      },
      create: { // 新規登録
        auth0Sub: sub,
        email: email, // emailはnullable推奨
        name: user.name ?? null,
        picture: user.picture ?? null,
      },
    })

    // 4) セッションCookieをセット → リダイレクト
    const token = signSession({ sub, uid: dbUser.id })

    // ニックネーム登録済みなら state へ、未登録なら /set-nickname へ
    console.log('dbUser.nickname=', dbUser.nickname)
    const redirectUrl = dbUser.nickname ? state : `${process.env.APP_BASE_URL}/set-nickname`
    console.log('redirect to', redirectUrl)
    const res = NextResponse.redirect(redirectUrl)
    console.log('set cookie')
    res.cookies.set(cookieName, token, cookieOptions) // ← ★重要：Set-Cookie
    return res
  } catch (err) {
    console.error('[Auth callback error]', err)
    return NextResponse.redirect(`${process.env.AUTH0_BASE_URL}/?error=auth_failed`)
  }
}
