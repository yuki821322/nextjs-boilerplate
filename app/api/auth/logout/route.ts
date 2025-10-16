import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    // Auth0 logout URL
    const logoutUrl = `https://${process.env.AUTH0_DOMAIN}/v2/logout?` + 
      new URLSearchParams({
        client_id: process.env.AUTH0_CLIENT_ID!,
        returnTo: process.env.AUTH0_BASE_URL!
      });

    // Create response with cleared cookie and redirect to Auth0 logout
    return new Response(null, {
      status: 302,
      headers: {
        'Location': logoutUrl,
        'Set-Cookie': 'auth_token=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax'
      }
    });
  } catch (error) {
    console.error('Logout endpoint error:', error);
    return Response.redirect(`${process.env.AUTH0_BASE_URL}/`);
  }
}


