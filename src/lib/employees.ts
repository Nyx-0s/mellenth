export type EmployeeId =
  | "prometheus"
  | "sentinel"
  | "aqw"
  | "adsc"
  | "consentarkhe";

export type MissionScenarioId =
  | "all_shift"
  | "board_audit"
  | "erp_cutover";

export interface AiEmployeeProfile {
  id: EmployeeId;
  codename: string;
  callsign: string;
  engineName: string;
  division: string;
  autonomyLevel: "auto_read" | "gated_write" | "governance_only";
  pitch: string;
  mandate: string;
  replaces: string;
  safeActions: string[];
  gatedActions: string[];
  liveDemoLabel: string;
  priceLabel: string;
  hirePackageId: string;
  toolRoute: string;
  badge: string;
  accentHex: string;
}

export interface MissionScenario {
  id: MissionScenarioId;
  label: string;
  tagline: string;
  employees: EmployeeId[];
  cta: string;
}

export const MISSION_SCENARIOS: MissionScenario[] = [
  {
    id: "all_shift",
    label: "Full Morning Briefing",
    tagline:
      "Deploy all five digital hires simultaneously: Vesper hunts pre-breach drift, Warden inspects your public perimeter, Axiom verifies live endpoints, Sable stages a migration and pauses for sign-off, and Arbiter seals every receipt.",
    employees: ["prometheus", "sentinel", "aqw", "adsc", "consentarkhe"],
    cta: "Deploy All 5 Employees",
  },
  {
    id: "board_audit",
    label: "Board Security Audit",
    tagline:
      "Executive-grade external assurance shift: Warden checks public security posture, Axiom verifies uptime and schema contracts in milliseconds, and Arbiter attests the entire audit trail.",
    employees: ["sentinel", "aqw", "consentarkhe"],
    cta: "Run Board Audit Shift",
  },
  {
    id: "erp_cutover",
    label: "Zero-Corruption Cutover",
    tagline:
      "Watch a high-stakes ERP migration run safely: Vesper monitors risk signals, Sable isolates poisoned spreadsheet rows and freezes before committing, and Arbiter waits for your signature.",
    employees: ["prometheus", "adsc", "consentarkhe"],
    cta: "Run ERP Cutover Shift",
  },
];

export const AI_EMPLOYEES: AiEmployeeProfile[] = [
  {
    id: "prometheus",
    codename: "Vesper",
    callsign: "Night-Watch Threat Strategist",
    engineName: "Prometheus",
    division: "Intelligence",
    autonomyLevel: "auto_read",
    pitch: "Sees the attack path before the alert ever fires.",
    mandate:
      "Reads raw event telemetry continuously, constructs a directed causal graph across actors, endpoints, and assets, and pinpoints the exact containment gate that collapses risk before escalation.",
    replaces: "Manual overnight log triage & disconnected alert dashboards",
    safeActions: [
      "Compute Shannon endpoint entropy & burst z-scores",
      "Trace two-hop risk cascades across live JSON telemetry",
      "Simulate exact risk drop of proposed containment gates",
    ],
    gatedActions: [
      "Freeze actor/endpoint traffic at the edge",
      "Activate automated incident containment policy",
    ],
    liveDemoLabel: "Detect a live credential-stuffing cascade & simulate kill-switch ROI.",
    priceLabel: "From $490/mo · Founding Pilot",
    hirePackageId: "founding_pilot",
    toolRoute: "/prometheus",
    badge: "Threat Radar",
    accentHex: "#ff6b4a",
  },
  {
    id: "sentinel",
    codename: "Warden",
    callsign: "Chief Exposure Officer",
    engineName: "Zero-Trust Sentinel",
    division: "Security",
    autonomyLevel: "gated_write",
    pitch: "Knows every exposed crack — never crosses an unauthorized boundary.",
    mandate:
      "Enforces written authorization and live DNS/HTTPS ownership verification before touching any target. Maps DNS, SPF/DMARC/CAA, TLS hygiene, headers, and delivers board-ready A4 PDF briefings.",
    replaces: "Slow, unrepeatable quarterly external surface spreadsheets",
    safeActions: [
      "Audit public edge headers & RFC 9116 security.txt",
      "Generate prioritized deterministic remediation playbooks",
      "Produce executive A4 PDF security briefings with scope proof",
    ],
    gatedActions: [
      "Deep external scans locked until ownership token + written auth are recorded",
      "Exposed service port probes restricted to common allowlist",
    ],
    liveDemoLabel: "Inspect live public edge posture on mellenth.tech & draft a fix plan.",
    priceLabel: "₹9,999 Snapshot · ₹15,000/mo",
    hirePackageId: "snapshot",
    toolRoute: "/sentinel",
    badge: "Zero-Trust Perimeter",
    accentHex: "#38bdf8",
  },
  {
    id: "aqw",
    codename: "Axiom",
    callsign: "Principal Release Auditor",
    engineName: "AQW",
    division: "Verification",
    autonomyLevel: "auto_read",
    pitch: "Proves production health as a fact in milliseconds.",
    mandate:
      "Skips fragile selector click-loops for daily verification. Fires direct-HTTP contract suites against live APIs, validating status codes, JSON schemas, security headers, and strict millisecond latency budgets.",
    replaces: "Brittle, slow browser regression scripts that break on CSS tweaks",
    safeActions: [
      "Execute SSRF-guarded direct-HTTP contract assertions",
      "Enforce latency SLA budgets per endpoint in milliseconds",
      "Verify JSON catalog, disclosure, and availability contracts",
    ],
    gatedActions: [
      "Trigger destructive POST/PUT/DELETE smoke tests against live systems",
    ],
    liveDemoLabel: "Run a real 5-endpoint live HTTP verification audit against mellenth.tech.",
    priceLabel: "From $490/mo · Founding Pilot",
    hirePackageId: "founding_pilot",
    toolRoute: "/aqw",
    badge: "Contract Proof",
    accentHex: "#34d399",
  },
  {
    id: "adsc",
    codename: "Sable",
    callsign: "Principal Migration Controller",
    engineName: "ADSC",
    division: "Operations",
    autonomyLevel: "gated_write",
    pitch: "Zero bad rows ever touch your production database.",
    mandate:
      "Ingests messy spreadsheets, normalizes fields, quarantines duplicate or schema-invalid rows with repair hints, verifies SHA-256 read-back checksums, and freezes before committing bulk writes.",
    replaces: "Manual VLOOKUP cleanup & silent ERP import corruption",
    safeActions: [
      "Trim, normalize, and validate CSV/JSON schemas deterministically",
      "Quarantine poisoned or duplicate rows with column-level diagnostics",
      "Compute source vs. staged SHA-256 reconciliation checksums",
    ],
    gatedActions: [
      "Commit bulk ERP batches (automatically freezes at Arbiter for human sign-off)",
    ],
    liveDemoLabel: "Clean a live ERP staff batch, isolate 3 bad rows, and freeze for approval.",
    priceLabel: "From $490/mo · Founding Pilot",
    hirePackageId: "founding_pilot",
    toolRoute: "/adsc",
    badge: "Zero Corruption",
    accentHex: "#fbbf24",
  },
  {
    id: "consentarkhe",
    codename: "Arbiter",
    callsign: "Chief Trust & Authority Officer",
    engineName: "ConsentArkhe",
    division: "Governance",
    autonomyLevel: "governance_only",
    pitch: "The constitutional governor every AI employee answers to.",
    mandate:
      "Sits above the entire digital workforce. Safe reads flow invisibly; irreversible writes, bulk mutations, and privileged changes freeze until an authorized human signs a tamper-evident SHA-256 receipt.",
    replaces: "Unlogged Slack 'looks good' approvals & blind AI autonomy",
    safeActions: [
      "Score every proposed employee action against risk policy",
      "Audit full SHA-256 hash-chained receipt ledger for tampering",
      "Preserve non-repudiable reviewer signatures & decision notes",
    ],
    gatedActions: [
      "Hard-deny overrides on audit log deletion or root destructive actions",
    ],
    liveDemoLabel: "Cryptographically audit every receipt signed during this live shift.",
    priceLabel: "Included across every deployment",
    hirePackageId: "growth_workforce",
    toolRoute: "/consentarkhe",
    badge: "Constitutional Gate",
    accentHex: "#e11d2e",
  },
];

export interface EmployeeTaskResult {
  employeeId: EmployeeId;
  employeeName: string;
  callsign: string;
  engineName: string;
  task: string;
  durationMs: number;
  status: "completed" | "paused_for_approval" | "blocked";
  summary: string;
  detailLines: string[];
  metrics: Record<string, string | number>;
  receiptAction: {
    actionType:
      | "READ"
      | "WRITE"
      | "BULK_IMPORT"
      | "DELETE"
      | "EXTERNAL_SEND"
      | "PRIVILEGE_GRANT";
    target: string;
    description: string;
    affectedRows?: number;
    containsPii?: boolean;
    reversible?: boolean;
  };
}
