export type ScanProfile = "snapshot" | "standard" | "dns_tls";
export type VerificationMethod = "dns_txt" | "http_well_known";

export interface ScannedAsset {
  hostname: string;
  assetType: "root_domain" | "subdomain";
  ipAddresses: string[];
  openPorts: Array<{ port: number; service: string; severity: string; cvss: number }>;
  httpStatus: number | null;
  pageTitle: string | null;
  serverHeader: string | null;
  technologies: string[];
  tlsIssuer: string | null;
  tlsExpiresAt: string | null;
  tlsProtocol: string | null;
  isLive: boolean;
}

export interface ScannedFinding {
  ruleId: string;
  hostname: string;
  title: string;
  category:
    | "dns"
    | "tls"
    | "http_headers"
    | "exposed_service"
    | "subdomain"
    | "disclosure"
    | "email_auth";
  severity: "critical" | "high" | "medium" | "low" | "info";
  cvssScore: number | null;
  summary: string;
  impact: string;
  remediation: string;
  evidence: Record<string, unknown>;
}

export interface VerifyOutcome {
  verified: boolean;
  domain: string;
  method: VerificationMethod;
  detail: string;
  observedValues: string[];
}

export interface ScanOutcome {
  domain: string;
  engineUsed: "python-fastapi" | "nextjs-passive";
  engineVersion: string;
  riskScore: number;
  durationMs: number;
  assets: ScannedAsset[];
  findings: ScannedFinding[];
  rawEvidence: Record<string, unknown>;
}
