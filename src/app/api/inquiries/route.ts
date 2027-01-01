import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const inquirySchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(254),
  company: z.string().min(2).max(120),
  domain: z.string().max(160).optional(),
  packageInterest: z
    .enum(["snapshot_9999", "remediation", "continuous_15k", "continuous_40k", "other"])
    .default("snapshot_9999"),
  message: z.string().max(1500).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = inquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please complete required fields." },
        { status: 400 }
      );
    }

    const inquiry = await db.inquiry.create({
      data: {
        name: parsed.data.name.trim(),
        email: parsed.data.email.trim().toLowerCase(),
        company: parsed.data.company.trim(),
        domain: parsed.data.domain?.trim() || null,
        packageInterest: parsed.data.packageInterest,
        message: parsed.data.message?.trim() || null,
      },
    });

    return NextResponse.json(
      { ok: true, id: inquiry.id, message: "Request received. Our team will reach out within 1 business day." },
      { status: 201 }
    );
  } catch (err) {
    console.error("[inquiries]", err);
    return NextResponse.json({ error: "Unable to submit request right now." }, { status: 500 });
  }
}
