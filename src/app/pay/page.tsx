"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Landmark,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { ProductNav } from "@/components/products/product-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import type {
  CheckoutPackage,
  PaymentMethod,
  PublicPaymentRailConfig,
} from "@/lib/payments";

interface PaymentConfigResponse {
  config: PublicPaymentRailConfig;
  packages: CheckoutPackage[];
  selected: {
    id: string;
    upiUri: string | null;
    upiQrDataUrl: string | null;
    altUpiUri: string | null;
    altUpiQrDataUrl: string | null;
    paypalUrl: string | null;
  };
}

export default function PayPage() {
  const [data, setData] = useState<PaymentConfigResponse | null>(null);
  const [packageId, setPackageId] = useState("snapshot");
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [useAltUpi, setUseAltUpi] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [company, setCompany] = useState("");
  const [domain, setDomain] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [result, setResult] = useState<{
    ok: boolean;
    invoiceRef?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    fetch(`/api/payments/config?packageId=${encodeURIComponent(packageId)}`)
      .then((r) => r.json())
      .then((d: PaymentConfigResponse) => setData(d));
  }, [packageId]);

  const selectedPkg =
    data?.packages.find((p) => p.id === packageId) ?? data?.packages[0] ?? null;

  function copyValue(key: string, val: string) {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  }

  function invoiceUrl(ref = result?.invoiceRef || "ML-PROFORMA") {
    const q = new URLSearchParams({
      packageId,
      method,
      ref,
      name: customerName || "Customer",
      email: customerEmail || "billing@company.com",
      company: company || "Organization",
      ...(domain ? { domain } : {}),
      ...(paymentReference ? { txn: paymentReference } : {}),
    });
    return `/api/payments/invoice?${q.toString()}`;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    const res = await fetch("/api/payments/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageId,
        paymentMethod: method,
        customerName,
        customerEmail,
        company,
        domain: domain || undefined,
        paymentReference: paymentReference || undefined,
        notes: notes || undefined,
      }),
    });
    const out = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setResult({ ok: false, message: out.error ?? "Unable to submit order." });
      return;
    }
    setResult({ ok: true, invoiceRef: out.invoiceRef, message: out.message });
  }

  const cfg = data?.config;
  const activeUpiId = useAltUpi && cfg?.upi.altId ? cfg.upi.altId : cfg?.upi.id || cfg?.upi.altId || null;
  const activeUpiQr = useAltUpi && data?.selected.altUpiQrDataUrl ? data.selected.altUpiQrDataUrl : data?.selected.upiQrDataUrl || data?.selected.altUpiQrDataUrl || null;
  const activeUpiUri = useAltUpi && data?.selected.altUpiUri ? data.selected.altUpiUri : data?.selected.upiUri || data?.selected.altUpiUri || null;

  return (
    <div className="min-h-screen bg-[#060305] text-[#f6f3f2]">
      <ProductNav />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="max-w-3xl">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#ff6b4a]">
            Mellenth Checkout · Manual Verification Billing
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Pay via UPI, Bank Transfer, or PayPal
          </h1>
          <p className="mt-1.5 text-sm text-[#9e9296]">
            Select your package, transfer using your preferred rail, download your Proforma Invoice PDF, and submit your UTR or PayPal transaction ID so we can verify receipt and activate your workspace.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          {/* Left: Packages + Payment Rail */}
          <div className="space-y-5 lg:col-span-3">
            {/* Step 1: Package */}
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
              <h2 className="text-sm font-semibold text-white">1. Select Package</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {data?.packages.map((p) => {
                  const active = p.id === packageId;
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setPackageId(p.id)}
                      className={`rounded-lg border p-3.5 text-left transition ${
                        active
                          ? "border-[#e11d2e] bg-[#1a0b10]"
                          : "border-[#28171d] bg-[#080406] hover:border-[#492833]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#9e9296]">
                          {p.division}
                        </span>
                        {p.recommended && <Badge variant="critical">Popular</Badge>}
                      </div>
                      <div className="mt-1 text-sm font-semibold text-white">{p.name}</div>
                      <div className="mt-1 font-mono text-xs text-[#ff8678]">{p.priceLabel}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Payment Method */}
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5 space-y-4">
              <h2 className="text-sm font-semibold text-white">2. Choose Payment Method</h2>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "upi" as const, label: "UPI (India)", icon: QrCode },
                  { id: "bank_transfer" as const, label: "Bank Transfer", icon: Landmark },
                  { id: "paypal" as const, label: "PayPal.me", icon: CreditCard },
                ].map((tab) => (
                  <button
                    type="button"
                    key={tab.id}
                    onClick={() => setMethod(tab.id)}
                    className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2.5 text-xs font-medium transition ${
                      method === tab.id
                        ? "border-[#e11d2e] bg-[#e11d2e]/15 text-white"
                        : "border-[#28171d] bg-[#080406] text-[#9e9296] hover:text-white"
                    }`}
                  >
                    <tab.icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                ))}
              </div>

              {/* UPI Panel */}
              {method === "upi" && (
                <div className="rounded-md border border-[#28171d] bg-[#080406] p-4 space-y-4">
                  {cfg?.upi.configured && activeUpiId ? (
                    <>
                      {cfg.upi.id && cfg.upi.altId && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setUseAltUpi(false)}
                            className={`rounded border px-2.5 py-1 text-[11px] font-mono transition ${
                              !useAltUpi
                                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                                : "border-[#28171d] text-[#9e9296] hover:text-white"
                            }`}
                          >
                            Primary: {cfg.upi.id}
                          </button>
                          <button
                            type="button"
                            onClick={() => setUseAltUpi(true)}
                            className={`rounded border px-2.5 py-1 text-[11px] font-mono transition ${
                              useAltUpi
                                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                                : "border-[#28171d] text-[#9e9296] hover:text-white"
                            }`}
                          >
                            Alternate (SBI): {cfg.upi.altId}
                          </button>
                        </div>
                      )}
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        {activeUpiQr && (
                          <img
                            src={activeUpiQr}
                            alt={`UPI QR code for ${activeUpiId}`}
                            className="h-40 w-40 rounded-md border border-white/15 bg-white p-1.5"
                          />
                        )}
                        <div className="space-y-2 text-xs">
                          <div className="text-[#9e9296]">Scan with GPay, PhonePe, Paytm, or BHIM:</div>
                          <div className="flex items-center gap-2">
                            <code className="rounded border border-[#28171d] bg-[#0e070a] px-2.5 py-1.5 font-mono text-emerald-300">
                              {activeUpiId}
                            </code>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 border-[#3a2029]"
                              onClick={() => copyValue("upi", activeUpiId)}
                            >
                              {copiedKey === "upi" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                            </Button>
                          </div>
                          <div className="font-mono text-white">
                            Amount: ₹{selectedPkg?.priceInr.toLocaleString("en-IN")} ({cfg.upi.name})
                          </div>
                          {useAltUpi && (
                            <div className="text-[11px] text-[#9e9296]">
                              Receiving bank: State Bank of India (••0787) ·{" "}
                              <a
                                href="/upi-qr-sbi.jpeg"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sky-400 hover:underline"
                              >
                                View original SBI QR
                              </a>
                            </div>
                          )}
                          {activeUpiUri && (
                            <a
                              href={activeUpiUri}
                              className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500"
                            >
                              Open UPI App <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs leading-6 text-[#d5c8cc]">
                      Direct UPI ID is ready to activate — set{" "}
                      <code className="font-mono text-[#ff8678]">PAYMENT_UPI_ID</code> (and optional{" "}
                      <code className="font-mono text-[#ff8678]">PAYMENT_UPI_NAME</code>) in Vercel env settings to display your live UPI QR code and one-tap deep link here. You can still submit your order on the right to receive the UPI ID via email ({cfg?.supportEmail ?? "info@mellenth.tech"}).
                    </p>
                  )}
                </div>
              )}

              {/* Bank Transfer Panel */}
              {method === "bank_transfer" && (
                <div className="rounded-md border border-[#28171d] bg-[#080406] p-4 space-y-2 text-xs">
                  {cfg?.bank.configured ? (
                    <>
                      {[
                        ["Account Name", cfg.bank.accountName],
                        ["Bank", cfg.bank.bankName],
                        ["Account Number", cfg.bank.accountNumber],
                        ["IFSC Code", cfg.bank.ifsc],
                        ...(cfg.bank.swift ? [["SWIFT / BIC", cfg.bank.swift]] : []),
                      ].map(([label, val]) => (
                        <div key={String(label)} className="flex items-center justify-between gap-2 border-b border-[#201217] pb-2 last:border-0 last:pb-0">
                          <span className="text-[#9e9296]">{label}</span>
                          <div className="flex items-center gap-2">
                            <code className="font-mono text-white">{val}</code>
                            <button
                              type="button"
                              onClick={() => copyValue(String(label), String(val))}
                              className="text-[#9e9296] hover:text-white"
                              aria-label={`Copy ${label}`}
                            >
                              {copiedKey === label ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </div>
                      ))}
                    </>
                  ) : (
                    <p className="leading-6 text-[#d5c8cc]">
                      NEFT / IMPS / RTGS / SWIFT details appear here once{" "}
                      <code className="font-mono text-[#ff8678]">PAYMENT_BANK_ACCOUNT_NAME</code>,{" "}
                      <code className="font-mono text-[#ff8678]">PAYMENT_BANK_NAME</code>,{" "}
                      <code className="font-mono text-[#ff8678]">PAYMENT_BANK_ACCOUNT_NUMBER</code>, and{" "}
                      <code className="font-mono text-[#ff8678]">PAYMENT_BANK_IFSC</code> are set in Vercel. Orders submitted on the right email you the invoice and bank details immediately.
                    </p>
                  )}
                </div>
              )}

              {/* PayPal Panel */}
              {method === "paypal" && (
                <div className="rounded-md border border-[#28171d] bg-[#080406] p-4 space-y-3 text-xs">
                  {cfg?.paypal.configured && data?.selected.paypalUrl ? (
                    <>
                      <div className="text-[#d5c8cc]">
                        Send international payments securely to{" "}
                        <code className="font-mono text-sky-300">@{cfg.paypal.username}</code>:
                      </div>
                      <a
                        href={data.selected.paypalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-md bg-sky-600 px-4 py-2 font-medium text-white hover:bg-sky-500"
                      >
                        Pay ${selectedPkg?.priceUsd} USD via PayPal.me
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <p className="text-[11px] text-[#9e9296]">
                        After sending, paste your PayPal Transaction ID in the form to expedite verification.
                      </p>
                    </>
                  ) : (
                    <p className="leading-6 text-[#d5c8cc]">
                      PayPal.me checkout activates as soon as{" "}
                      <code className="font-mono text-[#ff8678]">PAYMENT_PAYPAL_USERNAME</code> is set in Vercel. Until then, submit your order on the right and we will reply with your direct PayPal.me link for ${selectedPkg?.priceUsd ?? 120} USD.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Proof Submission & Invoice PDF */}
          <form
            onSubmit={onSubmit}
            className="space-y-4 rounded-lg border border-[#28171d] bg-[#0e070a] p-5 lg:col-span-2"
          >
            <h2 className="text-sm font-semibold text-white">3. Order &amp; Payment Proof</h2>
            {result && (
              <div
                className={`rounded-md border p-3.5 text-xs ${
                  result.ok
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                    : "border-red-500/35 bg-red-500/10 text-red-200"
                }`}
              >
                <div className="font-semibold">
                  {result.ok ? `Order Logged: ${result.invoiceRef}` : "Error"}
                </div>
                <p className="mt-1">{result.message}</p>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs text-[#9e9296]">Full name</label>
              <Input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Your name" className="border-[#28171d] bg-[#080406]" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9e9296]">Work email</label>
              <Input required type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="you@company.com" className="border-[#28171d] bg-[#080406]" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[#9e9296]">Company</label>
                <Input required value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Pvt. Ltd." className="border-[#28171d] bg-[#080406]" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9e9296]">Target domain</label>
                <Input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="company.com" className="border-[#28171d] bg-[#080406]" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9e9296]">
                UTR / Bank Ref / PayPal Txn ID (optional if requesting invoice first)
              </label>
              <Input
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. 401234567890 or PayPal ID"
                className="border-[#28171d] bg-[#080406] font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9e9296]">Notes (optional)</label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="GST number, scope notes, or preferred start date." className="border-[#28171d] bg-[#080406]" />
            </div>

            <div className="flex flex-col gap-2">
              <Button type="submit" disabled={submitting} className="w-full bg-[#e11d2e] text-white hover:bg-[#ff3040]">
                {submitting ? "Submitting..." : paymentReference.trim() ? "Submit Payment Proof" : "Create Proforma Order"}
              </Button>
              <Button type="button" variant="outline" className="w-full border-[#3a2029]" asChild>
                <a href={invoiceUrl()} target="_blank" rel="noopener noreferrer">
                  <Download className="h-3.5 w-3.5" />
                  Download Proforma Invoice PDF
                </a>
              </Button>
            </div>

            <div className="flex items-start gap-2 rounded border border-[#201217] bg-[#080406] p-3 text-[11px] text-[#9e9296]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                No card data is ever collected on this page. Payments are verified manually against the submitted UTR / bank remark / PayPal transaction ID.
              </span>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
