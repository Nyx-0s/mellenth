import { isIP } from "node:net";

const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

const BLOCKED_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home.arpa",
  ".invalid",
  ".test",
  ".example",
];

const BLOCKED_EXACT = new Set([
  "localhost",
  "metadata.google.internal",
  "instance-data",
]);

export function normalizeDomain(raw: string): string {
  const value = (raw ?? "").trim().toLowerCase().replace(/\.+$/, "");
  if (
    value.includes("://") ||
    value.includes("/") ||
    value.includes("?") ||
    value.includes("#") ||
    value.includes("@")
  ) {
    throw new Error("Enter a bare domain name without protocol, path, or credentials.");
  }
  if (value.includes(":")) {
    throw new Error("Ports are not permitted in domain names.");
  }
  if (value.startsWith("*.")) {
    throw new Error("Wildcard domains are not supported; verify the root domain.");
  }
  return value;
}

export function isValidPublicDomain(raw: string): boolean {
  let domain: string;
  try {
    domain = normalizeDomain(raw);
  } catch {
    return false;
  }
  if (domain.length < 4 || domain.length > 253) return false;
  if (BLOCKED_EXACT.has(domain)) return false;
  if (BLOCKED_SUFFIXES.some((s) => domain.endsWith(s))) return false;
  if (isIP(domain) !== 0) return false;
  return DOMAIN_RE.test(domain);
}

export function isSafePublicIp(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 0) return false;

  if (kind === 4) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return false;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    if (a === 169 && b === 254) return false; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return false; // RFC1918
    if (a === 192 && b === 168) return false; // RFC1918
    if (a >= 224) return false; // multicast & reserved
    return true;
  }

  // IPv6 checks
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::" || lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("ff")) {
    return false;
  }
  if (lower.startsWith("::ffff:")) {
    return isSafePublicIp(lower.slice(7));
  }
  return true;
}

export function isSubdomainOf(candidate: string, rootDomain: string): boolean {
  const c = candidate.trim().toLowerCase().replace(/\.+$/, "");
  const r = rootDomain.trim().toLowerCase().replace(/\.+$/, "");
  return c === r || c.endsWith(`.${r}`);
}

export function computeRiskScore(findings: Array<{ severity: string }>): number {
  const weights: Record<string, number> = {
    critical: 25,
    high: 15,
    medium: 8,
    low: 3,
    info: 0,
  };
  const penalty = findings.reduce((acc, f) => acc + (weights[f.severity] ?? 0), 0);
  return Math.max(0, Math.min(100, 100 - penalty));
}
