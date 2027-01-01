export type EmployeeId =
  | "prometheus"
  | "sentinel"
  | "aqw"
  | "adsc"
  | "consentarkhe";

export interface AiEmployeeProfile {
  id: EmployeeId;
  name: string;
  role: string;
  division: string;
  autonomyLevel: "auto_read" | "gated_write" | "governance_only";
  safeActions: string[];
  gatedActions: string[];
  sampleTask: string;
  toolRoute: string;
  badge: string;
}

export const AI_EMPLOYEES: AiEmployeeProfile[] = [
  {
    id: "prometheus",
    name: "Prometheus",
    role: "Threat Radar Analyst",
    division: "Intelligence",
    autonomyLevel: "auto_read",
    safeActions: ["Parse JSON signal streams", "Compute entropy & burst z-scores", "Map causal risk graph"],
    gatedActions: ["Block actor/endpoint at edge", "Trigger ConsentArkhe containment rule"],
    sampleTask: "Analyze Credential Stuffing Cascade stream and recommend containment gates.",
    toolRoute: "/prometheus",
    badge: "Early Warning",
  },
  {
    id: "sentinel",
    name: "Sentinel",
    role: "External Security Officer",
    division: "Security",
    autonomyLevel: "gated_write",
    safeActions: ["Inspect verified domain DNS/TLS/headers", "Check RFC 9116 security.txt", "Generate A4 PDF briefings"],
    gatedActions: ["Active port scans (blocked until DNS/HTTPS verified + written auth)"],
    sampleTask: "Run live non-intrusive posture check on mellenth.tech (public headers & disclosure).",
    toolRoute: "/sentinel",
    badge: "Security",
  },
  {
    id: "aqw",
    name: "AQW",
    role: "QA Reliability Engineer",
    division: "Automation",
    autonomyLevel: "auto_read",
    safeActions: ["Run direct-HTTP contract suites", "Measure ms latency SLAs", "Validate JSON schemas"],
    gatedActions: ["Submit state-changing POST/DELETE test payloads"],
    sampleTask: "Execute live 5-check HTTP contract suite against mellenth.tech endpoints.",
    toolRoute: "/aqw",
    badge: "QA Engine",
  },
  {
    id: "adsc",
    name: "ADSC",
    role: "Data Migration Operator",
    division: "Automation",
    autonomyLevel: "gated_write",
    safeActions: ["Normalize CSV/JSON rows", "Isolate bad/duplicate rows to quarantine", "Compute SHA-256 checksums"],
    gatedActions: ["Bulk ERP commit (>25 rows pauses automatically at ConsentArkhe)"],
    sampleTask: "Stage ERP Staff Directory CSV, quarantine invalid rows, and request commit approval.",
    toolRoute: "/adsc",
    badge: "ERP Staging",
  },
  {
    id: "consentarkhe",
    name: "ConsentArkhe",
    role: "Safety & Policy Gatekeeper",
    division: "Governance",
    autonomyLevel: "governance_only",
    safeActions: ["Evaluate policy risk scores", "Verify SHA-256 audit chain integrity", "Freeze irreversible writes"],
    gatedActions: ["Override hard-blocked policies (prohibited for all AI employees)"],
    sampleTask: "Audit the workforce SHA-256 receipt ledger and report tamper-integrity status.",
    toolRoute: "/consentarkhe",
    badge: "Safety Switch",
  },
];

export interface EmployeeTaskResult {
  employeeId: EmployeeId;
  employeeName: string;
  task: string;
  durationMs: number;
  status: "completed" | "paused_for_approval" | "blocked";
  summary: string;
  metrics: Record<string, string | number>;
  receiptAction: {
    actionType: "READ" | "WRITE" | "BULK_IMPORT" | "DELETE" | "EXTERNAL_SEND" | "PRIVILEGE_GRANT";
    target: string;
    description: string;
    affectedRows?: number;
    containsPii?: boolean;
    reversible?: boolean;
  };
}
