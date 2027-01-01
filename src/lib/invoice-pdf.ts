import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { getPaymentConfig, type CheckoutPackage, type PaymentMethod } from "@/lib/payments";

function clean(s: string): string {
  return s.replace(/[^\x20-\x7E]/g, " ");
}

export async function generateProformaInvoicePdf(params: {
  invoiceRef: string;
  customerName: string;
  customerEmail: string;
  company: string;
  domain?: string;
  pkg: CheckoutPackage;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  notes?: string;
}): Promise<Uint8Array> {
  const cfg = getPaymentConfig();
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const w = 595.28;
  const h = 841.89;
  const m = 48;
  const page = pdf.addPage([w, h]);

  // Top header banner
  page.drawRectangle({ x: 0, y: h - 110, width: w, height: 110, color: rgb(0.04, 0.02, 0.03) });
  page.drawRectangle({ x: 0, y: h - 113, width: w, height: 3, color: rgb(0.88, 0.11, 0.18) });

  page.drawText("MELLENTH SYSTEMS", {
    x: m,
    y: h - 40,
    size: 10,
    font: bold,
    color: rgb(1, 0.42, 0.29),
  });
  page.drawText("Proforma Invoice", {
    x: m,
    y: h - 70,
    size: 22,
    font: bold,
    color: rgb(0.97, 0.96, 0.95),
  });
  page.drawText(
    clean(`Reference: ${params.invoiceRef}   |   Issued: ${new Date().toISOString().slice(0, 10)}`),
    {
      x: m,
      y: h - 92,
      size: 9,
      font,
      color: rgb(0.7, 0.65, 0.67),
    }
  );

  const statusText = params.paymentReference ? "PENDING VERIFICATION" : "AWAITING PAYMENT";
  page.drawText(statusText, {
    x: w - m - 145,
    y: h - 58,
    size: 9.5,
    font: bold,
    color: rgb(0.96, 0.72, 0.22),
  });

  let y = h - 150;

  // Bill To
  page.drawText("BILLED TO", { x: m, y, size: 8, font: bold, color: rgb(0.45, 0.4, 0.42) });
  y -= 16;
  page.drawText(clean(params.company), { x: m, y, size: 11.5, font: bold, color: rgb(0.1, 0.1, 0.12) });
  y -= 15;
  page.drawText(clean(`${params.customerName}  <${params.customerEmail}>`), {
    x: m,
    y,
    size: 9.5,
    font,
    color: rgb(0.28, 0.26, 0.28),
  });
  if (params.domain) {
    y -= 14;
    page.drawText(clean(`Target Domain: ${params.domain}`), {
      x: m,
      y,
      size: 9.5,
      font,
      color: rgb(0.28, 0.26, 0.28),
    });
  }

  y -= 34;

  // Line Item Box
  page.drawRectangle({
    x: m,
    y: y - 72,
    width: w - m * 2,
    height: 72,
    color: rgb(0.98, 0.98, 0.99),
    borderColor: rgb(0.86, 0.84, 0.85),
    borderWidth: 1,
  });
  page.drawText("DESCRIPTION", { x: m + 14, y: y - 18, size: 8, font: bold, color: rgb(0.45, 0.4, 0.42) });
  page.drawText("AMOUNT", { x: w - m - 110, y: y - 18, size: 8, font: bold, color: rgb(0.45, 0.4, 0.42) });

  page.drawText(clean(`${params.pkg.division} — ${params.pkg.name}`), {
    x: m + 14,
    y: y - 39,
    size: 10.5,
    font: bold,
    color: rgb(0.1, 0.1, 0.12),
  });
  page.drawText(clean(`Billing cycle: ${params.pkg.billingCycle.replace("_", " ")}`), {
    x: m + 14,
    y: y - 55,
    size: 8.5,
    font,
    color: rgb(0.4, 0.38, 0.4),
  });
  page.drawText(clean(`INR ${params.pkg.priceInr.toLocaleString("en-IN")}`), {
    x: w - m - 110,
    y: y - 39,
    size: 10.5,
    font: bold,
    color: rgb(0.1, 0.1, 0.12),
  });
  page.drawText(clean(`USD ${params.pkg.priceUsd}`), {
    x: w - m - 110,
    y: y - 55,
    size: 8.5,
    font,
    color: rgb(0.4, 0.38, 0.4),
  });

  y -= 104;

  // Payment Instructions
  page.drawText("PAYMENT INSTRUCTIONS", { x: m, y, size: 9, font: bold, color: rgb(0.82, 0.12, 0.18) });
  y -= 18;
  page.drawText(clean(`Selected Method: ${params.paymentMethod.replace("_", " ").toUpperCase()}`), {
    x: m,
    y,
    size: 10,
    font: bold,
    color: rgb(0.12, 0.12, 0.14),
  });
  y -= 18;

  const lines: string[] = [];
  if (params.paymentMethod === "upi") {
    if (cfg.upi.configured && (cfg.upi.id || cfg.upi.altId)) {
      if (cfg.upi.id) {
        lines.push(`Primary UPI ID: ${cfg.upi.id}  (Payee: ${cfg.upi.name})`);
      }
      if (cfg.upi.altId) {
        lines.push(`Alternate UPI ID (SBI): ${cfg.upi.altId}  (Payee: ${cfg.upi.name})`);
      }
      lines.push(`Amount: INR ${params.pkg.priceInr.toLocaleString("en-IN")}`);
      lines.push(`Payment Note: ${params.invoiceRef}`);
    } else {
      lines.push(`Contact ${cfg.supportEmail} to receive the active UPI ID for INR ${params.pkg.priceInr.toLocaleString("en-IN")}.`);
    }
  } else if (params.paymentMethod === "bank_transfer") {
    if (cfg.bank.configured) {
      lines.push(`Account Name: ${cfg.bank.accountName}`);
      lines.push(`Bank: ${cfg.bank.bankName}`);
      lines.push(`Account Number: ${cfg.bank.accountNumber}`);
      lines.push(`IFSC: ${cfg.bank.ifsc}${cfg.bank.swift ? `   |   SWIFT: ${cfg.bank.swift}` : ""}`);
      lines.push(`Reference Remark: ${params.invoiceRef}`);
    } else {
      lines.push(`Bank transfer details will be shared directly from ${cfg.supportEmail} upon order confirmation.`);
    }
  } else {
    if (cfg.paypal.configured && cfg.paypal.username) {
      lines.push(`PayPal.me: https://www.paypal.me/${cfg.paypal.username}/${params.pkg.priceUsd}USD`);
      lines.push(`Username: @${cfg.paypal.username}`);
      lines.push(`Payment Memo: ${params.invoiceRef}`);
    } else {
      lines.push(`Contact ${cfg.supportEmail} to receive the active PayPal.me payment link for USD ${params.pkg.priceUsd}.`);
    }
  }

  if (params.paymentReference) {
    lines.push(`Submitted Transaction Reference / UTR: ${params.paymentReference}`);
  }
  if (params.notes) {
    lines.push(`Notes: ${params.notes.slice(0, 120)}`);
  }

  for (const line of lines) {
    page.drawText(clean(line), { x: m, y, size: 9.5, font, color: rgb(0.24, 0.24, 0.28) });
    y -= 15;
  }

  y -= 24;
  page.drawText(
    "Note: This is a proforma invoice. Access / activation occurs once payment is verified against the submitted UTR or PayPal transaction ID.",
    { x: m, y, size: 8, font, color: rgb(0.45, 0.45, 0.48) }
  );

  page.drawText(
    clean(`Mellenth Systems  |  https://mellenth.tech  |  ${cfg.supportEmail}`),
    { x: m, y: 28, size: 8, font, color: rgb(0.5, 0.5, 0.52) }
  );

  return pdf.save();
}
