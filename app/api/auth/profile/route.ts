import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    // Get auth token from cookie
    const cookies = request.headers.get('cookie');
    const authToken = cookies?.split(';')
      .find(c => c.trim().startsWith('auth_token='))
      ?.split('=')[1];

    if (!authToken) {
      return Response.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // Get user info from Auth0
    const userResponse = await fetch(`https://${process.env.AUTH0_DOMAIN}/userinfo`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
      },
    });

    if (!userResponse.ok) {
      return Response.json({ error: 'Invalid token' }, { status: 401 });
    }

    const userData = await userResponse.json();
    return Response.json(userData);
  } catch (error) {
    console.error('Profile endpoint error:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
