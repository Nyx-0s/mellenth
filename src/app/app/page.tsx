import Link from "next/link";
import { ArrowRight, Globe, Server, ShieldAlert, ShieldCheck } from "lucide-react";
import { requireOrgSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, riskLabel } from "@/lib/utils";
import { Badge, severityVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OverviewCharts } from "@/components/app/overview-charts";

export default async function DashboardOverviewPage() {
  const session = await requireOrgSession();
  const orgId = session!.user.organizationId;

  const [domains, assetCount, findings, recentScans, subscription] = await Promise.all([
    db.domain.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
    }),
    db.asset.count({ where: { organizationId: orgId } }),
    db.finding.findMany({
      where: { organizationId: orgId, status: { not: "resolved" } },
      include: { domain: { select: { hostname: true } } },
      orderBy: { lastDetectedAt: "desc" },
    }),
    db.scan.findMany({
      where: { organizationId: orgId },
      include: { domain: { select: { hostname: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    db.subscription.findUnique({ where: { organizationId: orgId } }),
  ]);

  const verifiedDomains = domains.filter((d) => d.verificationStatus === "verified");
  const scoredDomains = verifiedDomains.filter((d) => d.riskScore !== null);
  const avgScore =
    scoredDomains.length > 0
      ? Math.round(
          scoredDomains.reduce((sum, d) => sum + (d.riskScore ?? 0), 0) /
            scoredDomains.length
        )
      : null;

  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const f of findings) {
    if (f.severity in counts) {
      counts[f.severity as keyof typeof counts] += 1;
    }
  }

  const trend = [...recentScans]
    .filter((s) => s.status === "completed" && s.riskScore !== null)
    .reverse()
    .map((s) => ({
      date: formatDate(s.completedAt ?? s.createdAt),
      score: s.riskScore ?? 0,
      domain: s.domain.hostname,
    }));

  const severityBreakdown = [
    { severity: "Critical", count: counts.critical, color: "#ef4444" },
    { severity: "High", count: counts.high, color: "#f97316" },
    { severity: "Medium", count: counts.medium, color: "#eab308" },
    { severity: "Low", count: counts.low, color: "#0ea5e9" },
    { severity: "Info", count: counts.info, color: "#64748b" },
  ];

  const sevOrder: Record<string, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
    info: 4,
  };
  const topFindings = [...findings]
    .sort((a, b) => (sevOrder[a.severity] ?? 9) - (sevOrder[b.severity] ?? 9))
    .slice(0, 6);

  const scoreMeta = riskLabel(avgScore);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Security Posture Overview
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Authorized external attack surface across {session!.user.organizationName}.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" asChild>
            <Link href="/app/domains">Onboard Domain</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/app/scans">Run Authorized Scan</Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Posture Score</span>
            <ShieldCheck className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-slate-50">
              {avgScore ?? "—"}
            </span>
            {avgScore !== null && (
              <span className="text-xs text-slate-500">/ 100</span>
            )}
          </div>
          <div className={`mt-1 text-xs font-medium ${scoreMeta.tone}`}>
            {scoreMeta.label}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Verified Domains</span>
            <Globe className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-3 text-3xl font-semibold tracking-tight text-slate-50">
            {verifiedDomains.length}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {domains.length} registered · Limit {subscription?.domainLimit ?? 2}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Discovered Assets</span>
            <Server className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-3 text-3xl font-semibold tracking-tight text-slate-50">
            {assetCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Root domains &amp; subdomains
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Open Findings</span>
            <ShieldAlert className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-3 text-3xl font-semibold tracking-tight text-slate-50">
            {findings.length}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {counts.critical} critical · {counts.high} high · {counts.medium} medium
          </div>
        </div>
      </div>

      {/* Charts */}
      <OverviewCharts trend={trend} severityBreakdown={severityBreakdown} />

      {/* Lower tables */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-100">
              Priority Remediation Queue
            </h2>
            <Link
              href="/app/findings"
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {topFindings.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No open findings recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-border/70">
              {topFindings.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-100">
                      {f.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {f.domain.hostname} · {f.category.replace("_", " ")}
                    </div>
                  </div>
                  <Badge variant={severityVariant(f.severity)}>{f.severity}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-100">
              Recent Scans
            </h2>
            <Link
              href="/app/scans"
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
            >
              Scan history <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {recentScans.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No scans executed yet. Verify a domain to start.
            </div>
          ) : (
            <ul className="divide-y divide-border/70">
              {recentScans.slice(0, 6).map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-100">
                      {s.domain.hostname}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {formatDateTime(s.completedAt ?? s.createdAt)} · {s.engineUsed}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {s.riskScore !== null && (
                      <span className="font-mono text-xs font-semibold text-slate-200">
                        {s.riskScore}/100
                      </span>
                    )}
                    <Badge
                      variant={
                        s.status === "completed"
                          ? "verified"
                          : s.status === "failed"
                          ? "failed"
                          : "pending"
                      }
                    >
                      {s.status}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
