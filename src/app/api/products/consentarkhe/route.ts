import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEFAULT_POLICY,
  appendLedgerReceipt,
  buildSeedLedger,
  computeReceiptHash,
  verifyLedgerChain,
  type LedgerReceipt,
} from "@/lib/engines/consentarkhe";

const actionTypes = [
  "READ",
  "WRITE",
  "DELETE",
  "BULK_IMPORT",
  "BILLING_CHANGE",
  "EXTERNAL_SEND",
  "PRIVILEGE_GRANT",
] as const;

const receiptSchema = z.object({
  seq: z.number().int().positive(),
  id: z.string(),
  timestamp: z.string(),
  actor: z.string(),
  actionType: z.enum(actionTypes),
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

const requestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("propose"),
    chain: z.array(receiptSchema).max(100),
    proposal: z.object({
      actor: z.string().min(2).max(80),
      actionType: z.enum(actionTypes),
      target: z.string().min(1).max(120),
      description: z.string().min(2).max(240),
      affectedRows: z.number().min(0).max(100000).optional(),
      containsPii: z.boolean().optional(),
      reversible: z.boolean().optional(),
      amountUsd: z.number().min(0).max(10_000_000).optional(),
    }),
  }),
  z.object({
    mode: z.literal("decide"),
    chain: z.array(receiptSchema).min(1).max(100),
    seq: z.number().int().positive(),
    decision: z.enum(["approved", "rejected"]),
    reviewer: z.string().min(2).max(120),
    decisionNote: z.string().max(240).optional(),
  }),
  z.object({
    mode: z.literal("verify"),
    chain: z.array(receiptSchema).max(100),
  }),
]);

export async function GET() {
  const chain = buildSeedLedger();
  const verification = verifyLedgerChain(chain);
  return NextResponse.json({ policy: DEFAULT_POLICY, chain, verification });
}

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid ConsentArkhe request." },
        { status: 400 }
      );
    }

    if (parsed.data.mode === "verify") {
      return NextResponse.json({
        verification: verifyLedgerChain(parsed.data.chain as LedgerReceipt[]),
      });
    }

    if (parsed.data.mode === "propose") {
      const out = appendLedgerReceipt(
        parsed.data.chain as LedgerReceipt[],
        parsed.data.proposal,
        DEFAULT_POLICY
      );
      return NextResponse.json({
        evaluation: out.evaluation,
        receipt: out.receipt,
        chain: out.chain,
        verification: verifyLedgerChain(out.chain),
      });
    }

    // Re-sign from the decided entry onward so operator decisions preserve chain integrity
    const decisionData = parsed.data;
    const chain: LedgerReceipt[] = [...(decisionData.chain as LedgerReceipt[])];
    const targetIdx = chain.findIndex((r) => r.seq === decisionData.seq);
    if (targetIdx === -1) {
      return NextResponse.json({ error: "Receipt not found in ledger." }, { status: 404 });
    }
    if (chain[targetIdx].decisionStatus !== "pending_human") {
      return NextResponse.json(
        { error: "Only paused human-approval receipts can be decided." },
        { status: 400 }
      );
    }

    for (let i = targetIdx; i < chain.length; i++) {
      const prevHash = i === 0 ? "0".repeat(64) : chain[i - 1].receiptHash;
      const updatedBase = {
        seq: chain[i].seq,
        id: chain[i].id,
        timestamp: chain[i].timestamp,
        actor: chain[i].actor,
        actionType: chain[i].actionType,
        target: chain[i].target,
        description: chain[i].description,
        riskScore: chain[i].riskScore,
        verdict: chain[i].verdict,
        decisionStatus: i === targetIdx ? parsed.data.decision : chain[i].decisionStatus,
        reviewer: i === targetIdx ? parsed.data.reviewer : chain[i].reviewer,
        decisionNote:
          i === targetIdx
            ? parsed.data.decisionNote || `Operator marked ${parsed.data.decision}.`
            : chain[i].decisionNote,
        prevHash,
      };
      chain[i] = {
        ...updatedBase,
        receiptHash: computeReceiptHash(updatedBase),
      };
    }

    return NextResponse.json({
      chain,
      verification: verifyLedgerChain(chain),
    });
  } catch {
    return NextResponse.json({ error: "ConsentArkhe processing error." }, { status: 400 });
  }
}
