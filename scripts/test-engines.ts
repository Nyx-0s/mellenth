import assert from "node:assert/strict";
import { PROMETHEUS_SCENARIOS, analyzeSignalStream } from "../src/lib/engines/prometheus";
import {
  DEFAULT_POLICY,
  appendLedgerReceipt,
  buildSeedLedger,
  verifyLedgerChain,
} from "../src/lib/engines/consentarkhe";
import { ADSC_SAMPLES, runAdscPipeline } from "../src/lib/engines/adsc";
import { runAqwSuite } from "../src/lib/engines/aqw";

async function main() {
  // 1. Prometheus tests
  const cascade = analyzeSignalStream(PROMETHEUS_SCENARIOS.credential_cascade.events);
  const baseline = analyzeSignalStream(PROMETHEUS_SCENARIOS.healthy_baseline.events);
  assert.ok(cascade.globalRiskScore > baseline.globalRiskScore, "Cascade risk should exceed baseline");
  assert.ok(cascade.counterfactuals.length >= 1, "Should generate counterfactual gate mitigation");
  assert.ok(cascade.nodes.length >= 3 && cascade.edges.length >= 2, "Graph should contain nodes and edges");
  console.log("PASS Prometheus:", cascade.preBreachStage, `risk=${cascade.globalRiskScore}`, `baseline=${baseline.globalRiskScore}`);

  // 2. ConsentArkhe tests
  const seed = buildSeedLedger();
  assert.equal(verifyLedgerChain(seed).valid, true, "Seed ledger must verify valid");
  const readOut = appendLedgerReceipt(
    seed,
    { actor: "agent:qa", actionType: "READ", target: "/api/health", description: "Health check", reversible: true },
    DEFAULT_POLICY
  );
  assert.equal(readOut.evaluation.verdict, "AUTO_ALLOWED", "READ should auto-allow");
  const delOut = appendLedgerReceipt(
    readOut.chain,
    { actor: "agent:rogue", actionType: "DELETE", target: "store:audit_trail", description: "Drop logs", reversible: false },
    DEFAULT_POLICY
  );
  assert.equal(delOut.evaluation.verdict, "BLOCKED_BY_POLICY", "DELETE audit_trail must block");
  const tampered = delOut.chain.map((r, i) => (i === 1 ? { ...r, actor: "evil" } : r));
  assert.equal(verifyLedgerChain(tampered).valid, false, "Tampered ledger MUST fail verification");
  console.log("PASS ConsentArkhe: valid chain, auto-allow READ, hard-block DELETE audit_trail, tamper detected");

  // 3. ADSC tests
  const staff = runAdscPipeline(ADSC_SAMPLES.staff_directory.csv, "staff_directory");
  assert.equal(staff.totalRows, 7);
  assert.equal(staff.cleanCount, 4);
  assert.equal(staff.quarantinedCount, 3);
  assert.equal(staff.reconciliation.readBackMatched, true);
  assert.equal(staff.normalizedFieldsCount > 0, true);
  console.log("PASS ADSC:", `${staff.cleanCount} clean / ${staff.quarantinedCount} quarantined / checksum ok`);

  // 4. AQW SSRF test
  const ssrf = await runAqwSuite("SSRF Guard Test", [
    { id: "ssrf", name: "Block Metadata", url: "http://169.254.169.254/latest/meta-data/", expectedStatus: 200, maxLatencyMs: 500 },
  ]);
  assert.equal(ssrf.passedChecks, 0, "SSRF target must be blocked");
  assert.match(ssrf.results[0].error ?? "", /Blocked/, "Should report blocked SSRF target");
  console.log("PASS AQW: SSRF metadata IP blocked cleanly");
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
