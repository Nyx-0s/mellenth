import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getScannerStatus } from "@/lib/scanner/client";
import { extractClientIp, writeAuditLog } from "@/lib/audit";

const updateOrgSchema = z.object({
  name: z.string().min(2).max(100),
  industry: z.string().max(80).optional(),
  website: z.string().max(160).optional(),
});

export async function GET() {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [organization, members, auditLogs] = await Promise.all([
    db.organization.findUnique({ where: { id: session.user.organizationId } }),
    db.user.findMany({
      where: { organizationId: session.user.organizationId },
      select: { id: true, name: true, email: true, role: true, lastLoginAt: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    db.auditLog.findMany({
      where: { organizationId: session.user.organizationId },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);

  return NextResponse.json({
    organization,
    members,
    auditLogs,
    scanner: getScannerStatus(),
  });
}

export async function PATCH(req: Request) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = updateOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid organization details." },
      { status: 400 }
    );
  }

  const org = await db.organization.update({
    where: { id: session.user.organizationId },
    data: {
      name: parsed.data.name.trim(),
      industry: parsed.data.industry?.trim() || null,
      website: parsed.data.website?.trim() || null,
    },
  });

  await writeAuditLog({
    organizationId: session.user.organizationId,
    userId: session.user.id,
    action: "organization.updated",
    resourceType: "organization",
    resourceId: org.id,
    metadata: { name: org.name },
    ipAddress: extractClientIp(req.headers),
  });

  return NextResponse.json({ organization: org });
}
