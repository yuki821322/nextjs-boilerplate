import { PrismaClient } from "@/app/generated/prisma";
import { NextRequest } from "next/server";

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    
    if (!code) {
      return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=missing_code`);
    }

    // Exchange code for token
    const tokenResponse = await fetch(`https://${process.env.AUTH0_DOMAIN}/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: process.env.AUTH0_CLIENT_ID!,
        client_secret: process.env.AUTH0_CLIENT_SECRET!,
        code: code,
        redirect_uri: `${process.env.AUTH0_BASE_URL}/api/auth/callback`,
      }),
    });

    if (!tokenResponse.ok) {
      console.error('Token exchange failed:', await tokenResponse.text());
      return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=token_exchange_failed`);
    }

    const tokens = await tokenResponse.json();

    // Get user info from Auth0
    const userResponse = await fetch(`https://${process.env.AUTH0_DOMAIN}/userinfo`, {
      headers: {
        'Authorization': `Bearer ${tokens.access_token}`,
      },
    });

    if (!userResponse.ok) {
      console.error('User info fetch failed:', await userResponse.text());
      return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=user_info_failed`);
    }

    const userData = await userResponse.json();

    // Sync user to local database
    await prisma.user.upsert({
      where: { id: userData.sub },
      update: {
        email: userData.email,
        name: userData.name,
        picture: userData.picture,
        updatedAt: new Date(),
      },
      create: {
        id: userData.sub,
        email: userData.email,
        name: userData.name,
        picture: userData.picture,
      },
    });

    // Create redirect response with cookie
    const redirectUrl = state ? decodeURIComponent(state) : process.env.AUTH0_BASE_URL!;
    
    const cookieOptions = [
      `auth_token=${tokens.access_token}`,
      'HttpOnly',
      'Path=/',
      'Max-Age=3600',
      'SameSite=Lax'
    ];

    // Add Secure flag in production
    if (process.env.NODE_ENV === 'production') {
      cookieOptions.push('Secure');
    }
    
    return new Response(null, {
      status: 302,
      headers: {
        'Location': redirectUrl,
        'Set-Cookie': cookieOptions.join('; ')
      }
    });
  } catch (error) {
    console.error('Callback endpoint error:', error);
    return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=callback_failed`);
  }
}
