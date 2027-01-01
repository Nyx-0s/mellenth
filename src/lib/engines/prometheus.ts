/**
 * Prometheus — Causal Behavioural Early-Warning Graph Engine
 *
 * Converts raw JSON signal streams into a directed causal graph
 * (actor -> endpoint -> resource -> target), computing:
 * - Shannon entropy of action/endpoint dispersion
 * - Time-windowed burst z-scores against stream baseline
 * - Multi-hop risk propagation across connected entities
 * - Pre-breach stage classification
 * - Counterfactual mitigation simulation (exact posture gain if gated via ConsentArkhe)
 */

export interface SignalEvent {
  timestamp: string;
  actor: string;
  action: string;
  endpoint: string;
  resource?: string;
  status?: number;
  bytes?: number;
  ip?: string;
  severityHint?: "low" | "medium" | "high" | "critical";
}

export interface GraphNode {
  id: string;
  label: string;
  kind: "actor" | "endpoint" | "resource";
  riskScore: number;
  eventCount: number;
  anomalous: boolean;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  weight: number;
  failedCount: number;
  actions: string[];
  riskContribution: number;
}

export interface CounterfactualMitigation {
  id: string;
  targetNodeId: string;
  targetLabel: string;
  recommendedGate: string;
  consentAction: "WRITE" | "DELETE" | "BULK_IMPORT" | "EXTERNAL_SEND" | "PRIVILEGE_GRANT";
  currentRisk: number;
  projectedRiskAfterGate: number;
  riskReductionPct: number;
  rationale: string;
}

export interface PrometheusAnalysis {
  analyzedAt: string;
  totalEvents: number;
  globalRiskScore: number;
  preBreachStage:
    | "Baseline"
    | "Drift"
    | "Reconnaissance"
    | "Pre-Breach Escalation"
    | "Critical Containment";
  metrics: {
    endpointEntropy: number;
    failureRatio: number;
    burstZScore: number;
    uniqueActors: number;
    uniqueEndpoints: number;
    egressMb: number;
  };
  nodes: GraphNode[];
  edges: GraphEdge[];
  anomalies: Array<{
    code: string;
    severity: "critical" | "high" | "medium" | "low";
    title: string;
    evidence: string;
  }>;
  counterfactuals: CounterfactualMitigation[];
}

export const PROMETHEUS_SCENARIOS: Record<string, { name: string; description: string; events: SignalEvent[] }> = {
  credential_cascade: {
    name: "Credential Stuffing Cascade",
    description: "Distributed login failures escalating into token refresh and bulk API reads.",
    events: [
      { timestamp: "2027-01-01T05:00:02Z", actor: "ip:185.220.101.4", action: "POST", endpoint: "/api/auth/login", resource: "identity:users", status: 401, bytes: 420 },
      { timestamp: "2027-01-01T05:00:04Z", actor: "ip:185.220.101.4", action: "POST", endpoint: "/api/auth/login", resource: "identity:users", status: 401, bytes: 420 },
      { timestamp: "2027-01-01T05:00:06Z", actor: "ip:185.220.101.4", action: "POST", endpoint: "/api/auth/login", resource: "identity:users", status: 401, bytes: 418 },
      { timestamp: "2027-01-01T05:00:08Z", actor: "ip:185.220.101.4", action: "POST", endpoint: "/api/auth/login", resource: "identity:users", status: 401, bytes: 420 },
      { timestamp: "2027-01-01T05:00:11Z", actor: "ip:185.220.101.4", action: "POST", endpoint: "/api/auth/login", resource: "identity:users", status: 200, bytes: 1280, severityHint: "high" },
      { timestamp: "2027-01-01T05:00:15Z", actor: "ip:185.220.101.4", action: "POST", endpoint: "/api/tokens/issue", resource: "vault:jwt-key", status: 200, bytes: 960, severityHint: "high" },
      { timestamp: "2027-01-01T05:00:19Z", actor: "ip:185.220.101.4", action: "GET", endpoint: "/api/v1/customers/export", resource: "db:customers_pii", status: 200, bytes: 18400000, severityHint: "critical" },
      { timestamp: "2027-01-01T05:00:24Z", actor: "ip:185.220.101.4", action: "DELETE", endpoint: "/api/v1/audit/logs", resource: "store:audit_trail", status: 403, bytes: 310, severityHint: "critical" },
      { timestamp: "2027-01-01T05:01:05Z", actor: "svc:billing-cron", action: "GET", endpoint: "/api/v1/invoices", resource: "db:invoices", status: 200, bytes: 14200 },
      { timestamp: "2027-01-01T05:02:10Z", actor: "svc:health-probe", action: "GET", endpoint: "/api/health", resource: "sys:runtime", status: 200, bytes: 240 },
    ],
  },
  privilege_drift: {
    name: "Privilege Drift & Bulk ERP Export",
    description: "An internal AI agent slowly shifts from safe reads into role escalation and export.",
    events: [
      { timestamp: "2027-01-01T04:10:00Z", actor: "agent:ops-bot-02", action: "GET", endpoint: "/api/erp/employees", resource: "erp:staff", status: 200, bytes: 18400 },
      { timestamp: "2027-01-01T04:14:20Z", actor: "agent:ops-bot-02", action: "GET", endpoint: "/api/erp/payroll/summary", resource: "erp:payroll", status: 200, bytes: 9200 },
      { timestamp: "2027-01-01T04:16:02Z", actor: "agent:ops-bot-02", action: "PATCH", endpoint: "/api/iam/roles/grant", resource: "iam:admin_role", status: 200, bytes: 640, severityHint: "critical" },
      { timestamp: "2027-01-01T04:16:15Z", actor: "agent:ops-bot-02", action: "POST", endpoint: "/api/erp/payroll/export", resource: "erp:payroll", status: 200, bytes: 26500000, severityHint: "critical" },
      { timestamp: "2027-01-01T04:16:40Z", actor: "agent:ops-bot-02", action: "POST", endpoint: "/api/webhooks/external", resource: "ext:unknown-hook", status: 200, bytes: 26500000, severityHint: "critical" },
      { timestamp: "2027-01-01T04:18:00Z", actor: "user:finance-lead", action: "GET", endpoint: "/api/erp/ledger", resource: "erp:ledger", status: 200, bytes: 4200 },
    ],
  },
  healthy_baseline: {
    name: "Healthy Governed Baseline",
    description: "Normal direct-HTTP QA and scheduled read-only health monitoring.",
    events: [
      { timestamp: "2027-01-01T05:00:00Z", actor: "agent:aqw-runner", action: "GET", endpoint: "/api/health", resource: "sys:runtime", status: 200, bytes: 210 },
      { timestamp: "2027-01-01T05:05:00Z", actor: "agent:aqw-runner", action: "GET", endpoint: "/api/v1/catalog.json", resource: "pub:catalog", status: 200, bytes: 2050 },
      { timestamp: "2027-01-01T05:10:00Z", actor: "agent:sentinel-sync", action: "GET", endpoint: "/api/domains", resource: "sec:inventory", status: 200, bytes: 1420 },
      { timestamp: "2027-01-01T05:15:00Z", actor: "user:analyst", action: "GET", endpoint: "/api/findings", resource: "sec:findings", status: 200, bytes: 3800 },
      { timestamp: "2027-01-01T05:20:00Z", actor: "agent:aqw-runner", action: "GET", endpoint: "/llms.txt", resource: "pub:docs", status: 200, bytes: 2210 },
    ],
  },
};

function shannonEntropy(values: string[]): number {
  if (values.length === 0) return 0;
  const freq = new Map<string, number>();
  for (const v of values) freq.set(v, (freq.get(v) ?? 0) + 1);
  let entropy = 0;
  for (const count of freq.values()) {
    const p = count / values.length;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(2));
}

function actionBaseRisk(action: string, endpoint: string, status?: number): number {
  const act = action.toUpperCase();
  const ep = endpoint.toLowerCase();
  let score = 4;
  if (act === "DELETE") score += 32;
  else if (act === "PATCH" || act === "PUT") score += 18;
  else if (act === "POST") score += 10;

  if (/export|dump|backup|bulk/.test(ep)) score += 26;
  if (/role|iam|admin|grant|token|key|secret/.test(ep)) score += 24;
  if (/audit|log/.test(ep) && act !== "GET") score += 30;
  if (/external|webhook/.test(ep)) score += 18;
  if (status === 401 || status === 403) score += 14;
  if (status && status >= 500) score += 12;
  return Math.min(100, score);
}

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

export function analyzeSignalStream(events: SignalEvent[]): PrometheusAnalysis {
  const safeEvents = events.slice(0, 500);
  const nodeMap = new Map<string, GraphNode>();
  const edgeMap = new Map<string, GraphEdge>();

  const ensureNode = (id: string, label: string, kind: GraphNode["kind"]) => {
    let n = nodeMap.get(id);
    if (!n) {
      n = { id, label, kind, riskScore: 0, eventCount: 0, anomalous: false };
      nodeMap.set(id, n);
    }
    return n;
  };

  const ensureEdge = (source: string, target: string) => {
    const id = `${source}->${target}`;
    let e = edgeMap.get(id);
    if (!e) {
      e = { id, source, target, weight: 0, failedCount: 0, actions: [], riskContribution: 0 };
      edgeMap.set(id, e);
    }
    return e;
  };

  let failedEvents = 0;
  let totalBytes = 0;
  const actorSet = new Set<string>();
  const endpointList: string[] = [];
  const minuteBuckets = new Map<string, number>();

  for (const ev of safeEvents) {
    const actor = String(ev.actor || "unknown").slice(0, 64);
    const endpoint = String(ev.endpoint || "/").slice(0, 96);
    const resource = String(ev.resource || `res:${endpoint}`).slice(0, 64);
    const action = String(ev.action || "GET").toUpperCase();
    const isFail = (ev.status ?? 200) >= 400;
    const bytes = Number(ev.bytes ?? 0);

    actorSet.add(actor);
    endpointList.push(endpoint);
    if (isFail) failedEvents += 1;
    totalBytes += Math.max(0, bytes);

    const minute = String(ev.timestamp || "").slice(0, 16) || "bucket";
    minuteBuckets.set(minute, (minuteBuckets.get(minute) ?? 0) + 1);

    let evRisk = actionBaseRisk(action, endpoint, ev.status);
    if (bytes > 5_000_000) evRisk = clamp(evRisk + 28);
    if (ev.severityHint === "critical") evRisk = Math.max(evRisk, 86);
    if (ev.severityHint === "high") evRisk = Math.max(evRisk, 64);

    const aNode = ensureNode(`actor:${actor}`, actor, "actor");
    const eNode = ensureNode(`ep:${endpoint}`, endpoint, "endpoint");
    const rNode = ensureNode(`res:${resource}`, resource, "resource");

    for (const n of [aNode, eNode, rNode]) {
      n.eventCount += 1;
      n.riskScore = clamp(Math.round(Math.max(n.riskScore, evRisk)));
    }

    const ae = ensureEdge(aNode.id, eNode.id);
    ae.weight += 1;
    if (isFail) ae.failedCount += 1;
    if (!ae.actions.includes(action)) ae.actions.push(action);
    ae.riskContribution = Math.max(ae.riskContribution, evRisk);

    const er = ensureEdge(eNode.id, rNode.id);
    er.weight += 1;
    if (isFail) er.failedCount += 1;
    if (!er.actions.includes(action)) er.actions.push(action);
    er.riskContribution = Math.max(er.riskContribution, evRisk);
  }

  // Two-hop risk propagation: actor -> endpoint -> resource
  const edges = Array.from(edgeMap.values());
  for (let pass = 0; pass < 2; pass++) {
    for (const edge of edges) {
      const src = nodeMap.get(edge.source);
      const dst = nodeMap.get(edge.target);
      if (!src || !dst) continue;
      if (src.riskScore > 60) {
        dst.riskScore = clamp(Math.round(Math.max(dst.riskScore, src.riskScore * 0.86)));
      }
      if (edge.failedCount >= 3) {
        src.riskScore = clamp(src.riskScore + 10);
        dst.riskScore = clamp(dst.riskScore + 8);
      }
    }
  }

  const nodes = Array.from(nodeMap.values()).map((n) => ({
    ...n,
    anomalous: n.riskScore >= 55,
  }));

  // Burst z-score across minute buckets
  const bucketCounts = Array.from(minuteBuckets.values());
  const mean = bucketCounts.reduce((a, b) => a + b, 0) / Math.max(1, bucketCounts.length);
  const variance =
    bucketCounts.reduce((acc, c) => acc + (c - mean) ** 2, 0) / Math.max(1, bucketCounts.length);
  const std = Math.sqrt(variance);
  const maxBucket = bucketCounts.length ? Math.max(...bucketCounts) : 0;
  const burstZScore = std > 0 ? Number(((maxBucket - mean) / std).toFixed(2)) : 0;

  const failureRatio = safeEvents.length > 0 ? Number((failedEvents / safeEvents.length).toFixed(2)) : 0;
  const egressMb = Number((totalBytes / (1024 * 1024)).toFixed(2));
  const endpointEntropy = shannonEntropy(endpointList);

  const anomalies: PrometheusAnalysis["anomalies"] = [];
  if (failureRatio >= 0.35 && failedEvents >= 3) {
    anomalies.push({
      code: "PROM-AUTH-BURST",
      severity: "high",
      title: "Elevated authentication / authorization failure ratio",
      evidence: `${failedEvents}/${safeEvents.length} events returned 4xx/5xx (${Math.round(failureRatio * 100)}%).`,
    });
  }
  if (egressMb >= 10) {
    anomalies.push({
      code: "PROM-EGRESS-SPIKE",
      severity: "critical",
      title: "Large outbound payload transfer detected",
      evidence: `${egressMb} MB moved across ${safeEvents.length} signal events.`,
    });
  }
  if (burstZScore >= 1.2) {
    anomalies.push({
      code: "PROM-TEMPORAL-BURST",
      severity: "medium",
      title: "Time-window burst deviates from baseline",
      evidence: `Peak window z-score ${burstZScore} (max ${maxBucket} events/min vs mean ${mean.toFixed(1)}).`,
    });
  }
  const highRiskNodes = nodes.filter((n) => n.riskScore >= 75);
  if (highRiskNodes.length > 0) {
    anomalies.push({
      code: "PROM-CAUSAL-CASCADE",
      severity: "critical",
      title: "Multi-hop risk cascade across sensitive entities",
      evidence: `Propagated risk >= 75 on: ${highRiskNodes.slice(0, 4).map((n) => n.label).join(", ")}.`,
    });
  }

  const maxNodeRisk = nodes.length ? Math.max(...nodes.map((n) => n.riskScore)) : 0;
  const anomalyBonus = anomalies.reduce(
    (sum, a) => sum + (a.severity === "critical" ? 12 : a.severity === "high" ? 8 : 4),
    0
  );
  const globalRiskScore = clamp(Math.round(maxNodeRisk * 0.72 + anomalyBonus * 0.65));

  let preBreachStage: PrometheusAnalysis["preBreachStage"] = "Baseline";
  if (globalRiskScore >= 82) preBreachStage = "Critical Containment";
  else if (globalRiskScore >= 65) preBreachStage = "Pre-Breach Escalation";
  else if (globalRiskScore >= 42) preBreachStage = "Reconnaissance";
  else if (globalRiskScore >= 22) preBreachStage = "Drift";

  // Counterfactual mitigations showing simulated drop if gated at ConsentArkhe
  const counterfactuals: CounterfactualMitigation[] = nodes
    .filter((n) => n.kind === "endpoint" && n.riskScore >= 50)
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 4)
    .map((n, idx) => {
      const ep = n.label.toLowerCase();
      let consentAction: CounterfactualMitigation["consentAction"] = "WRITE";
      if (/export|webhook|external/.test(ep)) consentAction = "EXTERNAL_SEND";
      else if (/delete|audit|log/.test(ep)) consentAction = "DELETE";
      else if (/role|iam|token|grant/.test(ep)) consentAction = "PRIVILEGE_GRANT";
      else if (/bulk|import/.test(ep)) consentAction = "BULK_IMPORT";

      const reduction = consentAction === "DELETE" || consentAction === "PRIVILEGE_GRANT" ? 0.58 : 0.46;
      const projected = Math.max(8, Math.round(globalRiskScore * (1 - reduction)));
      const pct = Math.round(((globalRiskScore - projected) / Math.max(1, globalRiskScore)) * 100);

      return {
        id: `cf-${idx + 1}`,
        targetNodeId: n.id,
        targetLabel: n.label,
        recommendedGate: `Require human ConsentArkhe sign-off on ${consentAction} -> ${n.label}`,
        consentAction,
        currentRisk: globalRiskScore,
        projectedRiskAfterGate: projected,
        riskReductionPct: pct,
        rationale: `Breaks the highest-risk causal hop passing through ${n.label} (node score ${n.riskScore}).`,
      };
    });

  return {
    analyzedAt: new Date().toISOString(),
    totalEvents: safeEvents.length,
    globalRiskScore,
    preBreachStage,
    metrics: {
      endpointEntropy,
      failureRatio,
      burstZScore,
      uniqueActors: actorSet.size,
      uniqueEndpoints: new Set(endpointList).size,
      egressMb,
    },
    nodes: nodes.sort((a, b) => b.riskScore - a.riskScore),
    edges: edges.sort((a, b) => b.riskContribution - a.riskContribution),
    anomalies,
    counterfactuals,
  };
}
