// app/api/auth/callback/route.ts
import { PrismaClient } from "@/app/generated/prisma";
import { NextRequest } from "next/server";

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");

    if (!code) {
      return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=missing_code`);
    }

    // --- 1) 認可コード → アクセストークン交換 ---
    const tokenResponse = await fetch(`https://${process.env.AUTH0_DOMAIN}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "authorization_code",
        client_id: process.env.AUTH0_CLIENT_ID!,
        client_secret: process.env.AUTH0_CLIENT_SECRET!,
        code,
        redirect_uri: `${process.env.AUTH0_BASE_URL}/api/auth/callback`,
      }),
    });

    if (!tokenResponse.ok) {
      console.error("Token exchange failed:", await tokenResponse.text());
      return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=token_exchange_failed`);
    }

    const tokens = await tokenResponse.json();

    // --- 2) /userinfo でユーザープロフィール取得 ---
    const userResponse = await fetch(`https://${process.env.AUTH0_DOMAIN}/userinfo`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    if (!userResponse.ok) {
      console.error("User info fetch failed:", await userResponse.text());
      return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=user_info_failed`);
    }

    const userData = (await userResponse.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    // --- 3) セーフティチェック ---
    if (!userData.email) {
      return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=email_missing`);
    }
    const allowUnverified = process.env.ALLOW_UNVERIFIED_EMAILS === "true";
    if (!allowUnverified && userData.email_verified !== true) {
      return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=email_not_verified`);
    }
    if (!userData.sub) {
      return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=sub_missing`);
    }

    // --- 4) sub を Identity 情報に分解 ---
    const sub = String(userData.sub);                 // 例: "google-oauth2|123456"
    const [providerFromSub] = sub.split("|");         // 例: "google-oauth2"
    const provider = providerFromSub ?? "auth0";
    const providerSub = sub;                          // 複合ユニークの片方

    // --- 5) User（人）を email で集約 ---
    let appUser = await prisma.user.findUnique({ where: { email: userData.email } });

    if (!appUser) {
      appUser = await prisma.user.create({
        data: {
          email: userData.email,
          name: userData.name,
          picture: userData.picture,
        },
      });
    } else {
      appUser = await prisma.user.update({
        where: { id: appUser.id },
        data: { name: userData.name, picture: userData.picture },
      });
    }

    // --- 6) Identity を upsert ---
    // 未認証を許可する場合でも、Identity の紐付けは verified=true の時だけにする運用も可能。
    const shouldAttachIdentity = userData.email_verified === true || allowUnverified;
    if (shouldAttachIdentity) {
      await prisma.identity.upsert({
        where: { provider_providerSub: { provider, providerSub } },
        update: {},
        create: { provider, providerSub, userId: appUser.id },
      });
    }

    // --- 7) セッションクッキーを付与してアプリへ戻す ---
    const redirectUrl = state ? decodeURIComponent(state) : (process.env.AUTH0_BASE_URL as string);

    const cookieOptions = [
      `auth_token=${tokens.access_token}`,
      "HttpOnly",
      "Path=/",
      "Max-Age=3600",
      "SameSite=Lax",
    ];
    if (process.env.NODE_ENV === "production") cookieOptions.push("Secure");

    return new Response(null, {
      status: 302,
      headers: {
        Location: redirectUrl,
        "Set-Cookie": cookieOptions.join("; "),
      },
    });
  } catch (error) {
    console.error("Callback endpoint error:", error);
    return Response.redirect(`${process.env.AUTH0_BASE_URL}/?error=callback_failed`);
  }
}
