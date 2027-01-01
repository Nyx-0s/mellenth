import { createRealtime, rawSql } from "@neon/realtime/server";

export interface RealtimeFindingRow {
  id: string;
  title: string;
  severity: string;
  status: string;
  lastDetectedAt: string;
}

export function getRealtimeConfig() {
  const url = process.env.NEON_REALTIME_URL?.trim() || "";
  const secret = process.env.NEON_REALTIME_SECRET?.trim() || "";
  return { url, secret, configured: Boolean(url && secret) };
}

export function getRealtimeServer() {
  const { secret, configured } = getRealtimeConfig();
  if (!configured) {
    throw new Error("NEON_REALTIME_URL or NEON_REALTIME_SECRET is not configured.");
  }
  return createRealtime({ secret, db: "neondb" });
}

export async function sealOrgFindingsQuery(organizationId: string) {
  const rt = getRealtimeServer();
  const query = rawSql<RealtimeFindingRow>(
    `SELECT id, title, severity, status, "lastDetectedAt" FROM "Finding" WHERE "organizationId" = $1 ORDER BY "lastDetectedAt" DESC LIMIT 25`,
    [organizationId]
  );
  return rt.seal({ query });
}
