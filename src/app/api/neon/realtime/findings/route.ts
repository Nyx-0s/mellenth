import { NextResponse } from "next/server";
import { requireOrgSession } from "@/lib/auth";
import { getRealtimeConfig, sealOrgFindingsQuery } from "@/lib/neon-realtime";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const cfg = getRealtimeConfig();
  if (!cfg.configured) {
    return NextResponse.json({ error: "Neon Realtime not configured." }, { status: 503 });
  }

  const sealed = await sealOrgFindingsQuery(session.user.organizationId);
  return NextResponse.json({
    url: cfg.url,
    sealed,
  });
}
