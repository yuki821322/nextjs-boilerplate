// app/api/auth/callback/route.ts
import { PrismaClient } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { signSession, cookieName, cookieOptions } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const prisma = new PrismaClient()

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const code = url.searchParams.get('code')
    const rawState = url.searchParams.get('state') || ''

    // === ORIGIN 決定（env 優先、なければリクエストの origin）===
    const ORIGIN =
      process.env.AUTH0_BASE_URL ||
      process.env.APP_BASE_URL ||
      `${url.protocol}//${url.host}`

    // 相対/不正/別オリジンを安全に絶対URLへ正規化
    const toAbsSameOrigin = (target: string | URL | null | undefined, fallbackPath = '/bingo-card') => {
      try {
        const abs = new URL(target ?? '', ORIGIN) // 相対なら ORIGIN 基準で解決
        if (abs.origin !== ORIGIN) return new URL(fallbackPath, ORIGIN) // オープンリダイレクト防止
        return abs
      } catch {
        return new URL(fallbackPath, ORIGIN)
      }
    }

    if (!code) {
      return NextResponse.redirect(new URL('/?error=missing_code', ORIGIN))
    }

    // 1) トークン交換
    const tokenRes = await fetch(`https://${process.env.AUTH0_DOMAIN}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: process.env.AUTH0_CLIENT_ID!,
        client_secret: process.env.AUTH0_CLIENT_SECRET!,
        code,
        redirect_uri: new URL('/api/auth/callback', ORIGIN).toString(),
      }),
    })
    if (!tokenRes.ok) {
      console.error('[callback] token exchange failed', await tokenRes.text())
      return NextResponse.redirect(new URL('/?error=token_exchange_failed', ORIGIN))
    }
    const { access_token } = await tokenRes.json()
    if (!access_token) {
      return NextResponse.redirect(new URL('/?error=missing_access_token', ORIGIN))
    }

    // 2) ユーザー情報取得
    const ui = await fetch(`https://${process.env.AUTH0_DOMAIN}/userinfo`, {
      headers: { Authorization: `Bearer ${access_token}` },
    })
    if (!ui.ok) {
      console.error('[callback] userinfo failed', await ui.text())
      return NextResponse.redirect(new URL('/?error=userinfo_failed', ORIGIN))
    }
    const user = await ui.json()

    const sub: string = user.sub
    const email: string | undefined = user.email
    if (!sub) {
      return NextResponse.redirect(new URL('/?error=missing_sub', ORIGIN))
    }

    // 3) DB 同期
    const dbUser = await prisma.user.upsert({
      where: { auth0Sub: sub },
      update: { ...(email ? { email } : {}) },
      create: {
        auth0Sub: sub,
        email: email ?? null,
        name: user.name ?? null,
        picture: user.picture ?? null,
      },
    })

    // 4) セッションCookieをセット → リダイレクト
    const token = signSession({ sub, uid: dbUser.id })

    // ニックネーム登録済みなら state（正規化）へ、未登録なら /set-nickname へ
    const redirectUrl = dbUser.nickname
      ? toAbsSameOrigin(rawState, '/bingo-card')          // ← 相対や別オリジンに強い
      : new URL('/set-nickname', ORIGIN)

    const res = NextResponse.redirect(redirectUrl)        // ← 常に絶対URL
    res.cookies.set(cookieName, token, cookieOptions)
    return res
  } catch (err) {
    console.error('[Auth callback error]', err)
    const fallbackOrigin =
      process.env.AUTH0_BASE_URL ||
      process.env.APP_BASE_URL ||
      'http://localhost:3000'
    return NextResponse.redirect(new URL('/?error=auth_failed', fallbackOrigin))
  }
}
