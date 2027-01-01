import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateVerificationToken } from "@/lib/password";
import { isValidPublicDomain, normalizeDomain } from "@/lib/security";
import { extractClientIp, writeAuditLog } from "@/lib/audit";

const createDomainSchema = z.object({
  hostname: z.string().min(4).max(253),
  displayName: z.string().max(100).optional(),
  verificationMethod: z.enum(["dns_txt", "http_well_known"]).default("dns_txt"),
  authorizationAccepted: z.literal(true, {
    errorMap: () => ({
      message: "You must confirm written ownership or authorization before adding a domain.",
    }),
  }),
});

export async function GET() {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const domains = await db.domain.findMany({
    where: { organizationId: session.user.organizationId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: { assets: true, findings: true, scans: true },
      },
    },
  });

  return NextResponse.json({ domains });
}

export async function POST(req: Request) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = createDomainSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid domain request." },
        { status: 400 }
      );
    }

    let hostname: string;
    try {
      hostname = normalizeDomain(parsed.data.hostname);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid hostname." },
        { status: 400 }
      );
    }

    if (!isValidPublicDomain(hostname)) {
      return NextResponse.json(
        { error: "Only valid public domain names (FQDNs) are permitted. IPs and internal domains are blocked." },
        { status: 400 }
      );
    }

    const [sub, currentCount, existing] = await Promise.all([
      db.subscription.findUnique({ where: { organizationId: session.user.organizationId } }),
      db.domain.count({ where: { organizationId: session.user.organizationId } }),
      db.domain.findUnique({
        where: {
          organizationId_hostname: {
            organizationId: session.user.organizationId,
            hostname,
          },
        },
      }),
    ]);

    if (existing) {
      return NextResponse.json(
        { error: `${hostname} is already registered in your organization.` },
        { status: 409 }
      );
    }

    const limit = sub?.domainLimit ?? 2;
    if (currentCount >= limit) {
      return NextResponse.json(
        {
          error: `Your current plan allows up to ${limit} domains. Upgrade in Billing & Plan to onboard additional domains.`,
        },
        { status: 403 }
      );
    }

    const token = generateVerificationToken();
    const now = new Date();
    const attestation =
      `I confirm that ${session.user.organizationName} owns or holds explicit written authorization ` +
      `to perform non-intrusive external security assessments against ${hostname}.`;

    const domain = await db.domain.create({
      data: {
        organizationId: session.user.organizationId,
        hostname,
        displayName: parsed.data.displayName?.trim() || null,
        verificationStatus: "pending",
        verificationMethod: parsed.data.verificationMethod,
        verificationToken: token,
        authorizedAt: now,
        authorizedById: session.user.id,
        authorizationText: attestation,
      },
    });

    await writeAuditLog({
      organizationId: session.user.organizationId,
      userId: session.user.id,
      action: "domain.added_with_authorization",
      resourceType: "domain",
      resourceId: domain.id,
      metadata: {
        hostname,
        method: parsed.data.verificationMethod,
        authorizedAt: now.toISOString(),
      },
      ipAddress: extractClientIp(req.headers),
    });

    return NextResponse.json({ domain }, { status: 201 });
  } catch (err) {
    console.error("[domains POST]", err);
    return NextResponse.json({ error: "Failed to add domain." }, { status: 500 });
  }
}
