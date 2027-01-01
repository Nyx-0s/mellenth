import { NextResponse } from "next/server";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const domainId = url.searchParams.get("domainId");
  const assetType = url.searchParams.get("assetType");

  const assets = await db.asset.findMany({
    where: {
      organizationId: session.user.organizationId,
      ...(domainId ? { domainId } : {}),
      ...(assetType && assetType !== "all" ? { assetType } : {}),
      ...(q
        ? {
            OR: [
              { hostname: { contains: q, mode: "insensitive" } },
              { pageTitle: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ assetType: "asc" }, { hostname: "asc" }],
    include: {
      domain: { select: { hostname: true } },
      _count: { select: { findings: true } },
    },
  });

  return NextResponse.json({ assets });
}
