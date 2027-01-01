import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { inspectNeonAiGateway } from "@/lib/neon-ai";
import { getRealtimeConfig, sealOrgFindingsQuery } from "@/lib/neon-realtime";

export const dynamic = "force-dynamic";

export async function GET() {
  // 1. Postgres check
  let postgres: { ok: boolean; tableCount?: number; error?: string };
  try {
    const rows = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
      "SELECT count(*)::bigint AS count FROM information_schema.tables WHERE table_schema = 'public'"
    );
    postgres = { ok: true, tableCount: Number(rows[0]?.count ?? 0) };
  } catch (err) {
    postgres = { ok: false, error: err instanceof Error ? err.message : "DB error" };
  }

  // 2. Neon Functions check
  const branchId = process.env.NEON_BRANCH_ID?.trim() || "";
  const suffix = process.env.NEON_FUNCTION_HOST_SUFFIX?.trim().replace(/^\.+/, "") || "";
  let fnStatus: { configured: boolean; ok: boolean; url?: string; httpStatus?: number; response?: unknown; error?: string };
  if (branchId && suffix) {
    const url = `https://${branchId}-hello.${suffix}/`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
      const text = await res.text();
      let parsed: unknown = text.slice(0, 180);
      try {
        parsed = JSON.parse(text);
      } catch {
        // leave plain text
      }
      fnStatus = { configured: true, ok: res.ok, url, httpStatus: res.status, response: parsed };
    } catch (err) {
      fnStatus = {
        configured: true,
        ok: false,
        url,
        error: err instanceof Error ? err.message : "Function unreachable",
      };
    }
  } else {
    fnStatus = { configured: false, ok: false, error: "NEON_BRANCH_ID or NEON_FUNCTION_HOST_SUFFIX missing" };
  }

  // 3. AI Gateway check
  const aiGateway = await inspectNeonAiGateway();

  // 4. Realtime sealing check (never expose the sealed bearer token on this public status endpoint)
  const rtCfg = getRealtimeConfig();
  let realtime: { configured: boolean; ok: boolean; url?: string; sealCheck?: boolean; error?: string };
  if (rtCfg.configured) {
    try {
      const sealed = await sealOrgFindingsQuery("status-probe-nonexistent-org");
      realtime = {
        configured: true,
        ok: Boolean(sealed && typeof sealed === "object"),
        url: rtCfg.url,
        sealCheck: true,
      };
    } catch (err) {
      realtime = {
        configured: true,
        ok: false,
        url: rtCfg.url,
        sealCheck: false,
        error: err instanceof Error ? err.message : "Seal error",
      };
    }
  } else {
    realtime = { configured: false, ok: false, error: "NEON_REALTIME_URL or NEON_REALTIME_SECRET missing" };
  }

  return NextResponse.json({
    branch: process.env.NEON_BRANCH || null,
    branchId: branchId || null,
    services: {
      postgres,
      functions: fnStatus,
      aiGateway,
      realtime,
    },
    timestamp: new Date().toISOString(),
  });
}
