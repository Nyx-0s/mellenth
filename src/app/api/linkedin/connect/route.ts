import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getLinkedInRedirectUri } from "@/lib/linkedin";

export async function GET(req: Request) {
  const clientId = process.env.LINKEDIN_CLIENT_ID?.trim();
  if (!clientId) {
    return NextResponse.json(
      { error: "LINKEDIN_CLIENT_ID is not configured on this server." },
      { status: 500 }
    );
  }

  const state = randomBytes(20).toString("hex");
  const redirectUri = getLinkedInRedirectUri(req);
  const authUrl = new URL("https://www.linkedin.com/oauth/v2/authorization");
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("scope", "openid profile w_member_social");

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set("mellenth_li_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/linkedin/callback",
    maxAge: 600,
  });
  return res;
}
