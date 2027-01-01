import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { verifyDomainOwnership } from "@/lib/scanner/client";
import { extractClientIp, writeAuditLog } from "@/lib/audit";

const verifySchema = z.object({
  method: z.enum(["dns_txt", "http_well_known"]).optional(),
});

export async function POST(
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

  const body = await req.json().catch(() => ({}));
  const parsed = verifySchema.safeParse(body);
  const method =
    parsed.success && parsed.data.method
      ? parsed.data.method
      : (domain.verificationMethod as "dns_txt" | "http_well_known");

  const outcome = await verifyDomainOwnership(
    domain.hostname,
    domain.verificationToken,
    method
  );

  const updated = await db.domain.update({
    where: { id: domain.id },
    data: {
      verificationMethod: method,
      verificationStatus: outcome.verified ? "verified" : "failed",
      verificationAttempts: { increment: 1 },
      verifiedAt: outcome.verified ? new Date() : domain.verifiedAt,
      lastVerificationError: outcome.verified ? null : outcome.detail,
    },
  });

  await writeAuditLog({
    organizationId: session.user.organizationId,
    userId: session.user.id,
    action: outcome.verified ? "domain.verified" : "domain.verification_failed",
    resourceType: "domain",
    resourceId: domain.id,
    metadata: { hostname: domain.hostname, method, detail: outcome.detail },
    ipAddress: extractClientIp(req.headers),
  });

  return NextResponse.json({
    verified: outcome.verified,
    detail: outcome.detail,
    observedValues: outcome.observedValues,
    domain: updated,
  });
}
