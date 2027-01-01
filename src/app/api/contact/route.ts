import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendFounderNotification } from "@/lib/mailer";

const contactSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  email: z.string().email().max(254),
  company: z.string().max(140).optional(),
  domain: z.string().max(160).optional(),
  message: z.string().max(2000).optional(),
  plan: z.string().max(80).optional(),
  workflow: z.string().max(120).optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = contactSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const messageParts = [d.message, d.workflow ? `Workflow: ${d.workflow}` : null, d.plan ? `Plan: ${d.plan}` : null]
      .filter(Boolean)
      .join(" | ");

    // Persist in PostgreSQL when DATABASE_URL is configured
    if (process.env.DATABASE_URL) {
      try {
        await db.inquiry.create({
          data: {
            name: d.name?.trim() || "Website Visitor",
            email: d.email.trim().toLowerCase(),
            company: d.company?.trim() || "Unspecified",
            domain: d.domain?.trim() || null,
            packageInterest: "other",
            message: messageParts || null,
          },
        });
      } catch (err) {
        console.error("[contact] db persist warning:", err);
      }
    }

    await sendFounderNotification({
      subject: `[Mellenth Inquiry] ${d.company || d.name || d.email}`,
      replyTo: d.email,
      text: [
        `New inquiry from mellenth.tech`,
        `Name: ${d.name || "—"}`,
        `Email: ${d.email}`,
        `Company: ${d.company || "—"}`,
        `Domain: ${d.domain || "—"}`,
        `Details: ${messageParts || "—"}`,
      ].join("\n"),
    });

    return NextResponse.json(
      {
        ok: true,
        message: "Thank you. Your inquiry has been received by Mellenth.",
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
