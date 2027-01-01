import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

async function main() {
  const email = "demo@mellenth.tech";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log("Demo seed already present for", email);
    return;
  }

  const org = await prisma.organization.create({
    data: {
      name: "Mellenth Demo Corp",
      slug: "mellenth-demo-corp",
      industry: "B2B SaaS & Cybersecurity",
      website: "https://mellenth.tech",
    },
  });

  const user = await prisma.user.create({
    data: {
      email,
      name: "Aryan Ahlawat",
      passwordHash: hashPassword("SentinelDemo!2027"),
      role: "owner",
      organizationId: org.id,
    },
  });

  await prisma.subscription.create({
    data: {
      organizationId: org.id,
      plan: "continuous_starter",
      status: "active",
      domainLimit: 10,
      scansPerMonth: 120,
      priceInr: 15000,
      billingCycle: "monthly",
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  const authTime = new Date(Date.now() - 18 * 24 * 60 * 60 * 1000);
  const domain = await prisma.domain.create({
    data: {
      organizationId: org.id,
      hostname: "mellenth.tech",
      displayName: "Mellenth Primary Site",
      verificationStatus: "verified",
      verificationMethod: "dns_txt",
      verificationToken: "mellenth-sentinel-verify=demo-verified-record",
      verificationAttempts: 1,
      verifiedAt: authTime,
      authorizedAt: authTime,
      authorizedById: user.id,
      authorizationText: "Authorized owner evaluation record (seeded sample).",
      lastScanAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
      riskScore: 76,
    },
  });

  await prisma.domain.create({
    data: {
      organizationId: org.id,
      hostname: "portal.acme-sample.in",
      displayName: "Customer Portal (Unverified Example)",
      verificationStatus: "pending",
      verificationMethod: "dns_txt",
      verificationToken: "mellenth-sentinel-verify=pending-example-token-91a4",
      authorizationText: "Pending DNS TXT verification — scans blocked until verified.",
      authorizedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      authorizedById: user.id,
    },
  });

  // Historical scans showing posture improvement over time
  const scan1Date = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const scan2Date = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const scan3Date = new Date(Date.now() - 6 * 60 * 60 * 1000);

  await prisma.scan.create({
    data: {
      organizationId: org.id,
      domainId: domain.id,
      triggeredById: user.id,
      status: "completed",
      scanProfile: "snapshot",
      engineUsed: "python-fastapi",
      engineVersion: "1.0.0",
      startedAt: scan1Date,
      completedAt: new Date(scan1Date.getTime() + 4200),
      durationMs: 4200,
      riskScore: 54,
      assetCount: 4,
      criticalCount: 0,
      highCount: 1,
      mediumCount: 3,
      lowCount: 2,
      infoCount: 1,
      rawEvidence: { note: "Initial baseline snapshot (seeded sample)" },
      createdAt: scan1Date,
    },
  });

  await prisma.scan.create({
    data: {
      organizationId: org.id,
      domainId: domain.id,
      triggeredById: user.id,
      status: "completed",
      scanProfile: "standard",
      engineUsed: "python-fastapi",
      engineVersion: "1.0.0",
      startedAt: scan2Date,
      completedAt: new Date(scan2Date.getTime() + 3800),
      durationMs: 3800,
      riskScore: 68,
      assetCount: 5,
      criticalCount: 0,
      highCount: 0,
      mediumCount: 3,
      lowCount: 2,
      infoCount: 1,
      rawEvidence: { note: "Post-remediation re-scan (seeded sample)" },
      createdAt: scan2Date,
    },
  });

  const latestScan = await prisma.scan.create({
    data: {
      organizationId: org.id,
      domainId: domain.id,
      triggeredById: user.id,
      status: "completed",
      scanProfile: "standard",
      engineUsed: "nextjs-passive",
      engineVersion: "1.0.0",
      startedAt: scan3Date,
      completedAt: new Date(scan3Date.getTime() + 3100),
      durationMs: 3100,
      riskScore: 76,
      assetCount: 5,
      criticalCount: 0,
      highCount: 0,
      mediumCount: 2,
      lowCount: 2,
      infoCount: 2,
      rawEvidence: {
        dns: {
          A: ["76.76.21.21"],
          NS: ["ns1.vercel-dns.com", "ns2.vercel-dns.com"],
          MX: ["10 mx.example-mail.in"],
          TXT: ["v=spf1 include:_spf.example-mail.in ~all"],
          CAA: [],
          DMARC: [],
        },
        tls: {
          available: true,
          protocol: "TLSv1.3",
          issuer: "Let's Encrypt",
          daysRemaining: 64,
          validChain: true,
        },
        note: "Seeded sample evidence snapshot. Run a live scan on any verified domain to replace.",
      },
      createdAt: scan3Date,
    },
  });

  const rootAsset = await prisma.asset.create({
    data: {
      organizationId: org.id,
      domainId: domain.id,
      hostname: "mellenth.tech",
      assetType: "root_domain",
      ipAddresses: ["76.76.21.21"],
      openPorts: [
        { port: 80, service: "http", severity: "info", cvss: 0 },
        { port: 443, service: "https", severity: "info", cvss: 0 },
      ],
      httpStatus: 200,
      pageTitle: "Mellenth — Zero-Trust Sentinel",
      serverHeader: "Vercel",
      technologies: ["Next.js", "Vercel"],
      tlsIssuer: "Let's Encrypt",
      tlsProtocol: "TLSv1.3",
      tlsExpiresAt: new Date(Date.now() + 64 * 24 * 60 * 60 * 1000),
      isLive: true,
      lastScanId: latestScan.id,
    },
  });

  const subs = [
    { h: "api.mellenth.tech", code: 200, title: "Sentinel API Gateway", tech: ["FastAPI", "Python"] },
    { h: "app.mellenth.tech", code: 200, title: "Zero-Trust Sentinel Console", tech: ["Next.js", "Vercel"] },
    { h: "docs.mellenth.tech", code: 200, title: "Security & Onboarding Docs", tech: ["Cloudflare"] },
    { h: "status.mellenth.tech", code: 200, title: "Service Status", tech: ["Vercel"] },
  ];

  const assetIds: Record<string, string> = { "mellenth.tech": rootAsset.id };
  for (const s of subs) {
    const a = await prisma.asset.create({
      data: {
        organizationId: org.id,
        domainId: domain.id,
        hostname: s.h,
        assetType: "subdomain",
        ipAddresses: ["76.76.21.21"],
        httpStatus: s.code,
        pageTitle: s.title,
        serverHeader: s.tech[0],
        technologies: s.tech,
        isLive: true,
        lastScanId: latestScan.id,
      },
    });
    assetIds[s.h] = a.id;
  }

  const sampleFindings = [
    {
      ruleId: "dns-missing-dmarc",
      host: "mellenth.tech",
      title: "Missing DMARC Policy",
      category: "email_auth",
      severity: "medium",
      cvss: 5.3,
      status: "open",
      summary: "No DMARC TXT record was detected at _dmarc.mellenth.tech.",
      impact: "Domain impersonation and phishing attempts face weaker enforcement across receiving mail servers.",
      remediation: "Publish _dmarc.mellenth.tech TXT 'v=DMARC1; p=quarantine; rua=mailto:security@mellenth.tech'.",
    },
    {
      ruleId: "hdr-missing-csp-api",
      host: "api.mellenth.tech",
      title: "Missing Content-Security-Policy on API Subdomain",
      category: "http_headers",
      severity: "medium",
      cvss: 5.0,
      status: "in_remediation",
      summary: "Responses from https://api.mellenth.tech/ omitted a Content-Security-Policy header.",
      impact: "HTML error pages or interactive API docs could face broader script injection exposure.",
      remediation: "Attach a restrictive default-src 'none'; frame-ancestors 'none' CSP header at the gateway.",
    },
    {
      ruleId: "dns-missing-caa",
      host: "mellenth.tech",
      title: "Missing CAA DNS Record",
      category: "dns",
      severity: "low",
      cvss: 3.1,
      status: "open",
      summary: "No Certificate Authority Authorization (CAA) record is published for mellenth.tech.",
      impact: "Any publicly trusted CA may issue TLS certificates for the domain unless constrained.",
      remediation: "Add CAA 0 issue \"letsencrypt.org\" to restrict issuance to authorized authorities.",
    },
    {
      ruleId: "hdr-missing-permissions-policy",
      host: "docs.mellenth.tech",
      title: "Missing Permissions-Policy Header",
      category: "http_headers",
      severity: "low",
      cvss: 2.6,
      status: "acknowledged",
      summary: "Permissions-Policy was not returned on docs.mellenth.tech.",
      impact: "Unused browser APIs (camera, microphone, geolocation) are not explicitly disabled.",
      remediation: "Add Permissions-Policy: camera=(), microphone=(), geolocation=().",
    },
    {
      ruleId: "disclosure-powered-by",
      host: "api.mellenth.tech",
      title: "Server Header Reveals Runtime Stack",
      category: "disclosure",
      severity: "info",
      cvss: 0,
      status: "open",
      summary: "The HTTP Server header exposes upstream runtime information.",
      impact: "Allows faster passive fingerprinting during reconnaissance.",
      remediation: "Suppress versioned Server and X-Powered-By headers at the edge proxy.",
    },
    {
      ruleId: "tls-verified-baseline",
      host: "mellenth.tech",
      title: "TLS 1.3 Enforced with Valid Chain",
      category: "tls",
      severity: "info",
      cvss: 0,
      status: "resolved",
      summary: "Root domain negotiated TLS 1.3 with a valid CA-signed certificate (64 days remaining).",
      impact: "Positive control — transport encryption meets modern enterprise baselines.",
      remediation: "Maintain automated certificate renewal monitoring.",
    },
  ];

  for (const f of sampleFindings) {
    const fp = createHash("sha256")
      .update(`${domain.id}:${f.host}:${f.ruleId}`)
      .digest("hex")
      .slice(0, 32);
    await prisma.finding.create({
      data: {
        organizationId: org.id,
        domainId: domain.id,
        scanId: latestScan.id,
        assetId: assetIds[f.host] ?? rootAsset.id,
        ruleId: f.ruleId,
        fingerprint: fp,
        title: f.title,
        category: f.category,
        severity: f.severity,
        cvssScore: f.cvss,
        status: f.status,
        summary: f.summary,
        impact: f.impact,
        remediation: f.remediation,
        evidence: { hostname: f.host, ruleId: f.ruleId, sample: true },
        resolvedAt: f.status === "resolved" ? new Date() : null,
      },
    });
  }

  await prisma.report.create({
    data: {
      organizationId: org.id,
      domainId: domain.id,
      scanId: latestScan.id,
      generatedById: user.id,
      title: "mellenth.tech — 72-Hour Exposure Snapshot",
      executiveSummary:
        "External posture improved from 54/100 to 76/100 across 3 assessments. No critical or high-severity exposures remain open; DMARC enforcement and CAA records are recommended next steps.",
      riskScore: 76,
      findingCount: sampleFindings.length,
      format: "pdf",
    },
  });

  await prisma.auditLog.createMany({
    data: [
      {
        organizationId: org.id,
        userId: user.id,
        action: "domain.verified",
        resourceType: "domain",
        resourceId: domain.id,
        metadata: { hostname: "mellenth.tech", method: "dns_txt" },
      },
      {
        organizationId: org.id,
        userId: user.id,
        action: "scan.completed",
        resourceType: "scan",
        resourceId: latestScan.id,
        metadata: { hostname: "mellenth.tech", riskScore: 76 },
      },
    ],
  });

  console.log("Seeded Mellenth Demo Corp (demo@mellenth.tech / SentinelDemo!2027)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
