import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { extractClientIp, writeAuditLog } from "@/lib/audit";

const patchFindingSchema = z.object({
  status: z.enum(["open", "acknowledged", "in_remediation", "resolved", "accepted_risk"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = await req.json();
  const parsed = patchFindingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid finding status." }, { status: 400 });
  }

  const existing = await db.finding.findFirst({
    where: { id, organizationId: session.user.organizationId },
  });
  if (!existing) return NextResponse.json({ error: "Finding not found." }, { status: 404 });

  const updated = await db.finding.update({
    where: { id: existing.id },
    data: {
      status: parsed.data.status,
      resolvedAt: parsed.data.status === "resolved" ? new Date() : null,
    },
  });

  await writeAuditLog({
    organizationId: session.user.organizationId,
    userId: session.user.id,
    action: "finding.status_updated",
    resourceType: "finding",
    resourceId: existing.id,
    metadata: { title: existing.title, from: existing.status, to: parsed.data.status },
    ipAddress: extractClientIp(req.headers),
  });

  return NextResponse.json({ finding: updated });
}
