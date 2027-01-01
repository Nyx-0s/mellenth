import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { ProductNav } from "@/components/products/product-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Investor Data Room & Funding Readiness",
};

const PRODUCTS = [
  {
    name: "Zero-Trust Sentinel",
    hire: "Warden · Chief Exposure Officer",
    division: "Security Engine",
    href: "/sentinel",
    consoleHref: "/app",
    differentiator:
      "Hard dual-layer authorization gate (DNS TXT / HTTPS ownership + SSRF policy + scope-attested PDF reports) paired with Python FastAPI + serverless passive fallback.",
    status: "Working MVP",
  },
  {
    name: "Prometheus",
    hire: "Vesper · Night-Watch Threat Strategist",
    division: "Intelligence Engine",
    href: "/prometheus",
    differentiator:
      "Directed causal graph over live JSON signal streams combining Shannon entropy, burst z-scores, two-hop risk propagation, and simulated gate containment ROI.",
    status: "Working Engine",
  },
  {
    name: "ConsentArkhe",
    hire: "Arbiter · Chief Trust & Authority Officer",
    division: "Governance Engine",
    href: "/consentarkhe",
    differentiator:
      "Constitutional policy gate separating reversible READs from risky mutations with a SHA-256 hash-chained audit ledger and live tamper-detection verification.",
    status: "Working Engine",
  },
  {
    name: "AQW",
    hire: "Axiom · Principal Release Auditor",
    division: "Verification Engine",
    href: "/aqw",
    differentiator:
      "Direct-HTTP contract, JSON schema, security-header, and latency-budget runner verifying live endpoints in milliseconds instead of brittle DOM click loops.",
    status: "Working Engine",
  },
  {
    name: "ADSC",
    hire: "Sable · Principal Migration Controller",
    division: "Operations Engine",
    href: "/adsc",
    differentiator:
      "Quarantine-first ERP migration engine with field normalization, duplicate/schema isolation, Arbiter batch gating, and SHA-256 read-back reconciliation proof.",
    status: "Working Engine",
  },
];

export default function InvestorDataRoomPage() {
  return (
    <div className="min-h-screen bg-[#060305] text-[#f6f3f2]">
      <ProductNav />
      <main className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6">
        {/* Header */}
        <div className="max-w-3xl">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#ff6b4a]">
            Mellenth Systems · Diligence &amp; Architecture Data Room
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Five engines. Five accountable digital hires. One governance spine.
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#9e9296]">
            Customers buy either standalone infrastructure engines or deploy Vesper, Warden, Axiom, Sable, and Arbiter as governed AI employees — each executing real code and sealing SHA-256 receipts under Arbiter.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button className="bg-[#e11d2e] text-white hover:bg-[#ff3040]" asChild>
              <Link href="/employees">
                Watch AI Employees Live <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" className="border-[#e11d2e]/40 text-[#ffd5d8] hover:bg-[#e11d2e]/10" asChild>
              <a href="/investor/Mellenth_Company_Profile_2027.pptx" download="Mellenth_Company_Profile_2027.pptx">
                Download Deck (PPTX)
              </a>
            </Button>
            <Button variant="outline" className="border-[#3a2029]" asChild>
              <a href="/investor/Mellenth_Company_Profile_2027.pdf" target="_blank" rel="noopener noreferrer">
                Company Profile PDF
              </a>
            </Button>
            <Button variant="outline" className="border-[#3a2029]" asChild>
              <a href="/api/investor/brief" target="_blank" rel="noopener noreferrer">
                Diligence Brief PDF
              </a>
            </Button>
            <Button variant="outline" className="border-[#3a2029]" asChild>
              <Link href="/pay">Payment &amp; Invoicing (/pay)</Link>
            </Button>
            <Button variant="outline" className="border-[#3a2029]" asChild>
              <a href="/api/v1/catalog.json" target="_blank" rel="noopener noreferrer">
                JSON Catalog API
              </a>
            </Button>
          </div>
        </div>

        {/* Interconnected Architecture */}
        <section className="rounded-lg border border-[#28171d] bg-[#0e070a] p-6">
          <h2 className="text-base font-semibold text-white">Unified Operating Architecture</h2>
          <p className="mt-1 text-xs text-[#9e9296]">
            Every automated action flows through one governance spine instead of isolated point tools.
          </p>
          <div className="mt-5 grid gap-3 md:grid-cols-5">
            {[
              { step: "1 · Detect", name: "Prometheus", note: "Flags causal anomalies & recommends gate" },
              { step: "2 · Discover", name: "Sentinel", note: "Maps verified external attack surface" },
              { step: "3 · Gate", name: "ConsentArkhe", note: "Pauses risky writes & seals SHA-256 receipt" },
              { step: "4 · Verify", name: "AQW", note: "Confirms HTTP contracts & SLA latency" },
              { step: "5 · Migrate", name: "ADSC", note: "Quarantines bad rows & proves checksum" },
            ].map((b) => (
              <div key={b.name} className="rounded-md border border-[#3a2029] bg-[#080406] p-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#ff6b4a]">{b.step}</div>
                <div className="mt-1 text-sm font-semibold text-white">{b.name}</div>
                <div className="mt-1 text-xs leading-5 text-[#9e9296]">{b.note}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Product Matrix */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-white">Live Product Portfolio</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {PRODUCTS.map((p) => (
              <div key={p.name} className="flex flex-col rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#9e9296]">
                    {p.division}
                  </span>
                  <Badge variant="verified">{p.status}</Badge>
                </div>
                <h3 className="mt-2 text-base font-semibold text-white">{p.name}</h3>
                <div className="mt-0.5 font-mono text-[11px] text-[#ff8678]">
                  Operator: {p.hire}
                </div>
                <p className="mt-2 flex-1 text-xs leading-5 text-[#9e9296]">
                  {p.differentiator}
                </p>
                <div className="mt-4 flex gap-2 border-t border-[#201217] pt-3">
                  <Button size="sm" variant="outline" className="border-[#3a2029] text-xs" asChild>
                    <Link href={p.href}>Open Live App →</Link>
                  </Button>
                  {p.consoleHref && (
                    <Button size="sm" variant="ghost" className="text-xs text-[#ff8678]" asChild>
                      <Link href={p.consoleHref}>SaaS Console</Link>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Commercial Model */}
        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-6">
            <h2 className="text-base font-semibold text-white">Global Platform Tiers (USD)</h2>
            <p className="mt-1 text-xs text-[#9e9296]">Published in /api/v1/catalog.json</p>
            <div className="mt-4 divide-y divide-[#201217] text-sm">
              <div className="flex justify-between py-2.5">
                <span className="text-[#d5c8cc]">Founding Pilot (1 workflow)</span>
                <span className="font-mono text-white">$490 / mo</span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[#d5c8cc]">Growth Workforce (up to 5 AI employees)</span>
                <span className="font-mono text-white">$1,900 / mo</span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[#d5c8cc]">Enterprise Sovereign (private deployment)</span>
                <span className="font-mono text-white">Custom</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-6">
            <h2 className="text-base font-semibold text-white">India Revenue Wedge — Sentinel (INR)</h2>
            <p className="mt-1 text-xs text-[#9e9296]">Fast land-and-expand security entry point</p>
            <div className="mt-4 divide-y divide-[#201217] text-sm">
              <div className="flex justify-between py-2.5">
                <span className="text-[#d5c8cc]">72-Hour External Exposure Snapshot</span>
                <span className="font-mono text-white">₹9,999</span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[#d5c8cc]">Remediation Engagement</span>
                <span className="font-mono text-white">₹29,999–₹75,000+</span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[#d5c8cc]">Continuous Monitoring Retainer</span>
                <span className="font-mono text-white">₹15,000–₹40,000/mo</span>
              </div>
            </div>
          </div>
        </section>

        {/* Honest Funding-Readiness Checklist */}
        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-lg border border-emerald-500/25 bg-[#0e070a] p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Verified Working Today
            </div>
            <ul className="mt-4 space-y-2 text-xs leading-5 text-[#d5c8cc]">
              <li>• All 5 product engines live and interactive with real backend logic &amp; APIs</li>
              <li>• SSRF IP blocklist &amp; strict domain authorization gate enforced across API &amp; Python scanner</li>
              <li>• SHA-256 hash-chained ConsentArkhe audit receipts with live tamper verifier</li>
              <li>• Multi-tenant Neon PostgreSQL (11 tables), Auth.js v5 auth, &amp; server-side A4 PDF reports live in production</li>
              <li>• Live /pay checkout (UPI QR/deep link, SBI Bank Transfer, PayPal.me), Proforma Invoice PDF, &amp; SMTP alerts</li>
            </ul>
          </div>

          <div className="rounded-lg border border-amber-500/25 bg-[#0e070a] p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
              <Clock className="h-4 w-4" />
              Next Milestones for Institutional Diligence
            </div>
            <ul className="mt-4 space-y-2 text-xs leading-5 text-[#d5c8cc]">
              <li>• Deploy dedicated Python FastAPI scanner worker &amp; configure SCANNER_ENGINE_URL (optional TCP probing)</li>
              <li>• Add paying pilot customer metrics (MRR, retention, anonymized case studies)</li>
              <li>• Complete GSTIN registration, independent third-party penetration test, &amp; SOC 2 readiness audit</li>
            </ul>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#28171d] pt-6 text-xs text-[#6e6367]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#e11d2e]" />
            Mellenth Systems — Honest diligence: zero fabricated customer logos or synthetic traction claims.
          </div>
          <Link href="/" className="text-[#9e9296] hover:text-white">
            ← Return to mellenth.tech
          </Link>
        </footer>
      </main>
    </div>
  );
}
