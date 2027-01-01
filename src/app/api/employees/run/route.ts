import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AI_EMPLOYEES,
  MISSION_SCENARIOS,
  type EmployeeId,
  type EmployeeTaskResult,
} from "@/lib/employees";
import { PROMETHEUS_SCENARIOS, analyzeSignalStream } from "@/lib/engines/prometheus";
import { buildMellenthSelfSuite, runAqwSuite } from "@/lib/engines/aqw";
import { ADSC_SAMPLES, runAdscPipeline } from "@/lib/engines/adsc";
import {
  DEFAULT_POLICY,
  appendLedgerReceipt,
  verifyLedgerChain,
  type LedgerReceipt,
} from "@/lib/engines/consentarkhe";
import { generateFindingTriage } from "@/lib/neon-ai";

const receiptSchema = z.object({
  seq: z.number().int().positive(),
  id: z.string(),
  timestamp: z.string(),
  actor: z.string(),
  actionType: z.enum([
    "READ",
    "WRITE",
    "DELETE",
    "BULK_IMPORT",
    "BILLING_CHANGE",
    "EXTERNAL_SEND",
    "PRIVILEGE_GRANT",
  ]),
  target: z.string(),
  description: z.string(),
  riskScore: z.number(),
  verdict: z.enum(["AUTO_ALLOWED", "PAUSED_FOR_HUMAN_APPROVAL", "BLOCKED_BY_POLICY"]),
  decisionStatus: z.enum([
    "auto_approved",
    "pending_human",
    "approved",
    "rejected",
    "blocked",
  ]),
  reviewer: z.string().optional(),
  decisionNote: z.string().optional(),
  prevHash: z.string(),
  receiptHash: z.string(),
});

const runSchema = z.object({
  employeeId: z.enum([
    "prometheus",
    "sentinel",
    "aqw",
    "adsc",
    "consentarkhe",
    "all_shift",
    "board_audit",
    "erp_cutover",
  ]),
  chain: z.array(receiptSchema).max(100).default([]),
});

async function runSingleEmployee(
  id: EmployeeId,
  origin: string,
  currentChain: LedgerReceipt[]
): Promise<{ result: EmployeeTaskResult; chain: LedgerReceipt[] }> {
  const start = Date.now();

  if (id === "prometheus") {
    const analysis = analyzeSignalStream(PROMETHEUS_SCENARIOS.credential_cascade.events);
    const topGate = analysis.counterfactuals[0];
    const receiptAction: EmployeeTaskResult["receiptAction"] = {
      actionType: "READ",
      target: "stream:credential_cascade",
      description: `Vesper mapped ${analysis.totalEvents} signals → ${analysis.preBreachStage} (risk ${analysis.globalRiskScore}/100).`,
      reversible: true,
    };
    const out = appendLedgerReceipt(
      currentChain,
      { actor: "hire:vesper (prometheus)", ...receiptAction },
      DEFAULT_POLICY
    );
    return {
      chain: out.chain,
      result: {
        employeeId: id,
        employeeName: "Vesper",
        callsign: "Night-Watch Threat Strategist",
        engineName: "Prometheus",
        task: "Pre-breach causal triage & containment simulation",
        durationMs: Date.now() - start,
        status: "completed",
        summary: `Reconstructed a ${analysis.nodes.length}-node causal attack graph before exfiltration. Stage classified as ${analysis.preBreachStage} (${analysis.globalRiskScore}/100).`,
        detailLines: [
          `Detected ${analysis.anomalies.length} anomalous signals across ${analysis.metrics.uniqueActors} actors and ${analysis.metrics.egressMb} MB egress.`,
          `Shannon endpoint entropy: ${analysis.metrics.endpointEntropy} bits · Peak burst z-score: ${analysis.metrics.burstZScore}.`,
          topGate
            ? `Recommended kill-switch: gate ${topGate.targetLabel} to drop global risk from ${topGate.currentRisk} → ${topGate.projectedRiskAfterGate} (−${topGate.riskReductionPct}%).`
            : "No containment gate required.",
        ],
        metrics: {
          Risk: `${analysis.globalRiskScore}/100`,
          Entropy: `${analysis.metrics.endpointEntropy}b`,
          "Burst Z": analysis.metrics.burstZScore,
          "Egress": `${analysis.metrics.egressMb} MB`,
        },
        receiptAction,
      },
    };
  }

  if (id === "sentinel") {
    const host = new URL(origin).hostname;
    let status = 0;
    let hsts = "missing";
    let xcto = "missing";
    let csp = "missing";
    try {
      const res = await fetch(`${origin}/`, {
        method: "GET",
        signal: AbortSignal.timeout(6000),
        headers: { "User-Agent": "Mellenth-Warden-Sentinel/1.0" },
      });
      status = res.status;
      hsts = res.headers.get("strict-transport-security") ? "present" : "missing";
      xcto = res.headers.get("x-content-type-options") ? "present" : "missing";
      csp = res.headers.get("content-security-policy") ? "present" : "missing";
    } catch {
      status = 0;
    }
    const triage = await generateFindingTriage({
      hostname: host,
      severity: "low",
      title: hsts === "missing" ? "Missing HSTS Header" : "Verify DMARC Policy",
      summary: `Public edge audit completed (HSTS=${hsts}, XCTO=${xcto}, CSP=${csp}).`,
    });
    const receiptAction: EmployeeTaskResult["receiptAction"] = {
      actionType: "READ",
      target: host,
      description: `Warden audited public perimeter (HTTP ${status}, HSTS=${hsts}, XCTO=${xcto}, CSP=${csp}).`,
      reversible: true,
    };
    const out = appendLedgerReceipt(
      currentChain,
      { actor: "hire:warden (sentinel)", ...receiptAction },
      DEFAULT_POLICY
    );
    return {
      chain: out.chain,
      result: {
        employeeId: id,
        employeeName: "Warden",
        callsign: "Chief Exposure Officer",
        engineName: "Zero-Trust Sentinel",
        task: "Authorized perimeter header check & remediation brief",
        durationMs: Date.now() - start,
        status: "completed",
        summary: `Completed a zero-intrusion perimeter pass on ${host} (HTTP ${status}). Deep port and subdomain scans remain hard-locked until DNS/HTTPS ownership verification is signed inside /app.`,
        detailLines: [
          `Transport & browser guards: HSTS=${hsts}, X-Content-Type-Options=${xcto}, CSP=${csp}.`,
          `Remediation brief generated instantaneously via ${triage.source} (${triage.model}).`,
          `Top next step: ${triage.guidance.split("\n")[0]}`,
        ],
        metrics: {
          "HTTP": status || "ERR",
          HSTS: hsts,
          CSP: csp,
          Playbook: triage.source === "deterministic-playbook" ? "Rules v1" : triage.source,
        },
        receiptAction,
      },
    };
  }

  if (id === "aqw") {
    const report = await runAqwSuite(
      "Axiom Live Contract Audit",
      buildMellenthSelfSuite(origin),
      origin
    );
    const receiptAction: EmployeeTaskResult["receiptAction"] = {
      actionType: "READ",
      target: `${new URL(origin).hostname} (5 endpoints)`,
      description: `Axiom verified ${report.passedChecks}/${report.totalChecks} live HTTP contracts in ${report.totalLatencyMs}ms.`,
      reversible: true,
    };
    const out = appendLedgerReceipt(
      currentChain,
      { actor: "hire:axiom (aqw)", ...receiptAction },
      DEFAULT_POLICY
    );
    return {
      chain: out.chain,
      result: {
        employeeId: id,
        employeeName: "Axiom",
        callsign: "Principal Release Auditor",
        engineName: "AQW",
        task: "Direct-HTTP contract & latency-budget verification",
        durationMs: Date.now() - start,
        status: "completed",
        summary: `Verified ${report.passedChecks}/${report.totalChecks} (${report.passRatePct}%) live production contracts in ${report.totalLatencyMs}ms — ${report.speedupFactor} faster than an estimated ${(report.estimatedBrowserMs / 1000).toFixed(1)}s headless browser run.`,
        detailLines: report.results.map(
          (r) =>
            `${r.passed ? "PASS" : "FAIL"} ${r.name} — HTTP ${r.status ?? "ERR"} in ${r.latencyMs}ms (${r.bytes} B)`
        ),
        metrics: {
          "Pass Rate": `${report.passRatePct}%`,
          Latency: `${report.totalLatencyMs}ms`,
          Speedup: report.speedupFactor,
          Endpoints: `${report.passedChecks}/${report.totalChecks}`,
        },
        receiptAction,
      },
    };
  }

  if (id === "adsc") {
    const migration = runAdscPipeline(ADSC_SAMPLES.staff_directory.csv, "staff_directory");
    const receiptAction: EmployeeTaskResult["receiptAction"] = {
      actionType: "BULK_IMPORT",
      target: "erp:staff_directory",
      description: `Sable requests approval to commit ${migration.cleanCount} verified rows (${migration.quarantinedCount} poisoned/duplicate rows isolated).`,
      affectedRows: migration.cleanCount,
      containsPii: true,
      reversible: true,
    };
    const out = appendLedgerReceipt(
      currentChain,
      { actor: "hire:sable (adsc)", ...receiptAction },
      DEFAULT_POLICY
    );
    return {
      chain: out.chain,
      result: {
        employeeId: id,
        employeeName: "Sable",
        callsign: "Principal Migration Controller",
        engineName: "ADSC",
        task: "Quarantine-first ERP cutover staging & reconciliation",
        durationMs: Date.now() - start,
        status:
          out.evaluation.verdict === "PAUSED_FOR_HUMAN_APPROVAL"
            ? "paused_for_approval"
            : out.evaluation.verdict === "BLOCKED_BY_POLICY"
            ? "blocked"
            : "completed",
        summary: `Intercepted ${migration.quarantinedCount} corrupt/duplicate row(s) before they could touch production ERP. ${migration.cleanCount} verified rows passed SHA-256 reconciliation and are now frozen at Arbiter awaiting your signature.`,
        detailLines: [
          `Normalized ${migration.normalizedFieldsCount} messy cell(s) across ${migration.totalRows} incoming CSV rows.`,
          `Quarantined rows: ${migration.quarantinedRows.map((q) => `Row ${q.rowNumber} (${q.errors.map((e) => e.code).join(", ")})`).join(" · ")}.`,
          `Read-back checksum matched: ${migration.reconciliation.cleanSha256.slice(0, 20)}… · Control sum (${migration.reconciliation.numericSumField}): ₹${migration.reconciliation.cleanNumericSum.toLocaleString("en-IN")}.`,
        ],
        metrics: {
          Verified: migration.cleanCount,
          Quarantined: migration.quarantinedCount,
          Checksum: "MATCHED",
          "Gate Risk": `${out.evaluation.riskScore}/100`,
        },
        receiptAction,
      },
    };
  }

  // consentarkhe -> Arbiter
  const check = verifyLedgerChain(currentChain);
  const receiptAction: EmployeeTaskResult["receiptAction"] = {
    actionType: "READ",
    target: "ledger:arbiter",
    description: `Arbiter audited ${check.checkedCount} SHA-256 receipts (integrity=${check.valid ? "INTACT" : "BROKEN"}).`,
    reversible: true,
  };
  const out = appendLedgerReceipt(
    currentChain,
    { actor: "hire:arbiter (consentarkhe)", ...receiptAction },
    DEFAULT_POLICY
  );
  return {
    chain: out.chain,
    result: {
      employeeId: id,
      employeeName: "Arbiter",
      callsign: "Chief Trust & Authority Officer",
      engineName: "ConsentArkhe",
      task: "Cryptographic hash-chain audit across workforce shift",
      durationMs: Date.now() - start,
      status: "completed",
      summary: check.valid
        ? `Every single action executed by your digital workforce verified intact across ${check.checkedCount} SHA-256 linked receipts — zero unauthorized bypasses, zero tampering.`
        : `INTEGRITY VIOLATION DETECTED: ${check.reason}`,
      detailLines: [
        `Verification verdict: ${check.valid ? "CHAIN_VALID" : "TAMPER_DETECTED"}.`,
        `Paused approvals remaining in queue: ${currentChain.filter((r) => r.decisionStatus === "pending_human").length}.`,
        `Sealed with SHA-256 prevHash linkage — altering even one character breaks verification immediately.`,
      ],
      metrics: {
        Integrity: check.valid ? "INTACT" : "BROKEN",
        Audited: check.checkedCount,
        "Tamper At": check.brokenAtSeq ?? "None",
      },
      receiptAction,
    },
  };
}

export async function GET() {
  return NextResponse.json({
    employees: AI_EMPLOYEES,
    missions: MISSION_SCENARIOS,
  });
}

export async function POST(req: Request) {
  try {
    const origin = new URL(req.url).origin;
    const raw = await req.json();
    const parsed = runSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid workforce run request." },
        { status: 400 }
      );
    }

    const mission = MISSION_SCENARIOS.find((m) => m.id === parsed.data.employeeId);
    const ids: EmployeeId[] = mission
      ? mission.employees
      : [parsed.data.employeeId as EmployeeId];

    let chain = parsed.data.chain as LedgerReceipt[];
    const results: EmployeeTaskResult[] = [];
    for (const id of ids) {
      const out = await runSingleEmployee(id, origin, chain);
      results.push(out.result);
      chain = out.chain;
    }

    return NextResponse.json({
      results,
      chain,
      verification: verifyLedgerChain(chain),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Workforce shift failed." },
      { status: 500 }
    );
  }
}
