import { NextResponse } from "next/server";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const severity = url.searchParams.get("severity");
  const status = url.searchParams.get("status");
  const category = url.searchParams.get("category");
  const domainId = url.searchParams.get("domainId");
  const q = url.searchParams.get("q")?.trim();

  const findings = await db.finding.findMany({
    where: {
      organizationId: session.user.organizationId,
      ...(severity && severity !== "all" ? { severity } : {}),
      ...(status && status !== "all" ? { status } : {}),
      ...(category && category !== "all" ? { category } : {}),
      ...(domainId && domainId !== "all" ? { domainId } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { summary: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { lastDetectedAt: "desc" },
    include: {
      domain: { select: { hostname: true } },
      asset: { select: { hostname: true } },
    },
  });

  const order: Record<string, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
    info: 4,
  };
  findings.sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));

  return NextResponse.json({ findings });
}
