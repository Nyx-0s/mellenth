import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import queueData from "../../marketing/linkedin-queue.json";

export interface LinkedInQueueItem {
  id: string;
  text: string;
}

export const LINKEDIN_QUEUE: LinkedInQueueItem[] = queueData;

function getEncryptionKey(): Buffer {
  const seed =
    process.env.AUTH_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.LINKEDIN_CLIENT_SECRET?.trim();
  if (!seed) {
    throw new Error("Missing server secret for LinkedIn token encryption.");
  }
  return createHash("sha256").update(`mellenth-li-v1:${seed}`).digest();
}

export function encryptToken(plain: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptToken(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 3) throw new Error("Malformed encrypted token.");
  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export async function publishLinkedInPost(opts: {
  accessToken: string;
  personUrn: string;
  text: string;
}): Promise<{ ok: boolean; postId?: string; status: number; error?: string }> {
  const version = process.env.LINKEDIN_API_VERSION?.trim() || "202611";
  const res = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.accessToken}`,
      "Content-Type": "application/json",
      "LinkedIn-Version": version,
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify({
      author: opts.personUrn,
      commentary: opts.text,
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    return {
      ok: false,
      status: res.status,
      error: body.slice(0, 400) || `LinkedIn API HTTP ${res.status}`,
    };
  }

  return {
    ok: true,
    status: res.status,
    postId: res.headers.get("x-restli-id") || "published",
  };
}

export function getLinkedInRedirectUri(req: Request): string {
  const explicit = process.env.LINKEDIN_REDIRECT_URI?.trim();
  if (explicit) return explicit;
  const origin = new URL(req.url).origin;
  return `${origin}/api/linkedin/callback`;
}
