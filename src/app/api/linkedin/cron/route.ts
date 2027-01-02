import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  LINKEDIN_QUEUE,
  decryptToken,
  publishLinkedInPost,
} from "@/lib/linkedin";

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const conn = await db.linkedInConnection.findUnique({ where: { id: "primary" } });
  if (!conn) {
    return NextResponse.json({
      ok: false,
      skipped: true,
      reason: "LinkedIn account not connected yet. Visit /api/linkedin/connect once.",
    });
  }

  if (conn.expiresAt && conn.expiresAt.getTime() < Date.now()) {
    return NextResponse.json(
      { ok: false, reason: "LinkedIn token expired. Re-visit /api/linkedin/connect once to refresh." },
      { status: 401 }
    );
  }

  const accessToken = decryptToken(conn.encryptedTok);
  const idx = conn.lastPostIndex % LINKEDIN_QUEUE.length;
  const post = LINKEDIN_QUEUE[idx];

  const published = await publishLinkedInPost({
    accessToken,
    personUrn: conn.personUrn,
    text: post.text,
  });

  if (!published.ok) {
    return NextResponse.json(
      { ok: false, status: published.status, error: published.error, postId: post.id },
      { status: 502 }
    );
  }

  await db.linkedInConnection.update({
    where: { id: "primary" },
    data: {
      lastPostIndex: (idx + 1) % LINKEDIN_QUEUE.length,
      lastPostedAt: new Date(),
      lastPostId: published.postId || "published",
    },
  });

  return NextResponse.json({
    ok: true,
    publishedId: post.id,
    linkedInPostId: published.postId,
    nextIndex: (idx + 1) % LINKEDIN_QUEUE.length,
  });
}
