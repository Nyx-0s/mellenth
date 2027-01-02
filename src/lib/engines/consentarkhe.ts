/**
 * ConsentArkhe — Cryptographic Human-in-the-Loop Action Gate & Hash-Chained Audit Ledger
 *
 * Separates safe reversible READ operations from WRITE, DELETE, BULK_IMPORT,
 * BILLING_CHANGE, EXTERNAL_SEND, and PRIVILEGE_GRANT actions.
 * Every verdict and operator approval produces a deterministic SHA-256 hash-chained
 * receipt that can be independently audited for tampering.
 */

import { createHash } from "node:crypto";

export type ActionType =
  | "READ"
  | "WRITE"
  | "DELETE"
  | "BULK_IMPORT"
  | "BILLING_CHANGE"
  | "EXTERNAL_SEND"
  | "PRIVILEGE_GRANT";

export type PolicyVerdict =
  | "AUTO_ALLOWED"
  | "PAUSED_FOR_HUMAN_APPROVAL"
  | "BLOCKED_BY_POLICY";

export interface PolicyConfig {
  autoAllowMaxRisk: number;
  blockMinRisk: number;
  maxBulkRowsWithoutApproval: number;
  requireDualControlForDelete: boolean;
}

export const DEFAULT_POLICY: PolicyConfig = {
  autoAllowMaxRisk: 25,
  blockMinRisk: 90,
  maxBulkRowsWithoutApproval: 25,
  requireDualControlForDelete: true,
};

export interface ActionProposal {
  actor: string;
  actionType: ActionType;
  target: string;
  description: string;
  affectedRows?: number;
  containsPii?: boolean;
  reversible?: boolean;
  amountUsd?: number;
}

export interface PolicyEvaluation {
  riskScore: number;
  verdict: PolicyVerdict;
  reasons: string[];
  requiredApprovers: number;
  controls: string[];
}

export interface LedgerReceipt {
  seq: number;
  id: string;
  timestamp: string;
  actor: string;
  actionType: ActionType;
  target: string;
  description: string;
  riskScore: number;
  verdict: PolicyVerdict;
  decisionStatus: "auto_approved" | "pending_human" | "approved" | "rejected" | "blocked";
  reviewer?: string;
  decisionNote?: string;
  prevHash: string;
  receiptHash: string;
}

export function computeReceiptHash(entry: Omit<LedgerReceipt, "receiptHash">): string {
  const canonical = JSON.stringify({
    seq: entry.seq,
    id: entry.id,
    timestamp: entry.timestamp,
    actor: entry.actor,
    actionType: entry.actionType,
    target: entry.target,
    description: entry.description,
    riskScore: entry.riskScore,
    verdict: entry.verdict,
    decisionStatus: entry.decisionStatus,
    reviewer: entry.reviewer ?? "",
    decisionNote: entry.decisionNote ?? "",
    prevHash: entry.prevHash,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

export function evaluateActionPolicy(
  proposal: ActionProposal,
  policy: PolicyConfig = DEFAULT_POLICY
): PolicyEvaluation {
  const baseByType: Record<ActionType, number> = {
    READ: 8,
    WRITE: 42,
    EXTERNAL_SEND: 58,
    BULK_IMPORT: 62,
    BILLING_CHANGE: 70,
    PRIVILEGE_GRANT: 78,
    DELETE: 82,
  };

  let risk = baseByType[proposal.actionType] ?? 50;
  const reasons: string[] = [];
  const controls: string[] = [];

  if (proposal.actionType === "READ") {
    reasons.push("Read-only operation classified as low baseline risk.");
  } else {
    reasons.push(`${proposal.actionType} mutates state or crosses a trust boundary.`);
  }

  if (proposal.reversible === false) {
    risk += 16;
    reasons.push("Action marked irreversible (+16 risk).");
    controls.push("Snapshot backup verification required");
  }

  if (proposal.containsPii) {
    risk += 14;
    reasons.push("Target payload includes PII / sensitive data (+14 risk).");
    controls.push("PII redaction & purpose-limitation tag");
  }

  const rows = Number(proposal.affectedRows ?? 0);
  if (rows > policy.maxBulkRowsWithoutApproval) {
    risk += Math.min(20, Math.round(rows / 25));
    reasons.push(
      `Batch size (${rows} rows) exceeds autonomous limit (${policy.maxBulkRowsWithoutApproval}).`
    );
    controls.push("Quarantine dry-run diff via ADSC");
  }

  if ((proposal.amountUsd ?? 0) >= 1000) {
    risk += 18;
    reasons.push(`Financial impact ($${proposal.amountUsd}) requires executive approval.`);
    controls.push("Finance approver sign-off");
  }

  if (/audit|log|backup|root|prod_db/.test(proposal.target.toLowerCase()) && proposal.actionType === "DELETE") {
    risk = Math.max(risk, 95);
    reasons.push("Deleting audit logs, backups, or root production data is prohibited.");
  }

  risk = Math.max(0, Math.min(100, risk));

  let verdict: PolicyVerdict;
  let requiredApprovers = 0;

  if (risk >= policy.blockMinRisk) {
    verdict = "BLOCKED_BY_POLICY";
    controls.push("Hard policy deny — override prohibited for autonomous agents");
  } else if (risk <= policy.autoAllowMaxRisk && proposal.actionType === "READ") {
    verdict = "AUTO_ALLOWED";
  } else {
    verdict = "PAUSED_FOR_HUMAN_APPROVAL";
    requiredApprovers =
      proposal.actionType === "DELETE" && policy.requireDualControlForDelete ? 2 : 1;
    controls.push(
      requiredApprovers === 2
        ? "Dual-control sign-off (2 operators)"
        : "Single-operator cryptographic receipt"
    );
  }

  return { riskScore: risk, verdict, reasons, requiredApprovers, controls };
}

export function appendLedgerReceipt(
  chain: LedgerReceipt[],
  proposal: ActionProposal,
  policy: PolicyConfig = DEFAULT_POLICY,
  overrides?: {
    decisionStatus?: LedgerReceipt["decisionStatus"];
    reviewer?: string;
    decisionNote?: string;
  }
): { evaluation: PolicyEvaluation; receipt: LedgerReceipt; chain: LedgerReceipt[] } {
  const evaluation = evaluateActionPolicy(proposal, policy);
  const prevHash = chain.length > 0 ? chain[chain.length - 1].receiptHash : "0".repeat(64);
  const seq = chain.length + 1;
  const id = `ark-${seq.toString().padStart(4, "0")}-${createHash("sha256")
    .update(`${proposal.actor}:${proposal.target}:${Date.now()}:${seq}`)
    .digest("hex")
    .slice(0, 6)}`;

  const defaultStatus: LedgerReceipt["decisionStatus"] =
    evaluation.verdict === "AUTO_ALLOWED"
      ? "auto_approved"
      : evaluation.verdict === "BLOCKED_BY_POLICY"
      ? "blocked"
      : "pending_human";

  const base: Omit<LedgerReceipt, "receiptHash"> = {
    seq,
    id,
    timestamp: new Date().toISOString(),
    actor: proposal.actor,
    actionType: proposal.actionType,
    target: proposal.target,
    description: proposal.description,
    riskScore: evaluation.riskScore,
    verdict: evaluation.verdict,
    decisionStatus: overrides?.decisionStatus ?? defaultStatus,
    reviewer: overrides?.reviewer,
    decisionNote: overrides?.decisionNote,
    prevHash,
  };

  const receipt: LedgerReceipt = {
    ...base,
    receiptHash: computeReceiptHash(base),
  };

  return {
    evaluation,
    receipt,
    chain: [...chain, receipt],
  };
}

export function verifyLedgerChain(chain: LedgerReceipt[]): {
  valid: boolean;
  checkedCount: number;
  brokenAtSeq: number | null;
  reason: string;
} {
  let expectedPrev = "0".repeat(64);
  for (const entry of chain) {
    if (entry.prevHash !== expectedPrev) {
      return {
        valid: false,
        checkedCount: entry.seq,
        brokenAtSeq: entry.seq,
        reason: `Broken prevHash link at receipt #${entry.seq}.`,
      };
    }
    const { receiptHash, ...rest } = entry;
    const recomputed = computeReceiptHash(rest);
    if (recomputed !== receiptHash) {
      return {
        valid: false,
        checkedCount: entry.seq,
        brokenAtSeq: entry.seq,
        reason: `Hash mismatch at receipt #${entry.seq} — payload was altered after signing.`,
      };
    }
    expectedPrev = receiptHash;
  }
  return {
    valid: true,
    checkedCount: chain.length,
    brokenAtSeq: null,
    reason: `All ${chain.length} cryptographic receipts verified intact.`,
  };
}

export function buildSeedLedger(): LedgerReceipt[] {
  let chain: LedgerReceipt[] = [];
  chain = appendLedgerReceipt(
    chain,
    {
      actor: "agent:aqw-runner",
      actionType: "READ",
      target: "/api/v1/catalog.json",
      description: "Verify public catalog contract & latency SLA",
      reversible: true,
    },
    DEFAULT_POLICY
  ).chain;

  chain = appendLedgerReceipt(
    chain,
    {
      actor: "agent:adsc-migrator",
      actionType: "BULK_IMPORT",
      target: "erp:staff_directory",
      description: "Stage 180 cleaned employee rows after quarantine review",
      affectedRows: 180,
      containsPii: true,
      reversible: true,
    },
    DEFAULT_POLICY,
    {
      decisionStatus: "approved",
      reviewer: "ops-lead@mellenth.tech",
      decisionNote: "Verified reconciliation checksum matched before commit.",
    }
  ).chain;

  chain = appendLedgerReceipt(
    chain,
    {
      actor: "ip:185.220.101.4",
      actionType: "DELETE",
      target: "store:audit_trail",
      description: "Attempted deletion of immutable security audit logs",
      reversible: false,
    },
    DEFAULT_POLICY
  ).chain;

  return chain;
}
