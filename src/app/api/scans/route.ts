import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { executeAndPersistScan } from "@/lib/scanner/client";
import { extractClientIp, writeAuditLog } from "@/lib/audit";

const startScanSchema = z.object({
  domainId: z.string().min(1),
  profile: z.enum(["snapshot", "standard", "dns_tls"]).default("standard"),
});

export async function GET(req: Request) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const domainId = url.searchParams.get("domainId");

  const scans = await db.scan.findMany({
    where: {
      organizationId: session.user.organizationId,
      ...(domainId ? { domainId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      domain: { select: { id: true, hostname: true, verificationStatus: true } },
      triggeredBy: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json({ scans });
}

export async function POST(req: Request) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = startScanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid scan request." },
        { status: 400 }
      );
    }

    const domain = await db.domain.findFirst({
      where: {
        id: parsed.data.domainId,
        organizationId: session.user.organizationId,
      },
    });
    if (!domain) {
      return NextResponse.json({ error: "Domain not found." }, { status: 404 });
    }

    // HARD SECURITY BOUNDARY: refuse scans on unverified or unauthorized domains
    if (domain.verificationStatus !== "verified" || !domain.authorizedAt) {
      await writeAuditLog({
        organizationId: session.user.organizationId,
        userId: session.user.id,
        action: "scan.blocked_unverified_domain",
        resourceType: "domain",
        resourceId: domain.id,
        metadata: { hostname: domain.hostname, verificationStatus: domain.verificationStatus },
        ipAddress: extractClientIp(req.headers),
      });
      return NextResponse.json(
        {
          error:
            "Scan blocked by security policy: verify domain ownership and confirm written authorization before scanning.",
        },
        { status: 403 }
      );
    }

    // Enforce monthly scan quota
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [sub, usedThisMonth] = await Promise.all([
      db.subscription.findUnique({ where: { organizationId: session.user.organizationId } }),
      db.scan.count({
        where: {
          organizationId: session.user.organizationId,
          createdAt: { gte: startOfMonth },
        },
      }),
    ]);

    const limit = sub?.scansPerMonth ?? 10;
    if (usedThisMonth >= limit) {
      return NextResponse.json(
        {
          error: `Monthly scan quota reached (${usedThisMonth}/${limit}). Upgrade your plan to run additional scans.`,
        },
        { status: 403 }
      );
    }

    const scan = await db.scan.create({
      data: {
        organizationId: session.user.organizationId,
        domainId: domain.id,
        triggeredById: session.user.id,
        status: "queued",
        scanProfile: parsed.data.profile,
      },
    });

    await writeAuditLog({
      organizationId: session.user.organizationId,
      userId: session.user.id,
      action: "scan.started",
      resourceType: "scan",
      resourceId: scan.id,
      metadata: { hostname: domain.hostname, profile: parsed.data.profile },
      ipAddress: extractClientIp(req.headers),
    });

    // Execute scan synchronously so serverless runtimes (Vercel) complete before returning
    await executeAndPersistScan({
      scanId: scan.id,
      organizationId: session.user.organizationId,
      domainId: domain.id,
      hostname: domain.hostname,
      verificationToken: domain.verificationToken,
      verificationMethod: domain.verificationMethod as "dns_txt" | "http_well_known",
      authorizedAt: domain.authorizedAt,
      profile: parsed.data.profile,
    });

    const completed = await db.scan.findUnique({
      where: { id: scan.id },
      include: {
        domain: { select: { id: true, hostname: true } },
      },
    });

    return NextResponse.json({ scan: completed }, { status: 201 });
  } catch (err) {
    console.error("[scans POST]", err);
    return NextResponse.json({ error: "Failed to run scan." }, { status: 500 });
  }
}
