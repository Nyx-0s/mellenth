"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bot,
  CheckCircle2,
  Database,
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
import type { AiEmployeeProfile, EmployeeId, EmployeeTaskResult } from "@/lib/employees";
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
  const [chain, setChain] = useState<LedgerReceipt[]>([]);
  const [chainValid, setChainValid] = useState<boolean | null>(null);
  const [results, setResults] = useState<EmployeeTaskResult[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/employees/run")
      .then((r) => r.json())
      .then((d) => setEmployees(d.employees ?? []));
  }, []);

  async function runWorkforce(target: EmployeeId | "all_shift") {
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
      setMessage(d.error ?? "Failed to run AI employee.");
      return;
    }
    setChain(d.chain ?? []);
    setChainValid(Boolean(d.verification?.valid));
    const incoming: EmployeeTaskResult[] = d.results ?? [];
    setResults((prev) => [...incoming, ...prev].slice(0, 15));
    const pausedCount = incoming.filter((r) => r.status === "paused_for_approval").length;
    setMessage(
      pausedCount > 0
        ? `Shift complete: ${incoming.length} employee task(s) executed. ${pausedCount} action paused below for your human approval.`
        : `Completed ${incoming.length} AI employee task(s) with signed SHA-256 receipts.`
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
        reviewer: "founder@mellenth.tech",
        decisionNote: `${decision === "approved" ? "Approved" : "Rejected"} from AI Employees Command Center.`,
      }),
    });
    const d = await res.json();
    setBusyId(null);
    if (res.ok) {
      setChain(d.chain ?? []);
      setChainValid(Boolean(d.verification?.valid));
      setMessage(`Receipt #${seq} marked ${decision.toUpperCase()} and SHA-256 chain re-sealed.`);
    }
  }

  const pendingApprovals = chain.filter((r) => r.decisionStatus === "pending_human");

  return (
    <div className="min-h-screen bg-[#060305] text-[#f6f3f2]">
      <ProductNav />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        {/* Hero Header */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#ff6b4a]">
              Mellenth Star Product · Governed Digital Workforce
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              AI Employees Command Center
            </h1>
            <p className="mt-2 text-sm leading-6 text-[#9e9296]">
              Five specialized digital workers running real backend engines — safe reads execute automatically, while risky writes and bulk commits pause in your Human Approval Queue with SHA-256 ConsentArkhe receipts. Runs at ₹0/mo with zero paid LLM credits required.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              className="bg-[#e11d2e] text-white hover:bg-[#ff3040]"
              disabled={busyId !== null}
              onClick={() => runWorkforce("all_shift")}
            >
              <Play className="h-4 w-4" />
              {busyId === "all_shift" ? "Running Shift..." : "Run Full 5-Employee Shift"}
            </Button>
            <Button variant="outline" className="border-[#3a2029]" asChild>
              <Link href="/pay">Hire / Subscribe (/pay)</Link>
            </Button>
          </div>
        </div>

        {/* Status Bar */}
        {message && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{message}</span>
            </div>
            {chainValid !== null && (
              <span className="font-mono text-[11px] text-emerald-300">
                Ledger: {chainValid ? "CHAIN_VALID" : "TAMPER_DETECTED"} ({chain.length} receipts)
              </span>
            )}
          </div>
        )}

        {/* Human Approval Queue */}
        {pendingApprovals.length > 0 && (
          <section className="rounded-lg border border-amber-500/40 bg-[#140d06] p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
              <ShieldCheck className="h-4 w-4" />
              Human Approval Queue ({pendingApprovals.length} paused by ConsentArkhe)
            </div>
            {pendingApprovals.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-3 rounded-md border border-amber-500/25 bg-[#080406] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-amber-300">#{p.seq}</span>
                    <span className="text-sm font-semibold text-white">
                      {p.actor} → {p.actionType} {p.target}
                    </span>
                    <Badge variant="pending">Risk {p.riskScore}/100</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#d5c8cc]">{p.description}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    disabled={busyId !== null}
                    className="bg-emerald-600 text-xs text-white hover:bg-emerald-500"
                    onClick={() => decideApproval(p.seq, "approved")}
                  >
                    Approve &amp; Sign
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busyId !== null}
                    className="text-xs"
                    onClick={() => decideApproval(p.seq, "rejected")}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* 5 AI Employee Cards */}
        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {employees.map((emp) => {
            const Icon = ICON_MAP[emp.id] ?? Bot;
            const running = busyId === emp.id || busyId === "all_shift";
            return (
              <div key={emp.id} className="flex flex-col rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#3a2029] bg-[#160a0e] text-[#ff6b4a]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-white">{emp.name}</h2>
                      <p className="text-xs text-[#9e9296]">{emp.role}</p>
                    </div>
                  </div>
                  <Badge variant={emp.autonomyLevel === "auto_read" ? "verified" : emp.autonomyLevel === "governance_only" ? "low" : "pending"}>
                    {emp.badge}
                  </Badge>
                </div>

                <p className="mt-4 text-xs leading-5 text-[#d5c8cc]">{emp.sampleTask}</p>

                <div className="mt-4 space-y-2 border-t border-[#201217] pt-3 text-[11px]">
                  <div>
                    <span className="font-semibold text-emerald-400">Auto-Allowed:</span>{" "}
                    <span className="text-[#9e9296]">{emp.safeActions[0]}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-amber-400">Gated:</span>{" "}
                    <span className="text-[#9e9296]">{emp.gatedActions[0]}</span>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2">
                  <Button
                    size="sm"
                    disabled={busyId !== null}
                    className="flex-1 bg-[#e11d2e] text-white hover:bg-[#ff3040]"
                    onClick={() => runWorkforce(emp.id)}
                  >
                    <Play className="h-3.5 w-3.5" />
                    {running ? "Running..." : "Run Task"}
                  </Button>
                  <Button size="sm" variant="outline" className="border-[#3a2029]" asChild>
                    <Link href={emp.toolRoute}>
                      Open <ExternalLink className="h-3 w-3" />
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </section>

        {/* Live Execution Feed */}
        {results.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-white">Live Execution Results</h2>
            <div className="space-y-3">
              {results.map((r, i) => (
                <div key={`${r.employeeId}-${i}`} className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">{r.employeeName}</span>
                      <span className="text-xs text-[#9e9296]">— {r.task}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#9e9296]">{r.durationMs}ms</span>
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
                  <p className="mt-2 text-xs leading-5 text-[#d5c8cc]">{r.summary}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Object.entries(r.metrics).map(([k, v]) => (
                      <div key={k} className="rounded border border-[#201217] bg-[#080406] px-2.5 py-1 text-[11px]">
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

        {/* Signed SHA-256 Receipts */}
        {chain.length > 0 && (
          <section className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                Workforce SHA-256 Receipt Ledger ({chain.length})
              </h2>
              <Link href="/consentarkhe" className="text-xs text-[#ff6b4a] hover:underline">
                Open Tamper Auditor →
              </Link>
            </div>
            <div className="space-y-2">
              {[...chain].reverse().slice(0, 8).map((r) => (
                <div key={r.id} className="flex flex-col justify-between gap-1 rounded border border-[#201217] bg-[#080406] px-3 py-2 text-[11px] sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <span className="font-mono text-[#ff6b4a]">#{r.seq}</span>{" "}
                    <span className="text-white">{r.actor}</span>{" "}
                    <span className="text-[#9e9296]">({r.actionType} → {r.target})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="font-mono text-[10px] text-[#6e6367]">{r.receiptHash.slice(0, 14)}…</code>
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
