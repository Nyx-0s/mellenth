import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { SENTINEL_PLANS, type PlanId } from "@/lib/plans";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { sendFounderNotification } from "@/lib/mailer";

const requestSchema = z.object({
  plan: z.enum(["snapshot", "remediation", "continuous_starter", "continuous_pro"]),
  notes: z.string().max(1000).optional(),
});

export async function GET() {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [subscription, domainsUsed, scansUsed, requests] = await Promise.all([
    db.subscription.findUnique({ where: { organizationId: session.user.organizationId } }),
    db.domain.count({ where: { organizationId: session.user.organizationId } }),
    db.scan.count({
      where: {
        organizationId: session.user.organizationId,
        createdAt: { gte: startOfMonth },
      },
    }),
    db.billingRequest.findMany({
      where: { organizationId: session.user.organizationId },
      orderBy: { createdAt: "desc" },
      include: { requestedBy: { select: { name: true, email: true } } },
    }),
  ]);

  return NextResponse.json({
    subscription,
    usage: {
      domainsUsed,
      domainLimit: subscription?.domainLimit ?? 2,
      scansUsed,
      scansPerMonth: subscription?.scansPerMonth ?? 10,
    },
    requests,
  });
}

export async function POST(req: Request) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select a valid plan." }, { status: 400 });
  }

  const plan = SENTINEL_PLANS[parsed.data.plan as PlanId];
  const billingReq = await db.billingRequest.create({
    data: {
      organizationId: session.user.organizationId,
      requestedById: session.user.id,
      plan: plan.id,
      amountInr: plan.priceInr,
      notes: parsed.data.notes?.trim() || null,
      status: "pending",
      paymentProvider: "manual_invoice",
    },
  });

  await writeAuditLog({
    organizationId: session.user.organizationId,
    userId: session.user.id,
    action: "billing.plan_requested",
    resourceType: "billing_request",
    resourceId: billingReq.id,
    metadata: { plan: plan.id, amountInr: plan.priceInr },
    ipAddress: extractClientIp(req.headers),
  });

  await sendFounderNotification({
    subject: `[Sentinel Upgrade] ${session.user.organizationName} -> ${plan.name}`,
    replyTo: session.user.email ?? undefined,
    text: `Org: ${session.user.organizationName}\nUser: ${session.user.email}\nPlan: ${plan.name} (${plan.priceLabel})\nNotes: ${parsed.data.notes || "—"}`,
  });

  return NextResponse.json(
    {
      request: billingReq,
      message: `Upgrade request recorded for ${plan.name} (${plan.priceLabel}). Complete payment via UPI, Bank Transfer, or PayPal at /pay.`,
    },
    { status: 201 }
  );
}
