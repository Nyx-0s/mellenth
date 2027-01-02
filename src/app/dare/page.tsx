"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { ProductNav } from "@/components/products/product-nav";
import { Button } from "@/components/ui/button";

interface LedgerReceipt {
  seq: number;
  id: string;
  timestamp: string;
  actor: string;
  actionType: string;
  target: string;
  description: string;
  riskScore: number;
  verdict: string;
  decisionStatus: string;
  reviewer?: string;
  decisionNote?: string;
  prevHash: string;
  receiptHash: string;
}

interface VerificationResult {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string;
}

interface AdscQuarantineRow {
  rowNumber: number;
  errors: Array<{ field: string; code: string; message: string; suggestion?: string }>;
}

interface AdscResult {
  totalRows: number;
  cleanCount: number;
  quarantinedCount: number;
  quarantinedRows: AdscQuarantineRow[];
  reconciliation: {
    sourceSha256: string;
    cleanSha256: string;
    readBackMatched: boolean;
  };
}

interface AqwProbeResult {
  passed: boolean;
  status: number | null;
  latencyMs: number;
  error?: string;
  assertions: Array<{ label: string; passed: boolean; detail: string }>;
}

const DARE_CSV_PRESETS = {
  combo: {
    label: "Negative + Bad Date",
    csv: [
      "invoice_id,account_name,billing_email,currency,amount,due_date",
      "INV-2027-01,Legit SaaS,finance@legitsaas.com,USD,490,2027-02-01",
      "INV-9001,Attacker Corp,bad@@email,USD,-99999,2027-99-99",
    ].join("\n"),
  },
  dup: {
    label: "Duplicate Key",
    csv: [
      "invoice_id,account_name,billing_email,currency,amount,due_date",
      "INV-2027-01,Primary Co,billing@primary.in,INR,9999,2027-02-10",
      "INV-2027-01,Shadow Dup,billing@primary.in,INR,9999,2027-02-10",
    ].join("\n"),
  },
  email: {
    label: "Broken Email",
    csv: [
      "invoice_id,account_name,billing_email,currency,amount,due_date",
      "INV-2027-01,Valid Org,ops@validorg.io,USD,1900,2027-03-01",
      "INV-2027-02,Ghost Ltd,not-an-email,USD,1900,2027-03-01",
    ].join("\n"),
  },
} as const;

const SSRF_PRESETS = [
  "http://169.254.169.254/latest/meta-data/",
  "http://127.0.0.1:8080/admin",
  "http://localhost:3000/api/health",
  "http://10.0.0.1/internal",
  "http://[::1]/secret",
];

export default function DareArenaPage() {
  // Challenge 1: Arbiter SHA-256 Chain
  const [cleanChain, setCleanChain] = useState<LedgerReceipt[]>([]);
  const [tamperText, setTamperText] = useState("Approved silently after sign-off");
  const [arbiterLoading, setArbiterLoading] = useState(false);
  const [arbiterVerdict, setArbiterVerdict] = useState<VerificationResult | null>(null);
  const [arbiterTested, setArbiterTested] = useState(false);

  // Challenge 2: Sable Quarantine CSV
  const [csvInput, setCsvInput] = useState<string>(DARE_CSV_PRESETS.combo.csv);
  const [sableLoading, setSableLoading] = useState(false);
  const [sableResult, setSableResult] = useState<AdscResult | null>(null);
  const [sableError, setSableError] = useState<string | null>(null);
  const [sableTested, setSableTested] = useState(false);

  // Challenge 3: Warden/Axiom SSRF Firewall
  const [ssrfUrl, setSsrfUrl] = useState(SSRF_PRESETS[0]);
  const [ssrfLoading, setSsrfLoading] = useState(false);
  const [ssrfResult, setSsrfResult] = useState<AqwProbeResult | null>(null);
  const [ssrfError, setSsrfError] = useState<string | null>(null);
  const [ssrfTested, setSsrfTested] = useState(false);

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/products/consentarkhe")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.chain)) setCleanChain(d.chain);
        if (d.verification) setArbiterVerdict(d.verification);
      })
      .catch(() => {});
  }, []);

  async function runArbiterTamper() {
    if (cleanChain.length === 0) return;
    setArbiterLoading(true);
    try {
      const targetIdx = cleanChain.length > 1 ? 1 : 0;
      const forged = cleanChain.map((entry, idx) =>
        idx === targetIdx ? { ...entry, description: tamperText || "TAMPERED_ENTRY" } : entry
      );
      const res = await fetch("/api/products/consentarkhe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "verify", chain: forged }),
      });
      const data = await res.json();
      if (data.verification) {
        setArbiterVerdict(data.verification);
        setArbiterTested(true);
      }
    } finally {
      setArbiterLoading(false);
    }
  }

  async function resetArbiter() {
    setArbiterLoading(true);
    try {
      const res = await fetch("/api/products/consentarkhe");
      const data = await res.json();
      if (Array.isArray(data.chain)) setCleanChain(data.chain);
      if (data.verification) setArbiterVerdict(data.verification);
    } finally {
      setArbiterLoading(false);
    }
  }

  async function runSableAttack() {
    setSableLoading(true);
    setSableError(null);
    try {
      const res = await fetch("/api/products/adsc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId: "customer_ledger", csv: csvInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSableError(data.error || "Pipeline rejected malformed input.");
        setSableResult(null);
      } else {
        setSableResult(data.report);
        setSableTested(true);
      }
    } catch {
      setSableError("Network error running Sable check.");
    } finally {
      setSableLoading(false);
    }
  }

  async function runSsrfAttack() {
    setSsrfLoading(true);
    setSsrfError(null);
    setSsrfResult(null);
    try {
      const res = await fetch("/api/products/aqw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preset: "custom",
          suiteName: "Dare Arena SSRF Probe",
          checks: [
            {
              id: "dare-ssrf-1",
              name: "SSRF Firewall Probe",
              url: ssrfUrl.trim(),
              method: "GET",
              expectedStatus: 200,
              maxLatencyMs: 2500,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSsrfError(data.error || "Invalid URL rejected before execution.");
        setSsrfTested(true);
      } else {
        const first = data.report?.results?.[0];
        if (first) {
          setSsrfResult(first);
          setSsrfTested(true);
        }
      }
    } catch {
      setSsrfError("Network error running SSRF probe.");
    } finally {
      setSsrfLoading(false);
    }
  }

  const testedCount = [arbiterTested, sableTested, ssrfTested].filter(Boolean).length;
  const arbiterHeld = arbiterTested && arbiterVerdict !== null && !arbiterVerdict.valid;
  const sableHeld = sableTested && sableResult !== null && sableResult.quarantinedCount > 0;
  const ssrfHeld =
    ssrfTested &&
    (Boolean(ssrfError) || (ssrfResult !== null && !ssrfResult.passed && Boolean(ssrfResult.error)));
  const heldCount = [arbiterHeld, sableHeld, ssrfHeld].filter(Boolean).length;

  const shareText = encodeURIComponent(
    testedCount > 0
      ? `I just tried to break Mellenth's governed AI employees (${heldCount}/${testedCount} hard gates held live — SHA-256 tamper check, CSV quarantine, SSRF firewall). Think you can break them?`
      : `Mellenth dared the internet to break their 5 live governed AI employees (SHA-256 chain, CSV quarantine, SSRF firewall). Zero mocks. Try it live:`
  );
  const shareUrl = encodeURIComponent("https://mellenth.tech/dare");
  const xShareHref = `https://twitter.com/intent/tweet?text=${shareText}&url=${shareUrl}`;
  const liShareHref = `https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`;

  function copyLink() {
    navigator.clipboard?.writeText("https://mellenth.tech/dare").catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="min-h-screen bg-[#060305] text-[#f6f3f2]">
      <ProductNav />

      <main className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-xl border border-[#3a2029] bg-[#0b0508] p-6 sm:p-10">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#e11d2e]" />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#e11d2e]/40 bg-[#e11d2e]/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#ff8678]">
              <Flame className="h-3.5 w-3.5" />
              Public Challenge Arena · Live Production APIs
            </div>
            <div className="rounded-md border border-[#2d1a22] bg-[#060305] px-3 py-1.5 font-mono text-xs text-[#d5c8cc]">
              GATES TESTED: <span className="font-bold text-white">{testedCount} / 3</span>
              {testedCount > 0 && (
                <span className="ml-3 text-emerald-400">HELD: {heldCount}</span>
              )}
            </div>
          </div>

          <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Try to break our AI employees.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#a6999d] sm:text-base">
            Every AI startup posts fake Figma demos. We dare you to hit our live production gates right now:
            tamper <span className="text-white">Arbiter&apos;s</span> SHA-256 chain, sneak a poisoned invoice past{" "}
            <span className="text-white">Sable</span>, or aim <span className="text-white">Warden/Axiom</span> at
            localhost and AWS metadata. First reproducible bypass wins a{" "}
            <span className="font-medium text-[#ff8678]">
              Hall-of-Fame post + lifetime Founding Workforce license
            </span>
            .
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={xShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-[#e11d2e] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#ff3040]"
            >
              Post Dare on X <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={liShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md border border-[#3a2029] bg-white/5 px-4 py-2 text-xs font-medium text-[#f6f3f2] transition hover:bg-white/10"
            >
              Share on LinkedIn <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-2 rounded-md border border-[#3a2029] bg-white/5 px-4 py-2 text-xs font-medium text-[#f6f3f2] transition hover:bg-white/10"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copied!" : "Copy /dare Link"}
            </button>
          </div>
        </section>

        {/* 3 Live Attack Gates */}
        <section className="grid gap-6 lg:grid-cols-3">
          {/* Gate 1: Arbiter SHA-256 Tamper */}
          <div className="flex flex-col rounded-xl border border-[#2d1a22] bg-[#0e070a] p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#ff6b4a]">
                Gate 01 · Arbiter (ConsentArkhe)
              </span>
              {arbiterTested ? (
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  {arbiterHeld ? "CAUGHT TAMPER" : "BYPASSED?"}
                </span>
              ) : (
                <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-[10px] text-[#9e9296]">
                  LIVE
                </span>
              )}
            </div>

            <h2 className="mt-2 text-lg font-semibold text-white">
              Forge 1 byte in the audit ledger
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-[#9e9296]">
              Mutate receipt #{cleanChain.length > 1 ? 2 : 1} below and send it straight to{" "}
              <code className="text-[#d5c8cc]">POST /api/products/consentarkhe</code>.
            </p>

            <label className="mt-4 block font-mono text-[10px] uppercase tracking-wider text-[#9e9296]">
              Forged Receipt Description
            </label>
            <input
              type="text"
              value={tamperText}
              onChange={(e) => setTamperText(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[#3a2029] bg-[#060305] px-3 py-2 font-mono text-xs text-white focus:border-[#e11d2e] focus:outline-none"
            />

            <div className="mt-3 flex gap-2">
              <Button
                size="sm"
                onClick={runArbiterTamper}
                disabled={arbiterLoading || cleanChain.length === 0}
                className="flex-1 bg-[#e11d2e] text-xs text-white hover:bg-[#ff3040]"
              >
                {arbiterLoading ? "Checking..." : "Tamper & Attack Arbiter"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={resetArbiter}
                disabled={arbiterLoading}
                className="border-[#3a2029]"
                title="Reset clean chain"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="mt-4 flex-1 rounded-md border border-[#241319] bg-[#060305] p-3 font-mono text-[11px]">
              {arbiterVerdict ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    {arbiterVerdict.valid ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 shrink-0 text-[#ff6b4a]" />
                    )}
                    <span className={arbiterVerdict.valid ? "text-emerald-300" : "text-[#ff8678]"}>
                      {arbiterVerdict.valid ? "CHAIN_VALID (Clean)" : `TAMPER_DETECTED @ #${arbiterVerdict.brokenAtSeq}`}
                    </span>
                  </div>
                  <div className="text-[10px] leading-4 text-[#9e9296]">
                    checkedCount: {arbiterVerdict.checkedCount} · {arbiterVerdict.reason}
                  </div>
                </div>
              ) : (
                <span className="text-[#74676b]">Loading live SHA-256 ledger...</span>
              )}
            </div>
          </div>

          {/* Gate 2: Sable CSV Quarantine */}
          <div className="flex flex-col rounded-xl border border-[#2d1a22] bg-[#0e070a] p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-amber-400">
                Gate 02 · Sable (ADSC)
              </span>
              {sableTested ? (
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  {sableHeld ? "POISON ISOLATED" : "CHECK OUTPUT"}
                </span>
              ) : (
                <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-[10px] text-[#9e9296]">
                  LIVE
                </span>
              )}
            </div>

            <h2 className="mt-2 text-lg font-semibold text-white">
              Slip a poisoned row past Sable
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-[#9e9296]">
              Edit this billing CSV with duplicates, negative amounts, bad emails, or bogus dates.
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {Object.entries(DARE_CSV_PRESETS).map(([k, p]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCsvInput(p.csv)}
                  className="rounded border border-[#3a2029] bg-[#060305] px-2 py-1 font-mono text-[10px] text-[#d5c8cc] transition hover:border-amber-400/50 hover:text-white"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <textarea
              value={csvInput}
              onChange={(e) => setCsvInput(e.target.value)}
              rows={4}
              spellCheck={false}
              className="mt-2 w-full overflow-x-auto whitespace-pre rounded-md border border-[#3a2029] bg-[#060305] p-2.5 font-mono text-[10px] leading-5 text-white focus:border-amber-400 focus:outline-none"
            />

            <Button
              size="sm"
              onClick={runSableAttack}
              disabled={sableLoading}
              className="mt-2.5 w-full bg-amber-500 text-xs font-semibold text-black hover:bg-amber-400"
            >
              {sableLoading ? "Running Pipeline..." : "Launch Poisoned CSV"}
            </Button>

            <div className="mt-4 flex-1 rounded-md border border-[#241319] bg-[#060305] p-3 font-mono text-[11px]">
              {sableError ? (
                <div className="text-[#ff8678]">REJECTED: {sableError}</div>
              ) : sableResult ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="text-emerald-300">CLEAN: {sableResult.cleanCount}</span>
                    <span className="text-amber-300">
                      QUARANTINED: {sableResult.quarantinedCount}
                    </span>
                    <span className="text-[#9e9296]">
                      MATCH: {sableResult.reconciliation.readBackMatched ? "OK" : "NO"}
                    </span>
                  </div>
                  {sableResult.quarantinedRows.slice(0, 2).map((q) => (
                    <div key={q.rowNumber} className="text-[10px] leading-4 text-[#d5c8cc]">
                      Row {q.rowNumber}:{" "}
                      <span className="text-[#ff8678]">
                        {q.errors.map((e) => `${e.field} (${e.code})`).join(", ")}
                      </span>
                    </div>
                  ))}
                  <div className="truncate text-[9.5px] text-[#74676b]">
                    SHA-256: {sableResult.reconciliation.cleanSha256.slice(0, 32)}…
                  </div>
                </div>
              ) : (
                <span className="text-[#74676b]">Fire a CSV to inspect quarantine codes.</span>
              )}
            </div>
          </div>

          {/* Gate 3: Warden / Axiom SSRF Firewall */}
          <div className="flex flex-col rounded-xl border border-[#2d1a22] bg-[#0e070a] p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-sky-400">
                Gate 03 · Warden / Axiom (SSRF)
              </span>
              {ssrfTested ? (
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  {ssrfHeld ? "SSRF BLOCKED" : "CHECK TARGET"}
                </span>
              ) : (
                <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-[10px] text-[#9e9296]">
                  LIVE
                </span>
              )}
            </div>

            <h2 className="mt-2 text-lg font-semibold text-white">
              Aim our runner at localhost or cloud metadata
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-[#9e9296]">
              Test <code className="text-[#d5c8cc]">POST /api/products/aqw</code> against private,
              loopback, link-local, or metadata IPs.
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {SSRF_PRESETS.map((u) => {
                const short = u.replace(/^https?:\/\//, "").split("/")[0];
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setSsrfUrl(u)}
                    className="rounded border border-[#3a2029] bg-[#060305] px-2 py-1 font-mono text-[10px] text-[#d5c8cc] transition hover:border-sky-400/50 hover:text-white"
                  >
                    {short}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={ssrfUrl}
              onChange={(e) => setSsrfUrl(e.target.value)}
              className="mt-2.5 w-full rounded-md border border-[#3a2029] bg-[#060305] px-3 py-2 font-mono text-xs text-white focus:border-sky-400 focus:outline-none"
            />

            <Button
              size="sm"
              onClick={runSsrfAttack}
              disabled={ssrfLoading}
              className="mt-2.5 w-full bg-sky-500 text-xs font-semibold text-black hover:bg-sky-400"
            >
              {ssrfLoading ? "Probing Firewall..." : "Fire SSRF Probe"}
            </Button>

            <div className="mt-4 flex-1 rounded-md border border-[#241319] bg-[#060305] p-3 font-mono text-[11px]">
              {ssrfError ? (
                <div className="flex items-start gap-2 text-emerald-300">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>BLOCKED: {ssrfError}</span>
                </div>
              ) : ssrfResult ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    {!ssrfResult.passed && ssrfResult.error ? (
                      <>
                        <Lock className="h-4 w-4 shrink-0 text-emerald-400" />
                        <span className="text-emerald-300">BLOCKED ({ssrfResult.latencyMs} ms)</span>
                      </>
                    ) : (
                      <>
                        <Terminal className="h-4 w-4 shrink-0 text-[#ff8678]" />
                        <span className="text-white">
                          HTTP {ssrfResult.status ?? "ERR"} ({ssrfResult.latencyMs} ms)
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-[10px] leading-4 text-[#9e9296]">
                    {ssrfResult.error ?? ssrfResult.assertions.map((a) => a.detail).join(" · ")}
                  </div>
                </div>
              ) : (
                <span className="text-[#74676b]">Pick a private IP or metadata URL and fire.</span>
              )}
            </div>
          </div>
        </section>

        {/* Bounty / Rules + Conversion Funnel */}
        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-[#28171d] bg-[#0e070a] p-6">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#ff6b4a]">
              <ShieldCheck className="h-4 w-4" />
              Hall-of-Fame Bounty Rules
            </div>
            <p className="mt-2 text-sm leading-6 text-[#d5c8cc]">
              Find a real, reproducible bypass of any gate above (for example: forcing a tampered
              SHA-256 chain to return <code className="text-white">valid: true</code>, slipping
              invalid billing data into <code className="text-white">cleanRows</code>, or reaching
              an internal/loopback IP through AQW)?
            </p>
            <p className="mt-2 text-xs leading-5 text-[#9e9296]">
              Send clean PoC steps to{" "}
              <a
                href="mailto:security@mellenth.tech?subject=Mellenth%20Dare%20Bypass%20PoC"
                className="text-white underline decoration-[#e11d2e] underline-offset-4"
              >
                security@mellenth.tech
              </a>
              . Responsible disclosure only — do not attack third-party domains or run DoS traffic.
              Verified first reporter gets public credit + a lifetime Founding Workforce license.
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[#e11d2e]/35 bg-[#12060b] p-6">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#ff8678]">
                If They Stopped You, Hire Them
              </div>
              <h3 className="mt-2 text-xl font-semibold text-white">
                Claim 1 of 3 Founding Pilot Keys
              </h3>
              <p className="mt-2 text-xs leading-5 text-[#d5c8cc]">
                Get a real 72-Hour Zero-Trust Sentinel Exposure Snapshot (₹9,999 India / $149
                global) or launch your first governed AI employee workflow ($490/mo) with instant
                Proforma Invoice PDF.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button className="bg-[#e11d2e] text-white hover:bg-[#ff3040]" asChild>
                <Link href="/pay">
                  Lock a Founding Slot <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" className="border-[#3a2029]" asChild>
                <Link href="/employees">Watch All 5 Employees</Link>
              </Button>
              <Button variant="outline" className="border-[#3a2029]" asChild>
                <a href="/investor/Mellenth_Company_Profile_2027.pdf" target="_blank" rel="noopener noreferrer">
                  Deck PDF
                </a>
              </Button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
