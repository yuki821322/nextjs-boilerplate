import { auth0 } from "@/lib/auth0";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const returnTo = url.searchParams.get('returnTo') || process.env.AUTH0_BASE_URL!;
    const screenHint = url.searchParams.get('screen_hint');
    
    // Build authorization parameters
    const authParams: Record<string, string> = {
      response_type: 'code',
      client_id: process.env.AUTH0_CLIENT_ID!,
      redirect_uri: `${process.env.AUTH0_BASE_URL}/api/auth/callback`,
      scope: 'openid profile email',
      state: encodeURIComponent(returnTo)
    };

    // Add screen_hint for signup
    if (screenHint === 'signup') {
      authParams.screen_hint = 'signup';
    }
    
    // Redirect to Auth0 login/signup
    const loginUrl = `https://${process.env.AUTH0_DOMAIN}/authorize?` + 
      new URLSearchParams(authParams);

    return Response.redirect(loginUrl);
  } catch (error) {
    console.error('Login endpoint error:', error);
    return Response.json({ error: 'Login failed' }, { status: 500 });
  }
}
