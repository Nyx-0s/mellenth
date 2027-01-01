import { NextResponse } from "next/server";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const scan = await db.scan.findFirst({
    where: { id, organizationId: session.user.organizationId },
    include: {
      domain: { select: { id: true, hostname: true, verificationStatus: true, verifiedAt: true, authorizedAt: true } },
      triggeredBy: { select: { name: true, email: true } },
      findings: { orderBy: { severity: "asc" } },
    },
  });

  if (!scan) return NextResponse.json({ error: "Scan not found." }, { status: 404 });

  const previous = await db.scan.findFirst({
    where: {
      organizationId: session.user.organizationId,
      domainId: scan.domainId,
      status: "completed",
      createdAt: { lt: scan.createdAt },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      riskScore: true,
      assetCount: true,
      criticalCount: true,
      highCount: true,
      mediumCount: true,
      lowCount: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ scan, previous });
}
