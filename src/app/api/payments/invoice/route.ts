import { NextResponse } from "next/server";
import { findPackage, type PaymentMethod } from "@/lib/payments";
import { generateProformaInvoicePdf } from "@/lib/invoice-pdf";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const packageId = url.searchParams.get("packageId") || "snapshot";
  const pkg = findPackage(packageId);
  if (!pkg) {
    return NextResponse.json({ error: "Package not found." }, { status: 404 });
  }

  const rawMethod = url.searchParams.get("method") || "upi";
  const paymentMethod: PaymentMethod =
    rawMethod === "bank_transfer" || rawMethod === "paypal" ? rawMethod : "upi";

  const invoiceRef = (url.searchParams.get("ref") || "ML-PROFORMA").slice(0, 32);
  const customerName = (url.searchParams.get("name") || "Customer").slice(0, 100);
  const customerEmail = (url.searchParams.get("email") || "billing@customer.com").slice(0, 160);
  const company = (url.searchParams.get("company") || "Organization").slice(0, 120);
  const domain = url.searchParams.get("domain")?.slice(0, 120) || undefined;
  const paymentReference = url.searchParams.get("txn")?.slice(0, 100) || undefined;

  const pdfBytes = await generateProformaInvoicePdf({
    invoiceRef,
    customerName,
    customerEmail,
    company,
    domain,
    pkg,
    paymentMethod,
    paymentReference,
  });

  const safeRef = invoiceRef.replace(/[^a-z0-9-_]/gi, "_");
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="mellenth-invoice-${safeRef}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
