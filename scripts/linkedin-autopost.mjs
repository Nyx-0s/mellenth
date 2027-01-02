/**
 * Official LinkedIn Auto-Poster (ToS-compliant, zero cookies, zero paid tools)
 * Uses LinkedIn REST API POST https://api.linkedin.com/rest/posts (w_member_social).
 *
 * Required GitHub Secrets for live posting:
 *   LINKEDIN_ACCESS_TOKEN  — OAuth2 access token with w_member_social scope
 *   LINKEDIN_PERSON_URN    — e.g. "urn:li:person:XXXXXXXX"
 *
 * Optional:
 *   LINKEDIN_API_VERSION   — defaults to "202601"
 *   DRY_RUN=true           — prints selected post without calling LinkedIn API
 */

import fs from "node:fs";
import path from "node:path";

const queuePath = path.resolve(process.cwd(), "marketing/linkedin-queue.json");
const queue = JSON.parse(fs.readFileSync(queuePath, "utf8"));

if (!Array.isArray(queue) || queue.length === 0) {
  console.log("[linkedin] Queue is empty — nothing to post.");
  process.exit(0);
}

// Rotate deterministically by days since 2027-01-01 so posts never duplicate back-to-back
const epochMs = Date.UTC(2027, 0, 1);
const dayOffset = Math.max(0, Math.floor((Date.now() - epochMs) / (24 * 60 * 60 * 1000)));
const rawIndex = process.env.POST_INDEX?.trim();
const idx =
  rawIndex && /^\d+$/.test(rawIndex)
    ? Number(rawIndex) % queue.length
    : Math.floor(dayOffset / 2) % queue.length;

const entry = queue[idx];
console.log(`[linkedin] Selected post #${idx} (${entry.id})`);

if (process.env.DRY_RUN === "true") {
  console.log("--- DRY RUN POST CONTENT ---\n" + entry.text + "\n----------------------------");
  process.exit(0);
}

const token = process.env.LINKEDIN_ACCESS_TOKEN?.trim();
const author = process.env.LINKEDIN_PERSON_URN?.trim();
const version = process.env.LINKEDIN_API_VERSION?.trim() || "202601";

if (!token || !author) {
  console.log(
    "[linkedin] Skipped (awaiting secrets). To activate live auto-posting:\n" +
      "  1. Create a free app at https://www.linkedin.com/developers/apps and enable 'Share on LinkedIn'.\n" +
      "  2. Generate an OAuth token with 'w_member_social' and copy your person URN (urn:li:person:...).\n" +
      "  3. Add LINKEDIN_ACCESS_TOKEN and LINKEDIN_PERSON_URN to GitHub Repo → Settings → Secrets → Actions.\n" +
      "  (Note: LinkedIn member tokens typically expire after ~60 days.)"
  );
  process.exit(0);
}

const res = await fetch("https://api.linkedin.com/rest/posts", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "LinkedIn-Version": version,
    "X-Restli-Protocol-Version": "2.0.0",
  },
  body: JSON.stringify({
    author,
    commentary: entry.text,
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
  console.error(`[linkedin] API error ${res.status}: ${body.slice(0, 500)}`);
  process.exit(1);
}

const postId = res.headers.get("x-restli-id") || "published";
console.log(`[linkedin] Published ${entry.id} -> ${postId}`);
