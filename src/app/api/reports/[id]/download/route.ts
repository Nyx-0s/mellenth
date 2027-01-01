import { NextResponse } from "next/server";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateSecurityReportPdf } from "@/lib/pdf";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const report = await db.report.findFirst({
    where: { id, organizationId: session.user.organizationId },
    include: {
      organization: true,
      domain: true,
      scan: {
        include: {
          findings: true,
        },
      },
    },
  });

  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  const assets = await db.asset.findMany({
    where: { organizationId: session.user.organizationId, domainId: report.domainId },
    orderBy: [{ assetType: "asc" }, { hostname: "asc" }],
    select: { hostname: true, assetType: true, httpStatus: true, isLive: true },
  });

  const pdfBytes = await generateSecurityReportPdf({
    organizationName: report.organization.name,
    domain: report.domain.hostname,
    authorizedAt: report.domain.authorizedAt,
    verifiedAt: report.domain.verifiedAt,
    scanId: report.scanId,
    scanDate: report.scan.completedAt ?? report.scan.createdAt,
    engineUsed: report.scan.engineUsed,
    riskScore: report.riskScore,
    assetCount: assets.length || report.scan.assetCount,
    counts: {
      critical: report.scan.criticalCount,
      high: report.scan.highCount,
      medium: report.scan.mediumCount,
      low: report.scan.lowCount,
      info: report.scan.infoCount,
    },
    findings: report.scan.findings.map((f) => ({
      severity: f.severity,
      category: f.category,
      title: f.title,
      summary: f.summary,
      impact: f.impact,
      remediation: f.remediation,
      cvssScore: f.cvssScore,
      status: f.status,
    })),
    assets,
  });

  const safeName = report.domain.hostname.replace(/[^a-z0-9.-]/gi, "_");
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="mellenth-sentinel-${safeName}-${report.id.slice(0, 8)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
