import Link from "next/link";
import { ArrowRight, CheckCircle2, FileDown, ShieldCheck, Terminal } from "lucide-react";
import { ProductNav } from "@/components/products/product-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Zero-Trust Sentinel — Product Overview",
};

export default function SentinelProductPage() {
  const workflow = [
    {
      step: "01",
      title: "Register Organization",
      detail:
        "Create an isolated tenant workspace backed by PostgreSQL and Auth.js session security.",
    },
    {
      step: "02",
      title: "Verify Domain Ownership",
      detail:
        "Confirm written authorization and verify via DNS TXT (_mellenth-verify) or HTTPS /.well-known file.",
    },
    {
      step: "03",
      title: "Run Authorized Scan",
      detail:
        "Collect DNS records, SPF/DMARC/CAA, TLS certificates, HTTP headers, CT-log subdomains, and allowlisted service exposure.",
    },
    {
      step: "04",
      title: "Triage & Export PDF",
      detail:
        "Inspect fingerprinted findings with raw evidence, track remediation status, compare scan history, and export executive PDF reports.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#060305] text-[#f6f3f2]">
      <ProductNav />

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-3xl">
          <Badge variant="verified">Live SaaS MVP</Badge>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-50 sm:text-5xl">
            Zero-Trust Sentinel
          </h1>
          <p className="mt-4 text-lg leading-7 text-slate-400">
            Continuous external attack surface monitoring with built-in authorization enforcement, deterministic evidence collection, and executive-ready reporting.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link href="/register">
                Open SaaS Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/login">Sign in to Existing Org</Link>
            </Button>
          </div>
        </div>

        <section className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {workflow.map((w) => (
            <div key={w.step} className="rounded-lg border border-border bg-card p-6">
              <div className="font-mono text-xs font-semibold text-sky-400">{w.step}</div>
              <h2 className="mt-3 text-base font-semibold text-slate-100">{w.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">{w.detail}</p>
            </div>
          ))}
        </section>

        <section className="mt-14 grid gap-6 lg:grid-cols-3">
          <div className="rounded-lg border border-border bg-card p-6">
            <Terminal className="h-5 w-5 text-sky-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-100">Dual Scanning Architecture</h3>
            <p className="mt-2 text-sm text-slate-400">
              Pairs a dedicated Python FastAPI engine (with allowlisted TCP port probing &amp; DNS/TLS inspection) with a built-in passive Node.js fallback for zero-cost Vercel deployments.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-6">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-100">SSRF &amp; Scope Guardrails</h3>
            <p className="mt-2 text-sm text-slate-400">
              Rejects unverified domains, IPs, internal hostnames, and RFC1918/metadata destinations before making any outbound network connection.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-6">
            <FileDown className="h-5 w-5 text-sky-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-100">Downloadable PDF Briefings</h3>
            <p className="mt-2 text-sm text-slate-400">
              Generates clean A4 security reports with posture score, severity distribution bars, scope attestation timestamps, and concrete remediation steps.
            </p>
          </div>
        </section>

        <section className="mt-14 rounded-lg border border-border bg-[#090e18] p-8">
          <h3 className="text-lg font-semibold text-slate-100">Included MVP Capabilities</h3>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm text-slate-300">
            {[
              "Organization registration & Auth.js auth",
              "DNS TXT & HTTPS ownership verification",
              "Domain & CT-log subdomain inventory",
              "DNS, SPF, DMARC & CAA intelligence",
              "TLS certificate & protocol inspection",
              "HTTP security header posture checks",
              "Exposed service allowlist port probe (Python)",
              "Severity classification & status workflow",
              "Historical scan deltas & raw evidence JSON",
              "Server-side executive PDF reports",
              "INR subscription tiers & usage quotas",
              "Immutable organization audit log",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
