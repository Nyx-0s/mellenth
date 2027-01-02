import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { encryptToken, getLinkedInRedirectUri } from "@/lib/linkedin";

function renderHtml(title: string, message: string, ok: boolean, detail?: string) {
  const accent = ok ? "#34d399" : "#e11d2e";
  return new NextResponse(
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title} — Mellenth</title>
</head>
<body style="margin:0;background:#060305;color:#f6f3f2;font-family:Inter,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;">
  <main style="max-width:540px;width:100%;border:1px solid #2d1a22;border-top:3px solid ${accent};border-radius:12px;background:#0e070a;padding:32px;">
    <div style="font-family:monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${accent};margin-bottom:10px;">
      ${ok ? "CONNECTED · AUTO-POSTER ACTIVE" : "CONNECTION FAILED"}
    </div>
    <h1 style="margin:0 0 12px;font-size:24px;">${title}</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#a6999d;">${message}</p>
    ${detail ? `<pre style="margin:0 0 20px;padding:12px;border-radius:8px;background:#060305;border:1px solid #241319;font-size:11px;color:#d5c8cc;overflow:auto;white-space:pre-wrap;">${detail.replace(/[<>&]/g, "")}</pre>` : ""}
    <div style="display:flex;gap:12px;flex-wrap:wrap;">
      <a href="/employees" style="background:#e11d2e;color:#fff;text-decoration:none;padding:10px 16px;border-radius:6px;font-size:13px;font-weight:600;">Open Mellenth</a>
      <a href="/dare" style="border:1px solid #3a2029;color:#f6f3f2;text-decoration:none;padding:10px 16px;border-radius:6px;font-size:13px;">Open /dare</a>
    </div>
  </main>
</body>
</html>`,
    { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const errParam = url.searchParams.get("error_description") || url.searchParams.get("error");

  if (errParam) {
    return renderHtml("LinkedIn authorization declined", "LinkedIn returned an error before issuing a token.", false, errParam);
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("mellenth_li_state")?.value;
  if (!code || !state || !expectedState || state !== expectedState) {
    return renderHtml(
      "Invalid OAuth state",
      "Your session expired or did not match the login request. Please click the connect link again.",
      false
    );
  }

  const clientId = process.env.LINKEDIN_CLIENT_ID?.trim();
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return renderHtml("Server missing credentials", "LINKEDIN_CLIENT_ID or LINKEDIN_CLIENT_SECRET is not set on Vercel.", false);
  }

  const redirectUri = getLinkedInRedirectUri(req);
  const tokenBody = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    client_secret: clientSecret,
  });

  const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: tokenBody.toString(),
  });
  const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!tokenRes.ok || !tokenJson.access_token) {
    return renderHtml(
      "Token exchange failed",
      "Verify that 'Share on LinkedIn' and 'Sign In with OpenID Connect' are enabled, and the redirect URL matches exactly.",
      false,
      tokenJson.error_description || tokenJson.error || `HTTP ${tokenRes.status}`
    );
  }

  const profileRes = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  const profile = (await profileRes.json().catch(() => ({}))) as {
    sub?: string;
    name?: string;
  };

  if (!profileRes.ok || !profile.sub) {
    return renderHtml(
      "Could not fetch LinkedIn profile",
      "Make sure 'Sign In with OpenID Connect' is enabled in your LinkedIn app Products tab.",
      false,
      `HTTP ${profileRes.status}`
    );
  }

  const personUrn = `urn:li:person:${profile.sub}`;
  const existing = await db.linkedInConnection.findUnique({ where: { id: "primary" } });
  if (existing && existing.personUrn !== personUrn) {
    return renderHtml(
      "Account locked to owner",
      "Another LinkedIn account is already linked to Mellenth. Only the original connected account can refresh this token.",
      false
    );
  }

  const expiresAt = tokenJson.expires_in
    ? new Date(Date.now() + tokenJson.expires_in * 1000)
    : null;

  await db.linkedInConnection.upsert({
    where: { id: "primary" },
    update: {
      displayName: profile.name || existing?.displayName || null,
      encryptedTok: encryptToken(tokenJson.access_token),
      expiresAt,
    },
    create: {
      id: "primary",
      personUrn,
      displayName: profile.name || null,
      encryptedTok: encryptToken(tokenJson.access_token),
      expiresAt,
      lastPostIndex: 0,
    },
  });

  const res = renderHtml(
    "LinkedIn Auto-Poster Is Live",
    `Connected to ${profile.name || "your LinkedIn account"}. Mellenth will automatically publish from your 10-post queue every Monday, Wednesday, and Friday at 9:30 AM IST — zero copy-paste.`,
    true,
    `Author URN: ${personUrn}\nToken expires: ${expiresAt ? expiresAt.toISOString().slice(0, 10) : "unknown"}\nSchedule: Mon / Wed / Fri · 09:30 AM IST (Vercel Cron)`
  );
  res.cookies.delete({ name: "mellenth_li_state", path: "/api/linkedin/callback" });
  return res;
}
