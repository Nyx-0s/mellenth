"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Lock,
  Play,
  Shield,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { ProductNav } from "@/components/products/product-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type {
  AiEmployeeProfile,
  EmployeeId,
  EmployeeTaskResult,
  MissionScenario,
  MissionScenarioId,
} from "@/lib/employees";
import type { LedgerReceipt } from "@/lib/engines/consentarkhe";

const ICON_MAP: Record<EmployeeId, typeof Bot> = {
  prometheus: Activity,
  sentinel: Shield,
  aqw: Zap,
  adsc: Database,
  consentarkhe: Lock,
};

export default function AiEmployeesPage() {
  const [employees, setEmployees] = useState<AiEmployeeProfile[]>([]);
  const [missions, setMissions] = useState<MissionScenario[]>([]);
  const [activeMission, setActiveMission] = useState<MissionScenarioId>("all_shift");
  const [viewMode, setViewMode] = useState<"workforce" | "platform">("workforce");
  const [chain, setChain] = useState<LedgerReceipt[]>([]);
  const [chainValid, setChainValid] = useState<boolean | null>(null);
  const [results, setResults] = useState<EmployeeTaskResult[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/employees/run")
      .then((r) => r.json())
      .then((d) => {
        setEmployees(d.employees ?? []);
        setMissions(d.missions ?? []);
      });
  }, []);

  async function runWorkforce(target: EmployeeId | MissionScenarioId) {
    setBusyId(target);
    setMessage(null);
    const res = await fetch("/api/employees/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId: target, chain }),
    });
    const d = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setMessage(d.error ?? "Shift execution failed.");
      return;
    }
    setChain(d.chain ?? []);
    setChainValid(Boolean(d.verification?.valid));
    const incoming: EmployeeTaskResult[] = d.results ?? [];
    setResults((prev) => [...incoming, ...prev].slice(0, 18));
    const pausedCount = incoming.filter((r) => r.status === "paused_for_approval").length;
    setMessage(
      pausedCount > 0
        ? `Mission complete: ${incoming.length} hire(s) reported back. ${pausedCount} high-risk write is frozen below inside Arbiter awaiting your signature.`
        : `Mission complete: ${incoming.length} hire(s) executed with verified SHA-256 receipts.`
    );
  }

  async function decideApproval(seq: number, decision: "approved" | "rejected") {
    setBusyId(`decide-${seq}`);
    const res = await fetch("/api/products/consentarkhe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "decide",
        chain,
        seq,
        decision,
        reviewer: "executive@mellenth.tech",
        decisionNote: `${decision === "approved" ? "Authorized" : "Blocked"} in Executive Command Center.`,
      }),
    });
    const d = await res.json();
    setBusyId(null);
    if (res.ok) {
      setChain(d.chain ?? []);
      setChainValid(Boolean(d.verification?.valid));
      setMessage(`Receipt #${seq} ${decision === "approved" ? "AUTHORIZED & SEALED" : "BLOCKED & SEALED"} in the SHA-256 ledger.`);
    }
  }

  function exportReceipts() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            brand: "Mellenth — Governed Digital Workforce",
            exportedAt: new Date().toISOString(),
            chainValid,
            receiptCount: chain.length,
            receipts: chain,
            latestResults: results,
          },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mellenth-workforce-receipts.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  const pendingApprovals = chain.filter((r) => r.decisionStatus === "pending_human");
  const currentMission = missions.find((m) => m.id === activeMission) ?? missions[0];

  return (
    <div className="min-h-screen bg-[#060305] text-[#f6f3f2]">
      <ProductNav />
      <main className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6">
        {/* Iconic Category Hero */}
        <section className="rounded-xl border border-[#2f1a22] bg-[#0c0608] p-7 sm:p-10">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#ff6b4a]">
                Mellenth Digital Workforce · Five Operators · Zero Blind Autonomy
              </div>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:leading-[1.06]">
                Don&apos;t buy another dashboard. Hire operators who sign every decision.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-[#b3a6aa]">
                Software engines give you charts. <span className="text-white font-medium">Vesper, Warden, Axiom, Sable, and Arbiter</span> own the outcome — hunting pre-breach cascades, guarding verified perimeters, proving live APIs in milliseconds, quarantining bad data, and freezing every irreversible write until a human signs a cryptographic receipt.
              </p>
              <div className="mt-6 grid max-w-xl grid-cols-3 gap-4 border-t border-[#28171d] pt-5 text-xs">
                <div>
                  <div className="font-mono text-lg font-semibold text-white">5</div>
                  <div className="text-[#9e9296]">Specialized hires</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-white">0</div>
                  <div className="text-[#9e9296]">Unapproved writes</div>
                </div>
                <div>
                  <div className="font-mono text-lg font-semibold text-white">SHA-256</div>
                  <div className="text-[#9e9296]">Every shift receipted</div>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col">
              <Button
                size="lg"
                className="bg-[#e11d2e] text-white hover:bg-[#ff3040]"
                disabled={busyId !== null}
                onClick={() => runWorkforce(activeMission)}
              >
                <Play className="h-4 w-4" />
                {busyId === activeMission
                  ? "Executing Live Shift..."
                  : currentMission?.cta ?? "Deploy All 5 Employees"}
              </Button>
              <Button size="lg" variant="outline" className="border-[#3a2029]" asChild>
                <Link href="/pay">
                  Hire a Workforce <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Executive Mission Selector */}
          {missions.length > 0 && (
            <div className="mt-8 border-t border-[#28171d] pt-6">
              <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9e9296]">
                Choose Live Boardroom Demonstration
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {missions.map((m) => {
                  const active = m.id === activeMission;
                  return (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => setActiveMission(m.id)}
                      className={`rounded-lg border p-4 text-left transition ${
                        active
                          ? "border-[#e11d2e] bg-[#1a0b10]"
                          : "border-[#28171d] bg-[#080406] hover:border-[#492833]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{m.label}</span>
                        <span className="font-mono text-[10px] text-[#ff8678]">
                          {m.employees.length} hires
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-5 text-[#9e9296]">{m.tagline}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Live Status Banner */}
        {message && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-5 py-3.5 text-xs text-emerald-100">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{message}</span>
            </div>
            <div className="flex items-center gap-3">
              {chainValid !== null && (
                <span className="font-mono text-[11px] text-emerald-300">
                  {chainValid ? "CHAIN_VALID" : "TAMPER_DETECTED"} · {chain.length} receipts
                </span>
              )}
              {chain.length > 0 && (
                <button
                  type="button"
                  onClick={exportReceipts}
                  className="inline-flex items-center gap-1 rounded border border-emerald-500/40 px-2.5 py-1 font-medium text-emerald-100 hover:bg-emerald-500/20"
                >
                  <Download className="h-3 w-3" /> Export Proof JSON
                </button>
              )}
            </div>
          </div>
        )}

        {/* Arbiter Live Human Approval Gate */}
        {pendingApprovals.length > 0 && (
          <section className="rounded-xl border border-amber-500/45 bg-[#150d06] p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                <ShieldCheck className="h-5 w-5" />
                Arbiter Executive Sign-Off Console — {pendingApprovals.length} High-Risk Action Frozen
              </div>
              <Badge variant="pending">Human Signature Required</Badge>
            </div>
            <p className="text-xs text-[#d5c8cc]">
              This is the core Mellenth guarantee in action: Sable staged and verified the data, then froze automatically before touching production. Nothing commits until you sign.
            </p>
            {pendingApprovals.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-4 rounded-lg border border-amber-500/30 bg-[#080406] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-amber-300">Receipt #{p.seq}</span>
                    <span className="text-sm font-semibold text-white">
                      {p.actor} → {p.actionType} {p.target}
                    </span>
                    <Badge variant="pending">Risk {p.riskScore}/100</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#c7babf]">{p.description}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    disabled={busyId !== null}
                    className="bg-emerald-600 text-xs text-white hover:bg-emerald-500"
                    onClick={() => decideApproval(p.seq, "approved")}
                  >
                    Authorize &amp; Seal
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busyId !== null}
                    className="text-xs"
                    onClick={() => decideApproval(p.seq, "rejected")}
                  >
                    Block Execution
                  </Button>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Dual-Track Switch: Workforce vs Platform */}
        <section className="space-y-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                {viewMode === "workforce"
                  ? "Meet the Workforce — 5 Accountable Hires"
                  : "Behind the Workforce — 5 Infrastructure Engines"}
              </h2>
              <p className="mt-1 text-sm text-[#9e9296]">
                {viewMode === "workforce"
                  ? "Hire outcomes with named mandates, red lines, and cryptographically signed shift receipts."
                  : "Each digital employee sits directly on top of a standalone, testable Mellenth software engine you can also license independently."}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#28171d] bg-[#0e070a] p-1 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("workforce")}
                className={`rounded-md px-3.5 py-1.5 font-medium transition ${
                  viewMode === "workforce"
                    ? "bg-[#e11d2e] text-white"
                    : "text-[#9e9296] hover:text-white"
                }`}
              >
                AI Employees (5 Hires)
              </button>
              <button
                type="button"
                onClick={() => setViewMode("platform")}
                className={`rounded-md px-3.5 py-1.5 font-medium transition ${
                  viewMode === "platform"
                    ? "bg-[#e11d2e] text-white"
                    : "text-[#9e9296] hover:text-white"
                }`}
              >
                Platform Engines (5 Products)
              </button>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {employees.map((emp) => {
              const Icon = ICON_MAP[emp.id] ?? Bot;
              const isRunning =
                busyId === emp.id ||
                (busyId !== null &&
                  missions
                    .find((m) => m.id === busyId)
                    ?.employees.includes(emp.id));

              return (
                <article
                  key={emp.id}
                  className="flex flex-col rounded-xl border border-[#28171d] bg-[#0e070a] p-6 transition hover:border-[#492833]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#3a2029] bg-[#160a0e]"
                        style={{ color: emp.accentHex }}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold tracking-tight text-white">
                          {viewMode === "workforce" ? emp.codename : emp.engineName}
                        </h3>
                        <p className="text-xs text-[#9e9296]">
                          {viewMode === "workforce"
                            ? emp.callsign
                            : `Operated by ${emp.codename} · ${emp.division}`}
                        </p>
                      </div>
                    </div>
                    <Badge
                      className="shrink-0 whitespace-nowrap"
                      variant={
                        emp.autonomyLevel === "auto_read"
                          ? "verified"
                          : emp.autonomyLevel === "governance_only"
                          ? "low"
                          : "pending"
                      }
                    >
                      {emp.badge}
                    </Badge>
                  </div>

                  <p className="mt-4 text-sm font-medium leading-6 text-[#f6f3f2]">
                    &ldquo;{emp.pitch}&rdquo;
                  </p>
                  <p className="mt-2 text-xs leading-5 text-[#9e9296]">{emp.mandate}</p>

                  <div className="mt-4 space-y-2 rounded-md border border-[#201217] bg-[#080406] p-3 text-[11px]">
                    <div>
                      <span className="font-semibold text-[#ff8678]">Replaces:</span>{" "}
                      <span className="text-[#c7babf]">{emp.replaces}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-400">Green line:</span>{" "}
                      <span className="text-[#9e9296]">{emp.safeActions[0]}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-amber-400">Red line:</span>{" "}
                      <span className="text-[#9e9296]">{emp.gatedActions[0]}</span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9e9296]">
                    <span className="font-mono text-[#d5c8cc]">{emp.priceLabel}</span>
                    <span className="font-mono">Engine: {emp.engineName}</span>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-[#201217] pt-4">
                    <Button
                      size="sm"
                      disabled={busyId !== null}
                      className="flex-1 bg-[#e11d2e] text-white hover:bg-[#ff3040]"
                      onClick={() => runWorkforce(emp.id)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {isRunning ? "Running..." : "Run Live Shift"}
                    </Button>
                    <Button size="sm" variant="outline" className="border-[#3a2029]" asChild>
                      <Link href={emp.toolRoute}>
                        Engine <ExternalLink className="h-3 w-3" />
                      </Link>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Detailed Live Execution Transcript */}
        {results.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold text-white">Live Shift Evidence Transcript</h2>
              <span className="font-mono text-xs text-[#9e9296]">
                Real backend executions · Zero canned responses
              </span>
            </div>
            <div className="space-y-3">
              {results.map((r, i) => (
                <div key={`${r.employeeId}-${i}`} className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-white">{r.employeeName}</span>
                      <span className="text-xs text-[#ff8678]">{r.callsign}</span>
                      <span className="font-mono text-[10px] text-[#6e6367]">({r.engineName})</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs text-[#9e9296]">{r.durationMs}ms</span>
                      <Badge
                        variant={
                          r.status === "completed"
                            ? "verified"
                            : r.status === "paused_for_approval"
                            ? "pending"
                            : "critical"
                        }
                      >
                        {r.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-[#e5dade]">{r.summary}</p>
                  <ul className="mt-3 space-y-1 rounded-md border border-[#201217] bg-[#080406] p-3 font-mono text-[11px] text-[#b3a6aa]">
                    {r.detailLines.map((line, idx) => (
                      <li key={idx}>› {line}</li>
                    ))}
                  </ul>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Object.entries(r.metrics).map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded border border-[#28171d] bg-[#080406] px-2.5 py-1 text-[11px]"
                      >
                        <span className="text-[#9e9296]">{k}: </span>
                        <span className="font-mono text-white">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* SHA-256 Receipt Proof Ledger */}
        {chain.length > 0 && (
          <section className="rounded-xl border border-[#28171d] bg-[#0e070a] p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Cryptographic Shift Receipt Ledger ({chain.length})
                </h2>
                <p className="text-xs text-[#9e9296]">
                  Every action taken by Vesper, Warden, Axiom, Sable, and Arbiter is hash-linked with SHA-256.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={exportReceipts}
                  className="inline-flex items-center gap-1.5 rounded border border-[#3a2029] px-3 py-1.5 text-xs text-[#d5c8cc] hover:bg-white/5"
                >
                  <Download className="h-3.5 w-3.5" /> Export JSON Proof
                </button>
                <Link href="/consentarkhe" className="text-xs font-medium text-[#ff6b4a] hover:underline">
                  Verify in Arbiter / ConsentArkhe →
                </Link>
              </div>
            </div>
            <div className="space-y-2">
              {[...chain].reverse().slice(0, 10).map((r) => (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-1.5 rounded border border-[#201217] bg-[#080406] px-3.5 py-2.5 text-[11px] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[#ff6b4a]">#{r.seq}</span>{" "}
                    <span className="font-medium text-white">{r.actor}</span>{" "}
                    <span className="text-[#9e9296]">
                      {r.actionType} → {r.target}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <code className="font-mono text-[10px] text-[#6e6367]">
                      {r.receiptHash.slice(0, 16)}…
                    </code>
                    <Badge
                      variant={
                        r.decisionStatus === "auto_approved" || r.decisionStatus === "approved"
                          ? "verified"
                          : r.decisionStatus === "pending_human"
                          ? "pending"
                          : "critical"
                      }
                    >
                      {r.decisionStatus.replace("_", " ")}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
