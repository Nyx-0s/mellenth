import { NextResponse } from "next/server";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { extractClientIp, writeAuditLog } from "@/lib/audit";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const domain = await db.domain.findFirst({
    where: { id, organizationId: session.user.organizationId },
    include: {
      assets: { orderBy: { hostname: "asc" } },
      scans: { orderBy: { createdAt: "desc" }, take: 15 },
      findings: { orderBy: { lastDetectedAt: "desc" }, take: 50 },
    },
  });

  if (!domain) return NextResponse.json({ error: "Domain not found." }, { status: 404 });
  return NextResponse.json({ domain });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const domain = await db.domain.findFirst({
    where: { id, organizationId: session.user.organizationId },
  });
  if (!domain) return NextResponse.json({ error: "Domain not found." }, { status: 404 });

  await db.domain.delete({ where: { id: domain.id } });
  await writeAuditLog({
    organizationId: session.user.organizationId,
    userId: session.user.id,
    action: "domain.deleted",
    resourceType: "domain",
    resourceId: domain.id,
    metadata: { hostname: domain.hostname },
    ipAddress: extractClientIp(req.headers),
  });

  return NextResponse.json({ ok: true });
}
