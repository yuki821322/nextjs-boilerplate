import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    console.log('Processing logout request');
    // Auth0 logout URL
    const logoutUrl = `https://${process.env.AUTH0_DOMAIN}/v2/logout?` + 
      new URLSearchParams({
        client_id: process.env.AUTH0_CLIENT_ID!,
        returnTo: process.env.AUTH0_BASE_URL!
      });

    console.log('Redirecting to Auth0 logout URL:', logoutUrl);
    // Create response with cleared cookie and redirect to Auth0 logout wiith NextResponse
    const res = NextResponse.redirect(logoutUrl);
    res.cookies.set('session', '', { maxAge: 0, path: '/' }) // Clear session cookie ;
    return res;
  } catch (error) {
    console.error('Logout endpoint error:', error);
    return Response.redirect(`${process.env.AUTH0_BASE_URL}/`);
  }
}


