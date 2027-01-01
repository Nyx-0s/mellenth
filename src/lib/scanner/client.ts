import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { runPassiveScan, verifyDomainPassive } from "./passive-engine";
import type {
  ScanOutcome,
  ScanProfile,
  VerificationMethod,
  VerifyOutcome,
} from "./types";

function scannerConfig() {
  const url = process.env.SCANNER_ENGINE_URL?.trim().replace(/\/+$/, "") || "";
  const secret = process.env.SCANNER_API_SECRET?.trim() || "";
  return { url, secret, enabled: Boolean(url && secret) };
}

export function getScannerStatus() {
  const cfg = scannerConfig();
  return {
    mode: cfg.enabled ? "python-fastapi-with-fallback" : "nextjs-passive-builtin",
    pythonConfigured: cfg.enabled,
    pythonUrl: cfg.enabled ? cfg.url : null,
  };
}

export async function verifyDomainOwnership(
  domain: string,
  token: string,
  method: VerificationMethod
): Promise<VerifyOutcome> {
  const cfg = scannerConfig();
  if (cfg.enabled) {
    try {
      const res = await fetch(`${cfg.url}/verify`, {
        method: "POST",
        signal: AbortSignal.timeout(12000),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.secret}`,
        },
        body: JSON.stringify({ domain, token, method }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          verified: boolean;
          domain: string;
          method: VerificationMethod;
          detail: string;
          observed_values: string[];
        };
        return {
          verified: data.verified,
          domain: data.domain,
          method: data.method,
          detail: data.detail,
          observedValues: data.observed_values ?? [],
        };
      }
    } catch {
      // Fall back to passive Node DNS/HTTPS verifier
    }
  }
  return verifyDomainPassive(domain, token, method);
}

export async function executeAndPersistScan(params: {
  scanId: string;
  organizationId: string;
  domainId: string;
  hostname: string;
  verificationToken: string;
  verificationMethod: VerificationMethod;
  authorizedAt: Date;
  profile: ScanProfile;
}): Promise<void> {
  // Hard guard: refuse if not verified or authorized
  if (!params.authorizedAt || !params.verificationToken) {
    await db.scan.update({
      where: { id: params.scanId },
      data: {
        status: "failed",
        errorMessage: "Refused: domain lacks explicit verification and written authorization.",
        completedAt: new Date(),
      },
    });
    return;
  }

  await db.scan.update({
    where: { id: params.scanId },
    data: { status: "running", startedAt: new Date() },
  });

  try {
    let outcome: ScanOutcome | null = null;
    const cfg = scannerConfig();

    if (cfg.enabled) {
      try {
        const res = await fetch(`${cfg.url}/scan`, {
          method: "POST",
          signal: AbortSignal.timeout(45000),
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${cfg.secret}`,
          },
          body: JSON.stringify({
            domain: params.hostname,
            verification_token: params.verificationToken,
            verified: true,
            authorized_at: params.authorizedAt.toISOString(),
            profile: params.profile,
            recheck_verification: false,
            verification_method: params.verificationMethod,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            domain: string;
            engine_version: string;
            risk_score: number;
            duration_ms: number;
            assets: Array<{
              hostname: string;
              asset_type: "root_domain" | "subdomain";
              ip_addresses: string[];
              open_ports: Array<{ port: number; service: string; severity: string; cvss: number }>;
              http_status: number | null;
              page_title: string | null;
              server_header: string | null;
              technologies: string[];
              tls_issuer: string | null;
              tls_expires_at: string | null;
              tls_protocol: string | null;
              is_live: boolean;
            }>;
            findings: Array<{
              rule_id: string;
              hostname: string;
              title: string;
              category: ScanOutcome["findings"][number]["category"];
              severity: ScanOutcome["findings"][number]["severity"];
              cvss_score: number | null;
              summary: string;
              impact: string;
              remediation: string;
              evidence: Record<string, unknown>;
            }>;
            raw_evidence: Record<string, unknown>;
          };
          outcome = {
            domain: data.domain,
            engineUsed: "python-fastapi",
            engineVersion: data.engine_version,
            riskScore: data.risk_score,
            durationMs: data.duration_ms,
            assets: data.assets.map((a) => ({
              hostname: a.hostname,
              assetType: a.asset_type,
              ipAddresses: a.ip_addresses ?? [],
              openPorts: a.open_ports ?? [],
              httpStatus: a.http_status ?? null,
              pageTitle: a.page_title ?? null,
              serverHeader: a.server_header ?? null,
              technologies: a.technologies ?? [],
              tlsIssuer: a.tls_issuer ?? null,
              tlsExpiresAt: a.tls_expires_at ?? null,
              tlsProtocol: a.tls_protocol ?? null,
              isLive: a.is_live,
            })),
            findings: data.findings.map((f) => ({
              ruleId: f.rule_id,
              hostname: f.hostname,
              title: f.title,
              category: f.category,
              severity: f.severity,
              cvssScore: f.cvss_score ?? null,
              summary: f.summary,
              impact: f.impact,
              remediation: f.remediation,
              evidence: f.evidence ?? {},
            })),
            rawEvidence: data.raw_evidence ?? {},
          };
        }
      } catch {
        // Gracefully fall back to built-in passive TS scanner
      }
    }

    if (!outcome) {
      outcome = await runPassiveScan(params.hostname, params.profile);
    }

    const assetMap = new Map<string, string>();
    for (const a of outcome.assets) {
      const saved = await db.asset.upsert({
        where: {
          domainId_hostname: {
            domainId: params.domainId,
            hostname: a.hostname,
          },
        },
        update: {
          ipAddresses: a.ipAddresses as Prisma.InputJsonValue,
          openPorts: a.openPorts as Prisma.InputJsonValue,
          httpStatus: a.httpStatus,
          pageTitle: a.pageTitle,
          serverHeader: a.serverHeader,
          technologies: a.technologies as Prisma.InputJsonValue,
          tlsIssuer: a.tlsIssuer,
          tlsExpiresAt: a.tlsExpiresAt ? new Date(a.tlsExpiresAt) : null,
          tlsProtocol: a.tlsProtocol,
          isLive: a.isLive,
          lastSeenAt: new Date(),
          lastScanId: params.scanId,
        },
        create: {
          organizationId: params.organizationId,
          domainId: params.domainId,
          hostname: a.hostname,
          assetType: a.assetType,
          ipAddresses: a.ipAddresses as Prisma.InputJsonValue,
          openPorts: a.openPorts as Prisma.InputJsonValue,
          httpStatus: a.httpStatus,
          pageTitle: a.pageTitle,
          serverHeader: a.serverHeader,
          technologies: a.technologies as Prisma.InputJsonValue,
          tlsIssuer: a.tlsIssuer,
          tlsExpiresAt: a.tlsExpiresAt ? new Date(a.tlsExpiresAt) : null,
          tlsProtocol: a.tlsProtocol,
          isLive: a.isLive,
          lastScanId: params.scanId,
        },
      });
      assetMap.set(a.hostname, saved.id);
    }

    const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
    const seenFingerprints = new Set<string>();

    for (const f of outcome.findings) {
      counts[f.severity] += 1;
      const fingerprint = createHash("sha256")
        .update(`${params.domainId}:${f.hostname}:${f.ruleId}`)
        .digest("hex")
        .slice(0, 32);
      seenFingerprints.add(fingerprint);

      await db.finding.upsert({
        where: {
          organizationId_fingerprint: {
            organizationId: params.organizationId,
            fingerprint,
          },
        },
        update: {
          scanId: params.scanId,
          assetId: assetMap.get(f.hostname) ?? null,
          title: f.title,
          severity: f.severity,
          cvssScore: f.cvssScore,
          summary: f.summary,
          impact: f.impact,
          remediation: f.remediation,
          evidence: f.evidence as Prisma.InputJsonValue,
          lastDetectedAt: new Date(),
        },
        create: {
          organizationId: params.organizationId,
          domainId: params.domainId,
          scanId: params.scanId,
          assetId: assetMap.get(f.hostname) ?? null,
          ruleId: f.ruleId,
          fingerprint,
          title: f.title,
          category: f.category,
          severity: f.severity,
          cvssScore: f.cvssScore,
          status: "open",
          summary: f.summary,
          impact: f.impact,
          remediation: f.remediation,
          evidence: f.evidence as Prisma.InputJsonValue,
        },
      });
    }

    const completedAt = new Date();
    await db.$transaction([
      db.scan.update({
        where: { id: params.scanId },
        data: {
          status: "completed",
          engineUsed: outcome.engineUsed,
          engineVersion: outcome.engineVersion,
          completedAt,
          durationMs: outcome.durationMs,
          riskScore: outcome.riskScore,
          assetCount: outcome.assets.length,
          criticalCount: counts.critical,
          highCount: counts.high,
          mediumCount: counts.medium,
          lowCount: counts.low,
          infoCount: counts.info,
          rawEvidence: outcome.rawEvidence as Prisma.InputJsonValue,
        },
      }),
      db.domain.update({
        where: { id: params.domainId },
        data: {
          lastScanAt: completedAt,
          riskScore: outcome.riskScore,
        },
      }),
    ]);
  } catch (err) {
    await db.scan.update({
      where: { id: params.scanId },
      data: {
        status: "failed",
        completedAt: new Date(),
        errorMessage: err instanceof Error ? err.message : "Unexpected scan execution error.",
      },
    });
  }
}
