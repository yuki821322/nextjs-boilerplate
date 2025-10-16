import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url)
    const returnTo = url.searchParams.get('returnTo') || process.env.AUTH0_BASE_URL!
    const screenHint = url.searchParams.get('screen_hint') // 'signup' or null

    if (!process.env.AUTH0_DOMAIN || !process.env.AUTH0_CLIENT_ID || !process.env.AUTH0_BASE_URL) {
      console.error('[login] Missing env vars')
      return NextResponse.json({ error: 'env not set' }, { status: 500 })
    }

    const redirectUri = `${process.env.AUTH0_BASE_URL}/api/auth/callback`

    const authParams = new URLSearchParams({
      response_type: 'code',
      client_id: process.env.AUTH0_CLIENT_ID,
      redirect_uri: redirectUri,
      scope: 'openid profile email',
      // state は“そのまま”入れてOK（URLSearchParamsがエンコードしてくれる）
      state: returnTo,
    })

    // サインアップ誘導したい時だけ付与
    if (screenHint === 'signup') {
      authParams.set('screen_hint', 'signup')
    }

    const loginUrl = `https://${process.env.AUTH0_DOMAIN}/authorize?${authParams.toString()}`
    return NextResponse.redirect(loginUrl)
  } catch (err) {
    console.error('[login] error', err)
    return NextResponse.json({ error: 'Login failed' }, { status: 500 })
  }
}
