export type PaymentMethod = "upi" | "bank_transfer" | "paypal";

export interface CheckoutPackage {
  id: string;
  name: string;
  division: string;
  billingCycle: "one_time" | "monthly" | "custom";
  priceInr: number;
  priceUsd: number;
  priceLabel: string;
  summary: string;
  highlights: string[];
  recommended?: boolean;
}

export const CHECKOUT_PACKAGES: CheckoutPackage[] = [
  {
    id: "snapshot",
    name: "72-Hour External Exposure Snapshot",
    division: "Zero-Trust Sentinel",
    billingCycle: "one_time",
    priceInr: 9999,
    priceUsd: 120,
    priceLabel: "₹9,999 ($120)",
    summary: "Fast baseline assessment across up to 3 verified domains with executive PDF briefing.",
    highlights: [
      "Up to 3 verified domains & CT-log subdomains",
      "DNS, SPF/DMARC, TLS & header intelligence",
      "Severity-ranked findings & raw evidence",
      "Board-ready A4 PDF security report",
    ],
  },
  {
    id: "remediation",
    name: "Remediation Engagement",
    division: "Zero-Trust Sentinel",
    billingCycle: "custom",
    priceInr: 29999,
    priceUsd: 360,
    priceLabel: "₹29,999+ ($360+)",
    summary: "Starting retainer for hands-on hardening from findings through verified re-test (scoped up to ₹75,000+).",
    highlights: [
      "SPF/DMARC/CAA, TLS & header hardening",
      "Exposed service lockdown guidance",
      "Direct engineering review & re-scan",
      "Post-remediation attestation PDF",
    ],
  },
  {
    id: "continuous_starter",
    name: "Continuous Monitoring",
    division: "Zero-Trust Sentinel",
    billingCycle: "monthly",
    priceInr: 15000,
    priceUsd: 180,
    priceLabel: "₹15,000/mo ($180/mo)",
    summary: "Ongoing external posture monitoring for growing SaaS and fintech teams.",
    highlights: [
      "Up to 10 verified domains monitored",
      "Historical scan deltas & asset tracking",
      "Monthly executive PDF briefings",
      "Audit logs & team workspace",
    ],
    recommended: true,
  },
  {
    id: "continuous_pro",
    name: "Continuous Monitoring Pro",
    division: "Zero-Trust Sentinel",
    billingCycle: "monthly",
    priceInr: 40000,
    priceUsd: 480,
    priceLabel: "₹40,000/mo ($480/mo)",
    summary: "Expanded domain capacity with dedicated Python scanner worker support.",
    highlights: [
      "Up to 35 verified domains",
      "Dedicated Python scanner worker capacity",
      "Quarterly architecture & remediation review",
      "Priority SLA & custom reporting",
    ],
  },
  {
    id: "founding_pilot",
    name: "Founding Pilot (1 AI Workflow)",
    division: "Mellenth Platform",
    billingCycle: "monthly",
    priceInr: 41000,
    priceUsd: 490,
    priceLabel: "$490/mo (₹41,000/mo)",
    summary: "One governed workflow across Prometheus, Sentinel, AQW, ADSC, or ConsentArkhe.",
    highlights: [
      "Single workflow setup with human approval gates",
      "Direct-HTTP verification via AQW or ADSC",
      "Cryptographic ConsentArkhe audit receipts",
      "Direct founder onboarding & support",
    ],
  },
  {
    id: "growth_workforce",
    name: "Growth Workforce (5 AI Employees)",
    division: "Mellenth Platform",
    billingCycle: "monthly",
    priceInr: 159000,
    priceUsd: 1900,
    priceLabel: "$1,900/mo (₹1,59,000/mo)",
    summary: "Full governed operating platform across all five Mellenth products.",
    highlights: [
      "Up to 5 governed AI employees",
      "Prometheus + Sentinel + ConsentArkhe + AQW + ADSC",
      "Priority support & custom integrations",
      "Monthly executive governance reporting",
    ],
  },
];

export interface PublicPaymentRailConfig {
  upi: {
    configured: boolean;
    id: string | null;
    altId: string | null;
    name: string;
  };
  bank: {
    configured: boolean;
    accountName: string | null;
    bankName: string | null;
    accountNumber: string | null;
    ifsc: string | null;
    swift: string | null;
  };
  paypal: {
    configured: boolean;
    username: string | null;
    baseUrl: string | null;
  };
  supportEmail: string;
}

export function getPaymentConfig(): PublicPaymentRailConfig {
  const upiId = process.env.PAYMENT_UPI_ID?.trim() || null;
  const upiAltId = process.env.PAYMENT_UPI_ALT_ID?.trim() || null;
  const upiName = process.env.PAYMENT_UPI_NAME?.trim() || "Mellenth";
  const accountName = process.env.PAYMENT_BANK_ACCOUNT_NAME?.trim() || null;
  const bankName = process.env.PAYMENT_BANK_NAME?.trim() || null;
  const accountNumber = process.env.PAYMENT_BANK_ACCOUNT_NUMBER?.trim() || null;
  const ifsc = process.env.PAYMENT_BANK_IFSC?.trim() || null;
  const swift = process.env.PAYMENT_BANK_SWIFT?.trim() || null;
  const paypalRaw = process.env.PAYMENT_PAYPAL_USERNAME?.trim().replace(/^@/, "") || null;
  const supportEmail = process.env.CONTACT_TO?.trim() || "info@mellenth.tech";

  return {
    upi: {
      configured: Boolean(upiId || upiAltId),
      id: upiId,
      altId: upiAltId,
      name: upiName,
    },
    bank: {
      configured: Boolean(accountName && bankName && accountNumber && ifsc),
      accountName,
      bankName,
      accountNumber,
      ifsc,
      swift,
    },
    paypal: {
      configured: Boolean(paypalRaw),
      username: paypalRaw,
      baseUrl: paypalRaw ? `https://www.paypal.me/${encodeURIComponent(paypalRaw)}` : null,
    },
    supportEmail,
  };
}

export function buildUpiUri(params: {
  upiId: string;
  payeeName: string;
  amountInr: number;
  note: string;
}): string {
  const q = new URLSearchParams({
    pa: params.upiId,
    pn: params.payeeName,
    am: String(Math.max(1, Math.round(params.amountInr))),
    cu: "INR",
    tn: params.note.slice(0, 50),
  });
  return `upi://pay?${q.toString()}`;
}

export function buildPaypalUrl(username: string, amountUsd: number): string {
  const clean = username.trim().replace(/^@/, "");
  return `https://www.paypal.me/${encodeURIComponent(clean)}/${Math.max(1, Math.round(amountUsd))}USD`;
}

export function findPackage(id: string): CheckoutPackage | undefined {
  return CHECKOUT_PACKAGES.find((p) => p.id === id);
}
