import dns from "node:dns/promises";
import tls from "node:tls";
import {
  computeRiskScore,
  isSafePublicIp,
  isSubdomainOf,
  isValidPublicDomain,
  normalizeDomain,
} from "@/lib/security";
import type {
  ScannedAsset,
  ScannedFinding,
  ScanOutcome,
  ScanProfile,
  VerificationMethod,
  VerifyOutcome,
} from "./types";

const MAX_SUBDOMAINS = 10;

async function safeResolveIps(hostname: string): Promise<string[]> {
  if (!isValidPublicDomain(hostname)) return [];
  const ips = new Set<string>();
  try {
    const v4 = await dns.resolve4(hostname);
    for (const ip of v4) {
      if (!isSafePublicIp(ip)) {
        throw new Error(`Host ${hostname} resolves to non-public address ${ip}; blocked by SSRF policy.`);
      }
      ips.add(ip);
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("SSRF policy")) throw err;
  }
  try {
    const v6 = await dns.resolve6(hostname);
    for (const ip of v6) {
      if (!isSafePublicIp(ip)) {
        throw new Error(`Host ${hostname} resolves to non-public address ${ip}; blocked by SSRF policy.`);
      }
      ips.add(ip);
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("SSRF policy")) throw err;
  }
  return Array.from(ips).sort();
}

async function safeTxt(hostname: string): Promise<string[]> {
  try {
    const records = await dns.resolveTxt(hostname);
    return records.map((chunks) => chunks.join(""));
  } catch {
    return [];
  }
}

async function safeDnsList<T>(fn: () => Promise<T[]>): Promise<T[]> {
  try {
    return await fn();
  } catch {
    return [];
  }
}

export async function verifyDomainPassive(
  rawDomain: string,
  token: string,
  method: VerificationMethod
): Promise<VerifyOutcome> {
  const domain = normalizeDomain(rawDomain);
  if (!isValidPublicDomain(domain)) {
    return {
      verified: false,
      domain,
      method,
      detail: "Only valid public domain names can be verified.",
      observedValues: [],
    };
  }

  if (method === "dns_txt") {
    const observed: string[] = [];
    for (const target of [`_mellenth-verify.${domain}`, domain]) {
      const vals = await safeTxt(target);
      observed.push(...vals);
      if (vals.some((v) => v.includes(token))) {
        return {
          verified: true,
          domain,
          method,
          detail: `Verified TXT record containing authorization token on ${target}.`,
          observedValues: observed.slice(0, 10),
        };
      }
    }
    return {
      verified: false,
      domain,
      method,
      detail: `Token not found in TXT records for _mellenth-verify.${domain} or ${domain}. DNS propagation may take a few minutes.`,
      observedValues: observed.slice(0, 10),
    };
  }

  // HTTP well-known verification (strict SSRF gate first)
  try {
    const ips = await safeResolveIps(domain);
    if (ips.length === 0) {
      return {
        verified: false,
        domain,
        method,
        detail: "Domain did not resolve to any public IP address.",
        observedValues: [],
      };
    }
    const res = await fetch(`https://${domain}/.well-known/mellenth-verify.txt`, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(7000),
      headers: { "User-Agent": "Mellenth-Sentinel-Verifier/1.0" },
    });
    const text = (await res.text()).slice(0, 512).trim();
    if (res.status === 200 && text.includes(token)) {
      return {
        verified: true,
        domain,
        method,
        detail: `Verified token at https://${domain}/.well-known/mellenth-verify.txt.`,
        observedValues: [`HTTP ${res.status}: matched token`],
      };
    }
    return {
      verified: false,
      domain,
      method,
      detail: `Verification file returned HTTP ${res.status} without the expected token.`,
      observedValues: [`HTTP ${res.status}`],
    };
  } catch (err) {
    return {
      verified: false,
      domain,
      method,
      detail: err instanceof Error ? err.message : "Failed to fetch HTTPS verification file.",
      observedValues: [],
    };
  }
}

interface TlsResult {
  available: boolean;
  protocol: string | null;
  issuer: string | null;
  subject: string | null;
  notAfter: string | null;
  daysRemaining: number | null;
  validChain: boolean;
  error: string | null;
}

async function inspectTls(hostname: string): Promise<TlsResult> {
  const base: TlsResult = {
    available: false,
    protocol: null,
    issuer: null,
    subject: null,
    notAfter: null,
    daysRemaining: null,
    validChain: true,
    error: null,
  };
  try {
    await safeResolveIps(hostname);
  } catch (err) {
    return { ...base, error: err instanceof Error ? err.message : "Blocked host" };
  }

  return new Promise<TlsResult>((resolve) => {
    const socket = tls.connect(
      {
        host: hostname,
        port: 443,
        servername: hostname,
        rejectUnauthorized: true,
        timeout: 6000,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          const protocol = socket.getProtocol() ?? null;
          const issuer =
            typeof cert?.issuer?.O === "string"
              ? cert.issuer.O
              : typeof cert?.issuer?.CN === "string"
              ? cert.issuer.CN
              : null;
          const subject = typeof cert?.subject?.CN === "string" ? cert.subject.CN : null;
          let notAfter: string | null = null;
          let daysRemaining: number | null = null;
          if (cert?.valid_to) {
            const exp = new Date(cert.valid_to);
            if (!Number.isNaN(exp.getTime())) {
              notAfter = exp.toISOString();
              daysRemaining = Math.floor((exp.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
            }
          }
          socket.end();
          resolve({
            available: true,
            protocol,
            issuer,
            subject,
            notAfter,
            daysRemaining,
            validChain: socket.authorized,
            error: socket.authorizationError ? String(socket.authorizationError) : null,
          });
        } catch (err) {
          socket.destroy();
          resolve({ ...base, error: err instanceof Error ? err.message : "TLS inspection error" });
        }
      }
    );
    socket.on("timeout", () => {
      socket.destroy();
      resolve({ ...base, error: "TLS handshake timed out" });
    });
    socket.on("error", (err) => {
      const certErr = /CERT|UNABLE_TO_VERIFY|SELF_SIGNED|HOSTNAME/i.test(err.message);
      socket.destroy();
      resolve({
        ...base,
        available: certErr,
        validChain: !certErr,
        error: err.message,
      });
    });
  });
}

interface HttpProbeResult {
  isLive: boolean;
  url: string | null;
  statusCode: number | null;
  title: string | null;
  server: string | null;
  poweredBy: string | null;
  headers: Record<string, string>;
  securityTxt: boolean;
  technologies: string[];
}

async function probeHttp(hostname: string): Promise<HttpProbeResult> {
  const result: HttpProbeResult = {
    isLive: false,
    url: null,
    statusCode: null,
    title: null,
    server: null,
    poweredBy: null,
    headers: {},
    securityTxt: false,
    technologies: [],
  };

  try {
    const ips = await safeResolveIps(hostname);
    if (ips.length === 0) return result;
  } catch {
    return result;
  }

  for (const scheme of ["https", "http"] as const) {
    try {
      const res = await fetch(`${scheme}://${hostname}/`, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(7000),
        headers: { "User-Agent": "Mellenth-Sentinel/1.0 (authorized-assessment)" },
      });
      result.isLive = true;
      result.url = res.url;
      result.statusCode = res.status;

      const wanted = [
        "strict-transport-security",
        "content-security-policy",
        "x-frame-options",
        "x-content-type-options",
        "referrer-policy",
        "permissions-policy",
        "server",
        "x-powered-by",
      ];
      for (const h of wanted) {
        const val = res.headers.get(h);
        if (val) result.headers[h] = val;
      }
      result.server = res.headers.get("server");
      result.poweredBy = res.headers.get("x-powered-by");

      const body = (await res.text()).slice(0, 16384);
      const titleMatch = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (titleMatch?.[1]) {
        result.title = titleMatch[1].replace(/\s+/g, " ").trim().slice(0, 180);
      }

      const techs = new Set<string>();
      if (result.server) techs.add(result.server.split("/")[0].slice(0, 40));
      if (result.poweredBy) techs.add(result.poweredBy.split("/")[0].slice(0, 40));
      if (res.headers.get("x-vercel-id")) techs.add("Vercel");
      if (res.headers.get("cf-ray")) techs.add("Cloudflare");
      if (body.includes("/_next/") || body.includes("__NEXT_DATA__")) techs.add("Next.js");
      result.technologies = Array.from(techs).sort();

      if (scheme === "https") {
        try {
          const st = await fetch(`https://${hostname}/.well-known/security.txt`, {
            method: "GET",
            signal: AbortSignal.timeout(5000),
            headers: { "User-Agent": "Mellenth-Sentinel/1.0" },
          });
          if (st.status === 200) {
            const stText = (await st.text()).toLowerCase();
            result.securityTxt = stText.includes("contact:");
          }
        } catch {
          // ignore
        }
      }
      break;
    } catch {
      continue;
    }
  }
  return result;
}

async function discoverSubdomainsCt(domain: string): Promise<string[]> {
  try {
    const res = await fetch(`https://crt.sh/?q=%25.${encodeURIComponent(domain)}&output=json`, {
      signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": "Mellenth-Sentinel/1.0" },
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{ name_value?: string }>;
    const found = new Set<string>();
    for (const row of rows.slice(0, 250)) {
      const names = String(row.name_value ?? "").split(/\r?\n/);
      for (const raw of names) {
        const name = raw.trim().toLowerCase().replace(/^\*\./, "").replace(/\.+$/, "");
        if (name === domain) continue;
        if (isSubdomainOf(name, domain) && isValidPublicDomain(name)) {
          found.add(name);
        }
      }
    }
    return Array.from(found).sort().slice(0, MAX_SUBDOMAINS);
  } catch {
    return [];
  }
}

export async function runPassiveScan(
  rawDomain: string,
  profile: ScanProfile = "standard"
): Promise<ScanOutcome> {
  const started = Date.now();
  const domain = normalizeDomain(rawDomain);
  if (!isValidPublicDomain(domain)) {
    throw new Error("Refusing scan: invalid or non-public domain.");
  }

  const rootIps = await safeResolveIps(domain);
  const [mx, ns, txt, cname, caa, dmarc, rootTls, rootHttp] = await Promise.all([
    safeDnsList(() => dns.resolveMx(domain)).then((r) => r.map((x) => `${x.priority} ${x.exchange}`)),
    safeDnsList(() => dns.resolveNs(domain)),
    safeTxt(domain),
    safeDnsList(() => dns.resolveCname(domain)),
    safeDnsList(() => dns.resolveCaa(domain)).then((r) =>
      r.map((x) => [x.issue, x.issuewild, x.iodef].filter(Boolean).join(" "))
    ),
    safeTxt(`_dmarc.${domain}`),
    inspectTls(domain),
    probeHttp(domain),
  ]);

  const assets: ScannedAsset[] = [
    {
      hostname: domain,
      assetType: "root_domain",
      ipAddresses: rootIps,
      openPorts: [],
      httpStatus: rootHttp.statusCode,
      pageTitle: rootHttp.title,
      serverHeader: rootHttp.server,
      technologies: rootHttp.technologies,
      tlsIssuer: rootTls.issuer,
      tlsExpiresAt: rootTls.notAfter,
      tlsProtocol: rootTls.protocol,
      isLive: rootHttp.isLive || rootIps.length > 0,
    },
  ];

  const findings: ScannedFinding[] = [];

  // Email auth & DNS checks
  const spfRecords = txt.filter((t) => t.toLowerCase().startsWith("v=spf1"));
  const dmarcRecords = dmarc.filter((t) => t.toLowerCase().startsWith("v=dmarc1"));

  if (spfRecords.length === 0) {
    findings.push({
      ruleId: "dns-missing-spf",
      hostname: domain,
      title: "Missing SPF Record",
      category: "email_auth",
      severity: "medium",
      cvssScore: 5.3,
      summary: `No TXT SPF record was found for ${domain}.`,
      impact: "Without SPF, attackers can spoof emails claiming to originate from your domain.",
      remediation: "Publish a TXT record at the domain apex specifying authorized mail senders ending with '~all' or '-all'.",
      evidence: { txtRecords: txt.slice(0, 8) },
    });
  } else if (spfRecords.some((r) => r.toLowerCase().includes("+all"))) {
    findings.push({
      ruleId: "dns-permissive-spf",
      hostname: domain,
      title: "Permissive SPF Policy (+all)",
      category: "email_auth",
      severity: "high",
      cvssScore: 7.1,
      summary: `The SPF record for ${domain} includes '+all', allowing any host to send mail.`,
      impact: "Email spoofing protections are effectively bypassed for recipients relying on SPF.",
      remediation: "Replace '+all' with '-all' or '~all' after validating authorized outbound mail servers.",
      evidence: { spfRecords },
    });
  }

  if (dmarcRecords.length === 0) {
    findings.push({
      ruleId: "dns-missing-dmarc",
      hostname: domain,
      title: "Missing DMARC Policy",
      category: "email_auth",
      severity: "medium",
      cvssScore: 5.3,
      summary: `No DMARC TXT record was detected at _dmarc.${domain}.`,
      impact: "Domain impersonation and phishing attacks face weaker enforcement across receiving mail servers.",
      remediation: `Create a TXT record at _dmarc.${domain} starting with 'v=DMARC1; p=none; rua=mailto:security@${domain}' and tighten to quarantine/reject.`,
      evidence: { dmarcRecords: dmarc },
    });
  }

  if (caa.length === 0) {
    findings.push({
      ruleId: "dns-missing-caa",
      hostname: domain,
      title: "Missing CAA DNS Record",
      category: "dns",
      severity: "low",
      cvssScore: 3.1,
      summary: `No Certificate Authority Authorization (CAA) record is published for ${domain}.`,
      impact: "Any publicly trusted certificate authority can issue certificates for this domain.",
      remediation: "Publish CAA records listing only authorized CAs (e.g., letsencrypt.org).",
      evidence: { caaRecords: [] },
    });
  }

  // TLS checks
  if (!rootTls.available) {
    findings.push({
      ruleId: "tls-unavailable",
      hostname: domain,
      title: "HTTPS / TLS Not Available on Port 443",
      category: "tls",
      severity: "high",
      cvssScore: 7.5,
      summary: `Could not establish a TLS handshake with ${domain}:443.`,
      impact: "Traffic to the root domain may be unencrypted or unreachable over HTTPS.",
      remediation: "Enable TLS 1.2+ with a valid CA-issued certificate and redirect HTTP to HTTPS.",
      evidence: { error: rootTls.error },
    });
  } else {
    if (!rootTls.validChain) {
      findings.push({
        ruleId: "tls-invalid-certificate",
        hostname: domain,
        title: "Invalid or Untrusted TLS Certificate",
        category: "tls",
        severity: "critical",
        cvssScore: 9.1,
        summary: `TLS certificate verification failed for ${domain}.`,
        impact: "Browsers show security warnings and connections are exposed to interception.",
        remediation: "Reissue a valid certificate covering all hostnames with a complete intermediate chain.",
        evidence: { error: rootTls.error },
      });
    }
    if (rootTls.protocol && ["TLSv1", "TLSv1.1", "SSLv3"].includes(rootTls.protocol)) {
      findings.push({
        ruleId: "tls-deprecated-protocol",
        hostname: domain,
        title: `Deprecated TLS Protocol (${rootTls.protocol})`,
        category: "tls",
        severity: "high",
        cvssScore: 7.4,
        summary: `${domain} negotiated deprecated protocol ${rootTls.protocol}.`,
        impact: "Legacy protocols have known weaknesses and fail modern compliance baselines.",
        remediation: "Disable SSLv3, TLS 1.0, and TLS 1.1; enforce TLS 1.2 and TLS 1.3.",
        evidence: { protocol: rootTls.protocol },
      });
    }
    if (rootTls.daysRemaining !== null && rootTls.daysRemaining < 0) {
      findings.push({
        ruleId: "tls-expired-cert",
        hostname: domain,
        title: "TLS Certificate Expired",
        category: "tls",
        severity: "critical",
        cvssScore: 9.0,
        summary: `TLS certificate expired ${Math.abs(rootTls.daysRemaining)} day(s) ago.`,
        impact: "Browsers block access and API clients fail TLS validation.",
        remediation: "Renew the certificate immediately and enable automated ACME renewal.",
        evidence: { notAfter: rootTls.notAfter, daysRemaining: rootTls.daysRemaining },
      });
    } else if (rootTls.daysRemaining !== null && rootTls.daysRemaining < 21) {
      findings.push({
        ruleId: "tls-expiring-soon",
        hostname: domain,
        title: "TLS Certificate Expiring Soon",
        category: "tls",
        severity: "medium",
        cvssScore: 5.0,
        summary: `TLS certificate expires in ${rootTls.daysRemaining} day(s).`,
        impact: "Failed renewal could cause downtime and trust errors.",
        remediation: "Verify automated renewal and rotate the certificate before expiry.",
        evidence: { notAfter: rootTls.notAfter, daysRemaining: rootTls.daysRemaining },
      });
    }
  }

  // HTTP security header checks
  if (rootHttp.isLive) {
    const h = rootHttp.headers;
    const checks: Array<[string, string, string, ScannedFinding["severity"], number, string]> = [
      ["hdr-missing-hsts", "strict-transport-security", "Missing HSTS Header", "medium", 5.4, "Add 'Strict-Transport-Security: max-age=31536000; includeSubDomains'."],
      ["hdr-missing-csp", "content-security-policy", "Missing Content-Security-Policy Header", "medium", 5.3, "Deploy a strict Content-Security-Policy restricting script, object, and frame sources."],
      ["hdr-missing-xfo", "x-frame-options", "Missing Clickjacking Protection (X-Frame-Options)", "low", 3.8, "Set 'X-Frame-Options: DENY' or CSP 'frame-ancestors none'."],
      ["hdr-missing-xcto", "x-content-type-options", "Missing X-Content-Type-Options Header", "low", 3.1, "Set 'X-Content-Type-Options: nosniff'."],
      ["hdr-missing-referrer", "referrer-policy", "Missing Referrer-Policy Header", "low", 2.6, "Set 'Referrer-Policy: strict-origin-when-cross-origin'."],
    ];
    for (const [ruleId, key, title, severity, cvssScore, remediation] of checks) {
      if (!h[key]) {
        findings.push({
          ruleId,
          hostname: domain,
          title,
          category: "http_headers",
          severity,
          cvssScore,
          summary: `The HTTP response from ${rootHttp.url} omitted the '${key}' security header.`,
          impact: "Reduced browser-side defense-in-depth against downgrade, XSS, framing, or referrer leakage.",
          remediation,
          evidence: { url: rootHttp.url, observedHeaders: h },
        });
      }
    }

    if (rootHttp.poweredBy) {
      findings.push({
        ruleId: "disclosure-powered-by",
        hostname: domain,
        title: "Technology Stack Disclosed via X-Powered-By",
        category: "disclosure",
        severity: "info",
        cvssScore: 0,
        summary: `Response header X-Powered-By exposes '${rootHttp.poweredBy}'.`,
        impact: "Aids passive fingerprinting of application framework versions.",
        remediation: "Suppress the X-Powered-By header at your application or reverse proxy.",
        evidence: { xPoweredBy: rootHttp.poweredBy },
      });
    }

    if (!rootHttp.securityTxt) {
      findings.push({
        ruleId: "disclosure-missing-security-txt",
        hostname: domain,
        title: "Missing /.well-known/security.txt",
        category: "disclosure",
        severity: "info",
        cvssScore: 0,
        summary: `No valid RFC 9116 security.txt was found at https://${domain}/.well-known/security.txt.`,
        impact: "Researchers lack a standardized channel to report vulnerabilities responsibly.",
        remediation: "Publish /.well-known/security.txt with Contact, Expires, and Policy fields.",
        evidence: { checkedUrl: `https://${domain}/.well-known/security.txt` },
      });
    }
  }

  // Passive CT-log subdomain discovery (strictly scoped to verified domain)
  const subdomains = profile !== "dns_tls" ? await discoverSubdomainsCt(domain) : [];
  for (const sub of subdomains) {
    try {
      const subIps = await safeResolveIps(sub);
      if (subIps.length === 0) continue;
      const subHttp = await probeHttp(sub);
      assets.push({
        hostname: sub,
        assetType: "subdomain",
        ipAddresses: subIps,
        openPorts: [],
        httpStatus: subHttp.statusCode,
        pageTitle: subHttp.title,
        serverHeader: subHttp.server,
        technologies: subHttp.technologies,
        tlsIssuer: null,
        tlsExpiresAt: null,
        tlsProtocol: null,
        isLive: subHttp.isLive || subIps.length > 0,
      });
    } catch {
      continue;
    }
  }

  return {
    domain,
    engineUsed: "nextjs-passive",
    engineVersion: "1.0.0",
    riskScore: computeRiskScore(findings),
    durationMs: Date.now() - started,
    assets,
    findings,
    rawEvidence: {
      dns: { A: rootIps, MX: mx, NS: ns, TXT: txt, CNAME: cname, CAA: caa, DMARC: dmarc },
      tls: rootTls,
      http: rootHttp,
      openPorts: [],
      ctSubdomainsDiscovered: subdomains,
      collectedAt: new Date().toISOString(),
    },
  };
}
