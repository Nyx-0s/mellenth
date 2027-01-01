import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { slugify } from "@/lib/utils";
import { writeAuditLog, extractClientIp } from "@/lib/audit";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(254),
  password: z.string().min(10, "Password must be at least 10 characters.").max(128),
  organizationName: z.string().min(2).max(100),
  industry: z.string().max(80).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const baseSlug = slugify(parsed.data.organizationName) || "org";
    const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

    const created = await db.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: parsed.data.organizationName.trim(),
          slug: uniqueSlug,
          industry: parsed.data.industry?.trim() || null,
        },
      });
      const user = await tx.user.create({
        data: {
          name: parsed.data.name.trim(),
          email,
          passwordHash: hashPassword(parsed.data.password),
          role: "owner",
          organizationId: org.id,
        },
      });
      await tx.subscription.create({
        data: {
          organizationId: org.id,
          plan: "trial",
          status: "active",
          domainLimit: 2,
          scansPerMonth: 10,
          priceInr: 0,
          billingCycle: "free",
        },
      });
      return { org, user };
    });

    await writeAuditLog({
      organizationId: created.org.id,
      userId: created.user.id,
      action: "organization.registered",
      resourceType: "organization",
      resourceId: created.org.id,
      metadata: { email },
      ipAddress: extractClientIp(req.headers),
    });

    return NextResponse.json(
      {
        ok: true,
        organizationId: created.org.id,
        email: created.user.email,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[register]", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
