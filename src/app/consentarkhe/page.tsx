"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Download, Lock, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { ProductNav } from "@/components/products/product-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import type { ActionType, LedgerReceipt } from "@/lib/engines/consentarkhe";

interface VerificationState {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string;
}

export default function ConsentArkhePage() {
  const [chain, setChain] = useState<LedgerReceipt[]>([]);
  const [verification, setVerification] = useState<VerificationState | null>(null);
  const [actor, setActor] = useState("agent:finance-bot");
  const [actionType, setActionType] = useState<ActionType>("BULK_IMPORT");
  const [target, setTarget] = useState("erp:payroll_records");
  const [description, setDescription] = useState("Import 120 updated payroll rows");
  const [affectedRows, setAffectedRows] = useState(120);
  const [containsPii, setContainsPii] = useState(true);
  const [reversible, setReversible] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/products/consentarkhe")
      .then((r) => r.json())
      .then((d) => {
        setChain(d.chain ?? []);
        setVerification(d.verification ?? null);
      });
  }, []);

  async function propose(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await fetch("/api/products/consentarkhe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "propose",
        chain,
        proposal: {
          actor,
          actionType,
          target,
          description,
          affectedRows,
          containsPii,
          reversible,
        },
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setFeedback(d.error ?? "Policy evaluation failed.");
      return;
    }
    setChain(d.chain);
    setVerification(d.verification);
    setFeedback(
      `Receipt #${d.receipt.seq} signed: ${d.evaluation.verdict} (risk ${d.evaluation.riskScore}/100).`
    );
  }

  async function decide(seq: number, decision: "approved" | "rejected") {
    setBusy(true);
    const res = await fetch("/api/products/consentarkhe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "decide",
        chain,
        seq,
        decision,
        reviewer: "operator@mellenth.tech",
        decisionNote: `Signed ${decision} inside ConsentArkhe workbench.`,
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (res.ok) {
      setChain(d.chain);
      setVerification(d.verification);
      setFeedback(`Receipt #${seq} updated to ${decision.toUpperCase()} and hash chain re-sealed.`);
    }
  }

  async function verifyChain(targetChain = chain) {
    const res = await fetch("/api/products/consentarkhe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "verify", chain: targetChain }),
    });
    const d = await res.json();
    if (res.ok) setVerification(d.verification);
  }

  function simulateTamper() {
    if (chain.length === 0) return;
    const tampered = chain.map((entry, idx) =>
      idx === 0 ? { ...entry, actor: `${entry.actor}-TAMPERED` } : entry
    );
    setChain(tampered);
    verifyChain(tampered);
    setFeedback("Simulated 1-field mutation on Receipt #1 — audit verifier detected tampering.");
  }

  async function resetLedger() {
    const res = await fetch("/api/products/consentarkhe");
    const d = await res.json();
    setChain(d.chain ?? []);
    setVerification(d.verification ?? null);
    setFeedback("Restored clean signed seed ledger.");
  }

  function exportLedger() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), verification, chain }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "consentarkhe-audit-ledger.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#060305] text-[#f6f3f2]">
      <ProductNav />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#ff6b4a]">
              Division: Governance · Cryptographic Action Gate
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
              ConsentArkhe
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#9e9296]">
              Separates safe automatic READ operations from risky writes and deletions. Every approval or denial seals a SHA-256 hash-chained receipt that detects even a single-byte tamper.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="border-[#3a2029]" onClick={() => verifyChain()}>
              <ShieldCheck className="h-3.5 w-3.5" /> Verify Chain
            </Button>
            <Button size="sm" variant="outline" className="border-amber-500/40 text-amber-300" onClick={simulateTamper}>
              <ShieldAlert className="h-3.5 w-3.5" /> Simulate Tamper
            </Button>
            <Button size="sm" variant="outline" className="border-[#3a2029]" onClick={resetLedger}>
              Reset
            </Button>
            <Button size="sm" className="bg-[#e11d2e] text-white hover:bg-[#ff3040]" onClick={exportLedger}>
              <Download className="h-3.5 w-3.5" /> Export JSON
            </Button>
          </div>
        </div>

        {/* Integrity Banner */}
        {verification && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-5 py-3.5 text-sm ${
              verification.valid
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                : "border-red-500/45 bg-red-500/15 text-red-200"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {verification.valid ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <ShieldX className="h-5 w-5 text-red-400" />
              )}
              <div>
                <span className="font-mono font-semibold">
                  {verification.valid ? "CHAIN_VALID" : "TAMPER_DETECTED"}
                </span>{" "}
                — {verification.reason}
              </div>
            </div>
            <span className="font-mono text-xs opacity-80">
              SHA-256 linked · {verification.checkedCount} receipts
            </span>
          </div>
        )}

        {feedback && (
          <div className="rounded-md border border-[#3a2029] bg-[#12090c] px-4 py-2.5 text-xs text-[#e5dade]">
            {feedback}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-5">
          {/* Action Proposal Form */}
          <form
            onSubmit={propose}
            className="space-y-4 rounded-lg border border-[#28171d] bg-[#0e070a] p-5 lg:col-span-2"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Lock className="h-4 w-4 text-[#e11d2e]" />
              Submit AI / Automation Action
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9e9296]">Actor identity</label>
              <Input value={actor} onChange={(e) => setActor(e.target.value)} required className="border-[#28171d] bg-[#080406]" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[#9e9296]">Action type</label>
                <Select value={actionType} onChange={(e) => setActionType(e.target.value as ActionType)} className="border-[#28171d] bg-[#080406]">
                  <option value="READ">READ (Auto-eligible)</option>
                  <option value="WRITE">WRITE</option>
                  <option value="BULK_IMPORT">BULK_IMPORT</option>
                  <option value="EXTERNAL_SEND">EXTERNAL_SEND</option>
                  <option value="BILLING_CHANGE">BILLING_CHANGE</option>
                  <option value="PRIVILEGE_GRANT">PRIVILEGE_GRANT</option>
                  <option value="DELETE">DELETE</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9e9296]">Affected rows</label>
                <Input
                  type="number"
                  min={0}
                  value={affectedRows}
                  onChange={(e) => setAffectedRows(Number(e.target.value))}
                  className="border-[#28171d] bg-[#080406]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9e9296]">Target resource</label>
              <Input value={target} onChange={(e) => setTarget(e.target.value)} required className="border-[#28171d] bg-[#080406]" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9e9296]">Justification / description</label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} required className="border-[#28171d] bg-[#080406]" />
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-[#d5c8cc]">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={containsPii} onChange={(e) => setContainsPii(e.target.checked)} className="accent-[#e11d2e]" />
                Contains PII
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={reversible} onChange={(e) => setReversible(e.target.checked)} className="accent-[#e11d2e]" />
                Reversible
              </label>
            </div>
            <Button type="submit" disabled={busy} className="w-full bg-[#e11d2e] text-white hover:bg-[#ff3040]">
              Evaluate Gate &amp; Append Receipt
            </Button>
          </form>

          {/* Hash-Chained Ledger */}
          <div className="space-y-3 lg:col-span-3">
            {chain.map((r) => (
              <div key={r.id} className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-[#ff6b4a]">#{r.seq}</span>
                      <span className="text-sm font-semibold text-white">{r.actionType} → {r.target}</span>
                      <Badge
                        variant={
                          r.decisionStatus === "approved" || r.decisionStatus === "auto_approved"
                            ? "verified"
                            : r.decisionStatus === "blocked" || r.decisionStatus === "rejected"
                            ? "critical"
                            : "pending"
                        }
                      >
                        {r.decisionStatus.replace("_", " ")}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#9e9296]">
                      {r.actor} · Risk {r.riskScore}/100 · {r.description}
                    </p>
                  </div>
                  {r.decisionStatus === "pending_human" && (
                    <div className="flex gap-2">
                      <Button size="sm" className="h-7 bg-emerald-600 text-xs text-white hover:bg-emerald-500" onClick={() => decide(r.seq, "approved")}>
                        Approve
                      </Button>
                      <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => decide(r.seq, "rejected")}>
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
                <div className="mt-3 grid gap-1 rounded border border-[#201217] bg-[#080406] p-2.5 font-mono text-[10px] text-[#8d8084]">
                  <div className="truncate">prevHash: {r.prevHash}</div>
                  <div className="truncate text-[#d5c8cc]">receiptHash: {r.receiptHash}</div>
                  {r.reviewer && <div className="text-emerald-400">signed by: {r.reviewer} — {r.decisionNote}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
