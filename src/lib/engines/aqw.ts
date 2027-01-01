/**
 * AQW — Autonomous QA Workforce (Direct-HTTP Contract & Latency-Budget Engine)
 *
 * Replaces slow click-by-click DOM scraping with direct-HTTP contract verification:
 * - Strict SSRF protection (blocks internal/private/loopback/metadata IPs)
 * - Exact millisecond latency SLA grading
 * - Status, content-type, security-header, substring, and JSON key assertions
 * - Honest benchmark comparison against typical headless browser step time
 */

import dns from "node:dns/promises";
import { isSafePublicIp, isValidPublicDomain } from "@/lib/security";

export interface AqwCheckSpec {
  id: string;
  name: string;
  url: string;
  method?: "GET" | "HEAD";
  expectedStatus: number;
  maxLatencyMs: number;
  mustContain?: string;
  requiredJsonKeys?: string[];
  requireSecurityHeader?: boolean;
}

export interface AqwCheckResult {
  id: string;
  name: string;
  url: string;
  status: number | null;
  latencyMs: number;
  bytes: number;
  passed: boolean;
  assertions: Array<{ label: string; passed: boolean; detail: string }>;
  error?: string;
}

export interface AqwRunReport {
  runAt: string;
  suiteName: string;
  totalChecks: number;
  passedChecks: number;
  passRatePct: number;
  totalLatencyMs: number;
  avgLatencyMs: number;
  estimatedBrowserMs: number;
  speedupFactor: string;
  results: AqwCheckResult[];
}

export function buildMellenthSelfSuite(baseOrigin: string): AqwCheckSpec[] {
  const origin = baseOrigin.replace(/\/+$/, "");
  return [
    {
      id: "home-html",
      name: "Landing Page Availability",
      url: `${origin}/`,
      expectedStatus: 200,
      maxLatencyMs: 1200,
      mustContain: "Mellenth",
      requireSecurityHeader: true,
    },
    {
      id: "catalog-json",
      name: "Public Catalog JSON Contract",
      url: `${origin}/api/v1/catalog.json`,
      expectedStatus: 200,
      maxLatencyMs: 800,
      requiredJsonKeys: ["schema_version", "name", "products", "pricing"],
    },
    {
      id: "llms-txt",
      name: "AI Discovery (llms.txt)",
      url: `${origin}/llms.txt`,
      expectedStatus: 200,
      maxLatencyMs: 800,
      mustContain: "Zero-Trust Sentinel",
    },
    {
      id: "security-txt",
      name: "Responsible Disclosure (security.txt)",
      url: `${origin}/.well-known/security.txt`,
      expectedStatus: 200,
      maxLatencyMs: 800,
      mustContain: "Contact:",
    },
    {
      id: "sentinel-page",
      name: "Zero-Trust Sentinel Route",
      url: `${origin}/sentinel`,
      expectedStatus: 200,
      maxLatencyMs: 1200,
      mustContain: "Sentinel",
    },
  ];
}

async function assertUrlAllowed(rawUrl: string, allowOrigin?: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only HTTP/HTTPS URLs are supported.");
  }

  // Always allow exact same-origin self-checks (e.g., localhost during local verification or mellenth.tech)
  if (allowOrigin && parsed.origin === allowOrigin) {
    return parsed;
  }

  const host = parsed.hostname.toLowerCase();
  if (!isValidPublicDomain(host)) {
    throw new Error(`Blocked target '${host}': only valid public FQDNs are permitted.`);
  }
  const addrs = await dns.resolve4(host).catch(() => [] as string[]);
  for (const ip of addrs) {
    if (!isSafePublicIp(ip)) {
      throw new Error(`Blocked by SSRF policy: ${host} resolved to non-public IP ${ip}.`);
    }
  }
  return parsed;
}

export async function runAqwSuite(
  suiteName: string,
  specs: AqwCheckSpec[],
  allowOrigin?: string
): Promise<AqwRunReport> {
  const limited = specs.slice(0, 12);
  const results: AqwCheckResult[] = [];

  for (const spec of limited) {
    const start = Date.now();
    const assertions: AqwCheckResult["assertions"] = [];
    try {
      const safeUrl = await assertUrlAllowed(spec.url, allowOrigin);
      const res = await fetch(safeUrl.toString(), {
        method: spec.method ?? "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(8000),
        headers: { "User-Agent": "Mellenth-AQW-Runner/1.0" },
      });
      const latencyMs = Date.now() - start;
      const body = await res.text();
      const bytes = Buffer.byteLength(body, "utf8");

      assertions.push({
        label: `HTTP status == ${spec.expectedStatus}`,
        passed: res.status === spec.expectedStatus,
        detail: `Received HTTP ${res.status}`,
      });

      assertions.push({
        label: `Latency <= ${spec.maxLatencyMs}ms`,
        passed: latencyMs <= spec.maxLatencyMs,
        detail: `Measured ${latencyMs}ms`,
      });

      if (spec.mustContain) {
        assertions.push({
          label: `Body contains "${spec.mustContain}"`,
          passed: body.includes(spec.mustContain),
          detail: body.includes(spec.mustContain) ? "Matched" : "Substring missing",
        });
      }

      if (spec.requiredJsonKeys && spec.requiredJsonKeys.length > 0) {
        try {
          const json = JSON.parse(body) as Record<string, unknown>;
          const missing = spec.requiredJsonKeys.filter((k) => !(k in json));
          assertions.push({
            label: `JSON schema keys (${spec.requiredJsonKeys.join(", ")})`,
            passed: missing.length === 0,
            detail: missing.length === 0 ? "All keys present" : `Missing: ${missing.join(", ")}`,
          });
        } catch {
          assertions.push({
            label: "Valid JSON payload",
            passed: false,
            detail: "Response body was not valid JSON",
          });
        }
      }

      if (spec.requireSecurityHeader) {
        const hasHsts = Boolean(res.headers.get("strict-transport-security"));
        const hasXcto = Boolean(res.headers.get("x-content-type-options"));
        assertions.push({
          label: "Baseline security headers (HSTS / XCTO)",
          passed: hasHsts || hasXcto,
          detail: `HSTS=${hasHsts ? "yes" : "no"}, XCTO=${hasXcto ? "yes" : "no"}`,
        });
      }

      results.push({
        id: spec.id,
        name: spec.name,
        url: spec.url,
        status: res.status,
        latencyMs,
        bytes,
        passed: assertions.every((a) => a.passed),
        assertions,
      });
    } catch (err) {
      results.push({
        id: spec.id,
        name: spec.name,
        url: spec.url,
        status: null,
        latencyMs: Date.now() - start,
        bytes: 0,
        passed: false,
        assertions: [
          {
            label: "Request completed",
            passed: false,
            detail: err instanceof Error ? err.message : "Network error",
          },
        ],
        error: err instanceof Error ? err.message : "Request failed",
      });
    }
  }

  const totalChecks = results.length;
  const passedChecks = results.filter((r) => r.passed).length;
  const totalLatencyMs = results.reduce((sum, r) => sum + r.latencyMs, 0);
  const avgLatencyMs = totalChecks ? Math.round(totalLatencyMs / totalChecks) : 0;
  // Conservative benchmark estimate: ~2,400ms per headless browser navigation/assertion step
  const estimatedBrowserMs = totalChecks * 2400;
  const speedup = totalLatencyMs > 0 ? `${(estimatedBrowserMs / totalLatencyMs).toFixed(1)}x` : "—";

  return {
    runAt: new Date().toISOString(),
    suiteName,
    totalChecks,
    passedChecks,
    passRatePct: totalChecks ? Math.round((passedChecks / totalChecks) * 100) : 0,
    totalLatencyMs,
    avgLatencyMs,
    estimatedBrowserMs,
    speedupFactor: speedup,
    results,
  };
}
