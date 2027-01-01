import { NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  CHECKOUT_PACKAGES,
  buildPaypalUrl,
  buildUpiUri,
  findPackage,
  getPaymentConfig,
} from "@/lib/payments";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const packageId = url.searchParams.get("packageId") || "snapshot";
  const ref = url.searchParams.get("ref") || "ML-ORDER";
  const cfg = getPaymentConfig();
  const pkg = findPackage(packageId) ?? CHECKOUT_PACKAGES[0];

  let upiUri: string | null = null;
  let upiQrDataUrl: string | null = null;
  if (cfg.upi.id) {
    upiUri = buildUpiUri({
      upiId: cfg.upi.id,
      payeeName: cfg.upi.name,
      amountInr: pkg.priceInr,
      note: `${ref} ${pkg.id}`,
    });
    upiQrDataUrl = await QRCode.toDataURL(upiUri, {
      margin: 1,
      width: 240,
      color: { dark: "#060305", light: "#ffffff" },
    });
  }

  let altUpiUri: string | null = null;
  let altUpiQrDataUrl: string | null = null;
  if (cfg.upi.altId) {
    altUpiUri = buildUpiUri({
      upiId: cfg.upi.altId,
      payeeName: cfg.upi.name,
      amountInr: pkg.priceInr,
      note: `${ref} ${pkg.id}`,
    });
    altUpiQrDataUrl = await QRCode.toDataURL(altUpiUri, {
      margin: 1,
      width: 240,
      color: { dark: "#060305", light: "#ffffff" },
    });
  }

  const paypalUrl =
    cfg.paypal.configured && cfg.paypal.username
      ? buildPaypalUrl(cfg.paypal.username, pkg.priceUsd)
      : null;

  return NextResponse.json({
    config: cfg,
    packages: CHECKOUT_PACKAGES,
    selected: {
      id: pkg.id,
      upiUri,
      upiQrDataUrl,
      altUpiUri,
      altUpiQrDataUrl,
      paypalUrl,
    },
  });
}
