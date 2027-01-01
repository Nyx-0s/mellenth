import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { extractClientIp, writeAuditLog } from "@/lib/audit";

const createReportSchema = z.object({
  scanId: z.string().min(1),
  title: z.string().min(3).max(160).optional(),
});

export async function GET() {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const reports = await db.report.findMany({
    where: { organizationId: session.user.organizationId },
    orderBy: { createdAt: "desc" },
    include: {
      domain: { select: { hostname: true } },
      scan: { select: { completedAt: true, engineUsed: true, riskScore: true } },
      generatedBy: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json({ reports });
}

export async function POST(req: Request) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select a completed scan." }, { status: 400 });
  }

  const scan = await db.scan.findFirst({
    where: {
      id: parsed.data.scanId,
      organizationId: session.user.organizationId,
      status: "completed",
    },
    include: {
      domain: true,
      _count: { select: { findings: true } },
    },
  });

  if (!scan) {
    return NextResponse.json(
      { error: "Completed scan not found for your organization." },
      { status: 404 }
    );
  }

  const riskScore = scan.riskScore ?? 100;
  const executiveSummary =
    `External attack surface assessment for ${scan.domain.hostname} recorded a posture score of ${riskScore}/100 ` +
    `across ${scan.assetCount} asset(s), with ${scan.criticalCount} critical, ${scan.highCount} high, ` +
    `${scan.mediumCount} medium, and ${scan.lowCount} low-severity findings.`;

  const report = await db.report.create({
    data: {
      organizationId: session.user.organizationId,
      domainId: scan.domainId,
      scanId: scan.id,
      generatedById: session.user.id,
      title:
        parsed.data.title?.trim() ||
        `${scan.domain.hostname} — Security Assessment Report`,
      executiveSummary,
      riskScore,
      findingCount: scan._count.findings,
      format: "pdf",
    },
    include: {
      domain: { select: { hostname: true } },
    },
  });

  await writeAuditLog({
    organizationId: session.user.organizationId,
    userId: session.user.id,
    action: "report.generated",
    resourceType: "report",
    resourceId: report.id,
    metadata: { hostname: scan.domain.hostname, scanId: scan.id, riskScore },
    ipAddress: extractClientIp(req.headers),
  });

  return NextResponse.json({ report }, { status: 201 });
}
