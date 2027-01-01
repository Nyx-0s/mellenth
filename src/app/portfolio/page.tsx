import Link from "next/link";
import {
  ArrowRight,
  Check,
  FileText,
  GlobeLock,
  Layers,
  Lock,
  Radar,
  ShieldCheck,
} from "lucide-react";
import { MellenthLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { InquiryForm } from "@/components/landing/inquiry-form";
import { PORTFOLIO_PRODUCTS, SENTINEL_PLANS } from "@/lib/plans";

export default function HomePage() {
  const commercialPlans = [
    SENTINEL_PLANS.snapshot,
    SENTINEL_PLANS.remediation,
    SENTINEL_PLANS.continuous_starter,
    SENTINEL_PLANS.continuous_pro,
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/">
            <MellenthLogo subtitle="Product Studio · Security" />
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-slate-400 md:flex">
            <Link href="#portfolio" className="transition hover:text-slate-100">
              Portfolio
            </Link>
            <Link href="/sentinel" className="transition hover:text-slate-100">
              Zero-Trust Sentinel
            </Link>
            <Link href="#pricing" className="transition hover:text-slate-100">
              Pricing
            </Link>
            <Link href="#security" className="transition hover:text-slate-100">
              Security Boundary
            </Link>
          </nav>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/register">Launch Console</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/70">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 right-1/4 h-96 w-96 rounded-full bg-sky-500/10 blur-3xl"
        />
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-28">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
              Mellenth · Zero-Trust Sentinel
            </p>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-50 sm:text-5xl lg:text-6xl lg:leading-[1.08]">
              External attack surface monitoring built for authorized teams.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-slate-400 sm:text-lg">
              Mellenth builds focused security software that ships and earns revenue. Our first live SaaS product, Zero-Trust Sentinel, maps verified domains, surfaces DNS, TLS, and exposed-service risks, preserves evidence, and generates executive PDF reports.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button size="lg" asChild>
                <Link href="/register">
                  Create Organization Workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="#pricing">View Commercial Packages</Link>
              </Button>
            </div>
            <div className="mt-10 grid max-w-2xl grid-cols-1 gap-4 border-t border-border/80 pt-7 sm:grid-cols-3">
              <div>
                <div className="text-lg font-semibold text-slate-100">₹9,999</div>
                <div className="text-xs text-slate-400">72-hour exposure snapshot</div>
              </div>
              <div>
                <div className="text-lg font-semibold text-slate-100">DNS / HTTPS Verified</div>
                <div className="text-xs text-slate-400">Mandatory scan authorization gate</div>
              </div>
              <div>
                <div className="text-lg font-semibold text-slate-100">PDF + Evidence</div>
                <div className="text-xs text-slate-400">Executive reporting &amp; audit trail</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              Platform Architecture
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
              A real multi-tenant SaaS, not a static mockup
            </h2>
          </div>
          <Link
            href="/sentinel"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-400 hover:text-sky-300"
          >
            Explore Sentinel architecture
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: GlobeLock,
              title: "Verified Domain Onboarding",
              desc: "Customers prove ownership via DNS TXT or /.well-known/mellenth-verify.txt and sign an explicit authorization attestation before any scan runs.",
            },
            {
              icon: Radar,
              title: "Asset & Subdomain Inventory",
              desc: "Passive Certificate Transparency discovery scoped strictly to verified domains, tracking IPs, HTTP status, headers, and stack hints.",
            },
            {
              icon: ShieldCheck,
              title: "DNS, TLS & Exposed Services",
              desc: "Checks SPF, DMARC, CAA, certificate expiry and protocol hygiene, security headers, and allowlisted external service ports via Python FastAPI.",
            },
            {
              icon: Layers,
              title: "Severity-Ranked Findings",
              desc: "Fingerprinted findings with CVSS references, remediation guidance, raw evidence JSON, and full status workflow tracking.",
            },
            {
              icon: FileText,
              title: "Executive PDF Reports",
              desc: "One-click server-generated PDF briefings featuring posture score, severity distribution chart, scope attestation, and remediation steps.",
            },
            {
              icon: Lock,
              title: "Multi-Tenant Isolation",
              desc: "PostgreSQL schema with organization-scoped Auth.js sessions, role metadata, scan quotas, and immutable security audit logging.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-lg border border-border bg-card p-6 transition hover:border-slate-700"
            >
              <item.icon className="h-5 w-5 text-sky-400" strokeWidth={1.8} />
              <h3 className="mt-4 text-base font-semibold text-slate-100">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Commercial Pricing */}
      <section id="pricing" className="border-y border-border/70 bg-[#090e18]">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-400">
              Commercial Proposition
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
              Start with a 72-Hour Snapshot. Scale into continuous monitoring.
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              Designed for B2B startups, fintechs, and SaaS teams that need verifiable external security posture without heavyweight enterprise contracts.
            </p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-4">
            {commercialPlans.map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col rounded-lg border p-6 ${
                  plan.recommended
                    ? "border-sky-500/40 bg-[#0f1729]"
                    : "border-border bg-card"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-100">
                    {plan.name}
                  </h3>
                  {plan.recommended && (
                    <Badge variant="low">Core SaaS</Badge>
                  )}
                </div>
                <div className="mt-4 text-2xl font-semibold tracking-tight text-slate-50">
                  {plan.priceLabel}
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-400">
                  {plan.tagline}
                </p>
                <ul className="mt-5 flex-1 space-y-2.5 text-xs text-slate-300">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  className="mt-6 w-full"
                  variant={plan.recommended ? "default" : "outline"}
                  size="sm"
                  asChild
                >
                  <Link href="#contact">{plan.ctaLabel}</Link>
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Portfolio */}
      <section id="portfolio" className="mx-auto max-w-6xl px-6 py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
            Mellenth Portfolio
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
            Five product concepts. One disciplined launch at a time.
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            We focus engineering resources on turning Zero-Trust Sentinel into a revenue-generating SaaS before productizing the rest of the Mellenth portfolio.
          </p>
        </div>

        <div className="mt-8 overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-slate-400">
                <th className="px-5 py-3.5 font-medium">Product</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">Direction</th>
                <th className="px-5 py-3.5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {PORTFOLIO_PRODUCTS.map((p) => (
                <tr key={p.name} className="transition hover:bg-slate-900/50">
                  <td className="px-5 py-4 font-medium text-slate-100">
                    {p.name}
                  </td>
                  <td className="px-5 py-4">
                    <Badge variant={p.statusTone === "live" ? "verified" : "default"}>
                      {p.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-4 text-slate-400">
                    {p.direction}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      href={p.href}
                      className="text-xs font-medium text-sky-400 hover:text-sky-300"
                    >
                      {p.statusTone === "live" ? "Open Sentinel →" : "Inquire"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Security Boundary & Inquiry */}
      <section id="security" className="border-t border-border/70 bg-[#090e18]">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
              Authorization-First Security Boundary
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
              Strict guardrails enforced in both API and scanner engine
            </h2>
            <p className="mt-4 text-sm leading-6 text-slate-400">
              Zero-Trust Sentinel never runs uncontrolled internet-wide scans. Both the Next.js API gateway and the Python FastAPI scanning engine independently enforce authorization and SSRF protections.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-300">
              {[
                "Only verified public FQDNs with recorded written authorization can be scanned.",
                "Ownership proven via unique DNS TXT token or HTTPS /.well-known verification file.",
                "Private, loopback, link-local, CGNAT, and cloud-metadata IP ranges are blocked before connection.",
                "Port checks are restricted to a small allowlist of common exposed services — no fuzzing or exploitation.",
                "Responsible disclosure maintained at /.well-known/security.txt and /security-policy.html.",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            id="contact"
            className="rounded-lg border border-border bg-card p-6 sm:p-8"
          >
            <h3 className="text-lg font-semibold text-slate-100">
              Request a 72-Hour Exposure Snapshot
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Tell us which engagement fits your team, or create an evaluation workspace directly.
            </p>
            <div className="mt-6">
              <InquiryForm />
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/80 bg-background">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 py-8 text-xs text-slate-500 sm:flex-row sm:items-center">
          <div>© 2027 Mellenth. Built for accountable, authorized security engineering.</div>
          <div className="flex flex-wrap gap-5">
            <Link href="/security-policy.html" className="hover:text-slate-300">
              Security Policy
            </Link>
            <Link href="/.well-known/security.txt" className="hover:text-slate-300">
              security.txt
            </Link>
            <Link href="/login" className="hover:text-slate-300">
              Console Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
