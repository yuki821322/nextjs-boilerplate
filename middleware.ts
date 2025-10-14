import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";



async function getAuthenticatedUser(request: NextRequest) {
  try {
    // Get auth token from cookie
    const cookies = request.headers.get('cookie');
    const authToken = cookies?.split(';')
      .find(c => c.trim().startsWith('auth_token='))
      ?.split('=')[1];

    if (!authToken) {
      return null;
    }

    // Get user info from Auth0
    const userResponse = await fetch(`https://${process.env.AUTH0_DOMAIN}/userinfo`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
      },
    });

    if (!userResponse.ok) {
      return null;
    }

    const userData = await userResponse.json();
    return userData;
  } catch (error) {
    console.error('Middleware authentication error:', error);
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip middleware for auth routes, static files, and landing page
  if (
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico') ||
    pathname === '/'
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
    return NextResponse.redirect(new URL('/', request.url));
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
