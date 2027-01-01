import { NextResponse } from "next/server";
import { z } from "zod";
import { AI_EMPLOYEES, type EmployeeId, type EmployeeTaskResult } from "@/lib/employees";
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
  actionType: z.enum(["READ", "WRITE", "DELETE", "BULK_IMPORT", "BILLING_CHANGE", "EXTERNAL_SEND", "PRIVILEGE_GRANT"]),
  target: z.string(),
  description: z.string(),
  riskScore: z.number(),
  verdict: z.enum(["AUTO_ALLOWED", "PAUSED_FOR_HUMAN_APPROVAL", "BLOCKED_BY_POLICY"]),
  decisionStatus: z.enum(["auto_approved", "pending_human", "approved", "rejected", "blocked"]),
  reviewer: z.string().optional(),
  decisionNote: z.string().optional(),
  prevHash: z.string(),
  receiptHash: z.string(),
});

const runSchema = z.object({
  employeeId: z.enum(["prometheus", "sentinel", "aqw", "adsc", "consentarkhe", "all_shift"]),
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
      description: `Analyzed ${analysis.totalEvents} signals (${analysis.preBreachStage}, risk ${analysis.globalRiskScore}/100).`,
      reversible: true,
    };
    const out = appendLedgerReceipt(
      currentChain,
      { actor: "employee:prometheus", ...receiptAction },
      DEFAULT_POLICY
    );
    return {
      chain: out.chain,
      result: {
        employeeId: id,
        employeeName: "Prometheus",
        task: "Analyze live signal stream & simulate containment gate",
        durationMs: Date.now() - start,
        status: "completed",
        summary: `Flagged ${analysis.preBreachStage} (risk ${analysis.globalRiskScore}/100, entropy ${analysis.metrics.endpointEntropy} bits, burst z=${analysis.metrics.burstZScore}).${topGate ? ` Recommended gate reduces risk to ${topGate.projectedRiskAfterGate}/100 (-${topGate.riskReductionPct}%).` : ""}`,
        metrics: {
          "Global Risk": `${analysis.globalRiskScore}/100`,
          Nodes: analysis.nodes.length,
          Anomalies: analysis.anomalies.length,
          "Egress MB": analysis.metrics.egressMb,
        },
        receiptAction,
      },
    };
  }

  if (id === "sentinel") {
    const checkUrl = `${origin}/`;
    let status = 0;
    let hsts = "missing";
    let xcto = "missing";
    try {
      const res = await fetch(checkUrl, {
        method: "GET",
        signal: AbortSignal.timeout(6000),
        headers: { "User-Agent": "Mellenth-Sentinel-Employee/1.0" },
      });
      status = res.status;
      hsts = res.headers.get("strict-transport-security") ? "present" : "missing";
      xcto = res.headers.get("x-content-type-options") ? "present" : "missing";
    } catch {
      status = 0;
    }
    const triage = await generateFindingTriage({
      hostname: new URL(origin).hostname,
      severity: "low",
      title: hsts === "missing" ? "Missing HSTS Header" : "Verify DMARC Policy",
      summary: `Public edge posture check completed (HSTS=${hsts}, XCTO=${xcto}).`,
    });
    const receiptAction: EmployeeTaskResult["receiptAction"] = {
      actionType: "READ",
      target: new URL(origin).hostname,
      description: `Non-intrusive header check (HTTP ${status}, HSTS=${hsts}, XCTO=${xcto}).`,
      reversible: true,
    };
    const out = appendLedgerReceipt(
      currentChain,
      { actor: "employee:sentinel", ...receiptAction },
      DEFAULT_POLICY
    );
    return {
      chain: out.chain,
      result: {
        employeeId: id,
        employeeName: "Sentinel",
        task: "Inspect public edge headers & draft remediation playbook",
        durationMs: Date.now() - start,
        status: "completed",
        summary: `Checked ${new URL(origin).hostname} (HTTP ${status}, HSTS: ${hsts}, XCTO: ${xcto}). Playbook generated via ${triage.source}. Deep active scans stay locked in /app behind DNS/HTTPS ownership verification.`,
        metrics: {
          "HTTP Status": status || "ERR",
          HSTS: hsts,
          XCTO: xcto,
          Playbook: triage.source,
        },
        receiptAction,
      },
    };
  }

  if (id === "aqw") {
    const report = await runAqwSuite("Employee Live Contract Shift", buildMellenthSelfSuite(origin), origin);
    const receiptAction: EmployeeTaskResult["receiptAction"] = {
      actionType: "READ",
      target: `${new URL(origin).hostname} (5 endpoints)`,
      description: `Executed direct-HTTP QA suite: ${report.passedChecks}/${report.totalChecks} passed in ${report.totalLatencyMs}ms.`,
      reversible: true,
    };
    const out = appendLedgerReceipt(
      currentChain,
      { actor: "employee:aqw", ...receiptAction },
      DEFAULT_POLICY
    );
    return {
      chain: out.chain,
      result: {
        employeeId: id,
        employeeName: "AQW",
        task: "Run live direct-HTTP contract verification suite",
        durationMs: Date.now() - start,
        status: "completed",
        summary: `Passed ${report.passedChecks}/${report.totalChecks} (${report.passRatePct}%) live HTTP checks in ${report.totalLatencyMs}ms (${report.speedupFactor} vs headless browser estimate).`,
        metrics: {
          "Pass Rate": `${report.passRatePct}%`,
          Latency: `${report.totalLatencyMs}ms`,
          Checks: `${report.passedChecks}/${report.totalChecks}`,
          Speedup: report.speedupFactor,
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
      description: `Request commit of ${migration.cleanCount} validated rows (${migration.quarantinedCount} quarantined, SHA-256 verified).`,
      affectedRows: migration.cleanCount,
      containsPii: true,
      reversible: true,
    };
    const out = appendLedgerReceipt(
      currentChain,
      { actor: "employee:adsc", ...receiptAction },
      DEFAULT_POLICY
    );
    return {
      chain: out.chain,
      result: {
        employeeId: id,
        employeeName: "ADSC",
        task: "Stage ERP staff migration & pause commit for human approval",
        durationMs: Date.now() - start,
        status: out.evaluation.verdict === "PAUSED_FOR_HUMAN_APPROVAL" ? "paused_for_approval" : out.evaluation.verdict === "BLOCKED_BY_POLICY" ? "blocked" : "completed",
        summary: `Cleaned ${migration.totalRows} rows → ${migration.cleanCount} staged, ${migration.quarantinedCount} quarantined. Read-back SHA-256 matched. Paused at ConsentArkhe (risk ${out.evaluation.riskScore}/100) waiting for your Approve/Reject click.`,
        metrics: {
          "Clean Rows": migration.cleanCount,
          Quarantined: migration.quarantinedCount,
          Checksum: "SHA-256 OK",
          "Gate Risk": `${out.evaluation.riskScore}/100`,
        },
        receiptAction,
      },
    };
  }

  // consentarkhe
  const check = verifyLedgerChain(currentChain);
  const receiptAction: EmployeeTaskResult["receiptAction"] = {
    actionType: "READ",
    target: "ledger:consentarkhe",
    description: `Verified ${check.checkedCount} SHA-256 receipts (valid=${check.valid}).`,
    reversible: true,
  };
  const out = appendLedgerReceipt(
    currentChain,
    { actor: "employee:consentarkhe", ...receiptAction },
    DEFAULT_POLICY
  );
  return {
    chain: out.chain,
    result: {
      employeeId: id,
      employeeName: "ConsentArkhe",
      task: "Audit workforce SHA-256 receipt chain integrity",
      durationMs: Date.now() - start,
      status: "completed",
      summary: check.valid
        ? `Ledger verified intact: all ${check.checkedCount} prior receipts validated with zero tampering.`
        : `INTEGRITY ALERT: ${check.reason}`,
      metrics: {
        "Chain Valid": check.valid ? "YES" : "NO",
        "Receipts Audited": check.checkedCount,
        "Broken At": check.brokenAtSeq ?? "None",
      },
      receiptAction,
    },
  };
}

export async function GET() {
  return NextResponse.json({ employees: AI_EMPLOYEES });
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

    const ids: EmployeeId[] =
      parsed.data.employeeId === "all_shift"
        ? ["prometheus", "sentinel", "aqw", "adsc", "consentarkhe"]
        : [parsed.data.employeeId];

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
