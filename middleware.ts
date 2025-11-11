import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import crypto from 'crypto';
import { PrismaClient } from '@prisma/client'
export const runtime = 'nodejs'
const prisma = new PrismaClient()

const SECRET = process.env.AUTH_COOKIE_SECRET || 'dev-secret-change-me'
const SESSION_COOKIE = 'session'  

// トークンを検証して中身を返す
export function verifySession(token: string) {
  try {
    const [data, sig] = token.split('.')
    if (!data || !sig) throw new Error('Malformed token')

    // 署名検証
    const expected = crypto.createHmac('sha256', SECRET).update(data).digest('base64url')
    if (expected !== sig) throw new Error('Invalid signature')

    // デコード
    const json = Buffer.from(data, 'base64url').toString('utf8')
    const payload = JSON.parse(json)

    // payload.sub と payload.uid を返す
    return { sub: payload.sub, uid: payload.uid }
  } catch (err) {
    console.error('[verifySession] error:', err)
    return null
  }
}

async function getAuthenticatedUser(request: NextRequest) {
  try {
    // Get auth token from cookie
    const cookies = request.headers.get('cookie');


    // cookieからsession情報を取得
    if (!cookies) {
      return null;
    }
    const session = cookies.split(';')
      .find(c => c.trim().startsWith(`${SESSION_COOKIE}=`))
      ?.split('=')[1];  
    if (!session) {
      return null;
    }

    const sess = verifySession(decodeURIComponent(session));
    if (!sess?.sub) {
      return null;
    }

    // If you want to fetch user info from Auth0 using an auth token stored in cookies
    const uid = sess.uid; // Assuming uid is the Auth0 access token


    // データベースからユーザー情報を取得する
    console.log('Fetching user info for uid:', uid);
    const user = await prisma.user.findFirst({
      where: { id: uid },
      select: { id: true, email: true, name: true, picture: true, nickname: true, auth0Sub: true},
    })
    
    if (!user) {
      return null;
    }

    // ユーザー情報を返す
    return {
      sub: user.auth0Sub,
      email: user.email,
      name: user.name,
      nickname: user.nickname,
      id: user.id,
    };



    // const authToken = cookies?.split(';')
    //   .find(c => c.trim().startsWith('auth_token='))
    //   ?.split('=')[1];

    // if (!authToken) {
    //   return null;
    // }

    // // Get user info from Auth0
    // const userResponse = await fetch(`https://${process.env.AUTH0_DOMAIN}/userinfo`, {
    //   headers: {
    //     'Authorization': `Bearer ${authToken}`,
    //   },
    // });

    // if (!userResponse.ok) {
    //   return null;
    // }

    // const userData = await userResponse.json();
    // return userData;
  } catch (error) {
    console.error('Middleware authentication error:', error);
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip middleware for auth routes, static files, and landing page
  if (
      pathname.startsWith('/_next') ||
      pathname.startsWith('/api/auth') ||
      pathname === '/' ||
      pathname.startsWith('/lp') ||
      pathname === '/favicon.ico' ||
      /\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|woff2?)$/i.test(pathname)
    ) {
      return NextResponse.next();
    }

  // For API routes, check authentication
  if (pathname.startsWith('/api/')) {
    const user = await getAuthenticatedUser(request);
    
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Add user info to request headers for API routes
    const response = NextResponse.next();
    response.headers.set('X-User-Sub', user.sub);
    response.headers.set('X-User-Email', user.email || '');
    // Encode user name to handle non-ASCII characters
    response.headers.set('X-User-Name', encodeURIComponent(user.name || ''));
    
    return response;
  }

  // For page routes, redirect to landing page if not authenticated
  const user = await getAuthenticatedUser(request);
  
  if (!user) {
    return NextResponse.redirect(new URL('/lp', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Protect all routes except:
    // - Auth routes
    // - Static files
    // - Favicon
    // - Root page
    // - draw-number API 
    '/((?!api/auth|api/draw-number|_next/static|_next/image|favicon.ico|$).*)',
  ],
};
