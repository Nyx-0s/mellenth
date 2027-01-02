import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendFounderNotification, sendLeadAutoReply } from "@/lib/mailer";

const contactSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  email: z.string().email().max(254),
  company: z.string().max(140).optional(),
  domain: z.string().max(160).optional(),
  message: z.string().max(2000).optional(),
  plan: z.string().max(80).optional(),
  workflow: z.string().max(120).optional(),
});

// Lightweight in-instance rate limit so automated replies cannot be abused as a relay
const autoReplySentAt = new Map<string, number>();
const globalWindow: number[] = [];
const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_DAY_MS = 24 * ONE_HOUR_MS;

function canSendAutoReply(email: string): boolean {
  const now = Date.now();
  while (globalWindow.length > 0 && now - globalWindow[0] > ONE_HOUR_MS) {
    globalWindow.shift();
  }
  if (globalWindow.length >= 25) return false;
  const last = autoReplySentAt.get(email) ?? 0;
  if (now - last < ONE_DAY_MS) return false;
  autoReplySentAt.set(email, now);
  globalWindow.push(now);
  return true;
}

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
    const normalizedEmail = d.email.trim().toLowerCase();
    const messageParts = [d.message, d.workflow ? `Workflow: ${d.workflow}` : null, d.plan ? `Plan: ${d.plan}` : null]
      .filter(Boolean)
      .join(" | ");

    // Persist in PostgreSQL when DATABASE_URL is configured
    if (process.env.DATABASE_URL) {
      try {
        await db.inquiry.create({
          data: {
            name: d.name?.trim() || "Website Visitor",
            email: normalizedEmail,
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
      subject: `[Mellenth Inquiry] ${d.company || d.name || normalizedEmail}`,
      replyTo: normalizedEmail,
      text: [
        `New inquiry from mellenth.tech`,
        `Name: ${d.name || "—"}`,
        `Email: ${normalizedEmail}`,
        `Company: ${d.company || "—"}`,
        `Domain: ${d.domain || "—"}`,
        `Details: ${messageParts || "—"}`,
      ].join("\n"),
    });

    // Automated 24/7 response with live demos, deck PDF, pricing, and /pay link
    let autoReplied = false;
    if (canSendAutoReply(normalizedEmail)) {
      const replyResult = await sendLeadAutoReply({
        to: normalizedEmail,
        name: d.name,
        plan: d.plan || d.workflow,
      });
      autoReplied = replyResult.sent;
    }

    return NextResponse.json(
      {
        ok: true,
        autoReplied,
        message: "Thank you. Check your inbox for our live demo links, company profile PDF, and next steps.",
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
