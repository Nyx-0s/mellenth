import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { findPackage } from "@/lib/payments";
import { sendFounderNotification } from "@/lib/mailer";

const submitSchema = z.object({
  packageId: z.string().min(1).max(60),
  paymentMethod: z.enum(["upi", "bank_transfer", "paypal"]),
  customerName: z.string().min(2).max(100),
  customerEmail: z.string().email().max(254),
  company: z.string().min(2).max(120),
  domain: z.string().max(160).optional(),
  paymentReference: z.string().max(120).optional(),
  notes: z.string().max(1200).optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = submitSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please complete required fields." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const pkg = findPackage(d.packageId);
    if (!pkg) {
      return NextResponse.json({ error: "Selected package was not found." }, { status: 400 });
    }

    const invoiceRef = `ML-${new Date().getFullYear()}-${randomBytes(2).toString("hex").toUpperCase()}`;
    const status = d.paymentReference?.trim() ? "pending_verification" : "awaiting_payment";

    if (process.env.DATABASE_URL) {
      try {
        await db.inquiry.create({
          data: {
            name: d.customerName.trim(),
            email: d.customerEmail.trim().toLowerCase(),
            company: d.company.trim(),
            domain: d.domain?.trim() || null,
            packageInterest: pkg.id,
            status,
            message: [
              `Invoice: ${invoiceRef}`,
              `Method: ${d.paymentMethod.toUpperCase()}`,
              `Amount: INR ${pkg.priceInr} / USD ${pkg.priceUsd}`,
              d.paymentReference ? `Ref/UTR: ${d.paymentReference.trim()}` : "Ref/UTR: not yet submitted",
              d.notes?.trim() ? `Notes: ${d.notes.trim()}` : null,
            ]
              .filter(Boolean)
              .join(" | "),
          },
        });
      } catch (err) {
        console.error("[payments/submit] db warning:", err);
      }
    }

    const mail = await sendFounderNotification({
      subject: `[Mellenth Payment] ${invoiceRef} — ${pkg.name} (${d.paymentMethod.toUpperCase()})`,
      replyTo: d.customerEmail,
      text: [
        `New Mellenth order / payment proof submitted.`,
        ``,
        `Invoice Ref: ${invoiceRef}`,
        `Status: ${status}`,
        `Package: ${pkg.division} — ${pkg.name} (${pkg.priceLabel})`,
        `Method: ${d.paymentMethod.toUpperCase()}`,
        `Transaction Ref / UTR / PayPal ID: ${d.paymentReference?.trim() || "Awaiting transfer"}`,
        ``,
        `Customer: ${d.customerName} <${d.customerEmail}>`,
        `Company: ${d.company}`,
        `Domain: ${d.domain || "—"}`,
        `Notes: ${d.notes || "—"}`,
      ].join("\n"),
    });

    return NextResponse.json(
      {
        ok: true,
        invoiceRef,
        status,
        emailAlertSent: mail.sent,
        message: d.paymentReference?.trim()
          ? `Payment reference ${d.paymentReference.trim()} logged under ${invoiceRef}. We will verify receipt and activate your workspace promptly.`
          : `Proforma order ${invoiceRef} created. Complete your ${d.paymentMethod.replace("_", " ").toUpperCase()} transfer and submit your UTR / transaction ID for verification.`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[payments/submit]", err);
    return NextResponse.json({ error: "Unable to record payment order." }, { status: 500 });
  }
}
