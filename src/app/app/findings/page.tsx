"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Search, ShieldAlert } from "lucide-react";
import { Input, Select } from "@/components/ui/input";
import { Badge, severityVariant } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

interface FindingItem {
  id: string;
  ruleId: string;
  title: string;
  category: string;
  severity: string;
  cvssScore: number | null;
  status: string;
  summary: string;
  impact: string;
  remediation: string;
  evidence: Record<string, unknown>;
  lastDetectedAt: string;
  domain: { hostname: string };
  asset: { hostname: string } | null;
}

export default function FindingsPage() {
  const [findings, setFindings] = useState<FindingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [severity, setSeverity] = useState("all");
  const [status, setStatus] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (severity !== "all") params.set("severity", severity);
    if (status !== "all") params.set("status", status);
    const res = await fetch(`/api/findings?${params.toString()}`);
    const data = await res.json();
    setFindings(data.findings ?? []);
    setLoading(false);
  }

  useEffect(() => {
    const t = setTimeout(load, 160);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, severity, status]);

  async function updateStatus(id: string, nextStatus: string) {
    const res = await fetch(`/api/findings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setFindings((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: nextStatus } : f))
      );
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Security Findings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Severity-classified findings with evidence payloads, impact explanations, and remediation workflow tracking.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <Input
            placeholder="Search finding title or summary..."
            className="pl-9"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Select value={severity} onChange={(e) => setSeverity(e.target.value)}>
          <option value="all">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
          <option value="info">Info</option>
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="in_remediation">In remediation</option>
          <option value="resolved">Resolved</option>
          <option value="accepted_risk">Accepted risk</option>
        </Select>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="rounded-lg border border-border bg-card p-8 text-center text-xs text-slate-500">
            Loading findings...
          </div>
        ) : findings.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-10 text-center text-xs text-slate-500">
            <ShieldAlert className="mx-auto mb-2 h-5 w-5 text-slate-600" />
            No findings match your current filters.
          </div>
        ) : (
          findings.map((f) => {
            const expanded = expandedId === f.id;
            return (
              <div key={f.id} className="rounded-lg border border-border bg-card">
                <div
                  className="flex cursor-pointer flex-col justify-between gap-3 p-4 transition hover:bg-slate-900/40 sm:flex-row sm:items-center"
                  onClick={() => setExpandedId(expanded ? null : f.id)}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={severityVariant(f.severity)}>{f.severity}</Badge>
                      <span className="text-sm font-semibold text-slate-100">
                        {f.title}
                      </span>
                      {f.cvssScore ? (
                        <span className="font-mono text-[11px] text-slate-400">
                          CVSS {f.cvssScore.toFixed(1)}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-400">
                      <span className="font-mono">{f.asset?.hostname ?? f.domain.hostname}</span>
                      <span>{f.category.replace("_", " ")}</span>
                      <span>Seen {formatDateTime(f.lastDetectedAt)}</span>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Select
                      className="h-8 w-36 text-xs"
                      value={f.status}
                      onChange={(e) => updateStatus(f.id, e.target.value)}
                    >
                      <option value="open">Open</option>
                      <option value="acknowledged">Acknowledged</option>
                      <option value="in_remediation">In remediation</option>
                      <option value="resolved">Resolved</option>
                      <option value="accepted_risk">Accepted risk</option>
                    </Select>
                    <button
                      onClick={() => setExpandedId(expanded ? null : f.id)}
                      className="text-slate-400 hover:text-slate-100"
                      aria-label="Toggle finding details"
                    >
                      {expanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="space-y-4 border-t border-border bg-[#080d17] p-5 text-sm">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Summary
                        </div>
                        <p className="mt-1 text-xs leading-6 text-slate-300">{f.summary}</p>
                        <div className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Business &amp; Security Impact
                        </div>
                        <p className="mt-1 text-xs leading-6 text-slate-300">{f.impact}</p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                          Recommended Remediation
                        </div>
                        <p className="mt-1 text-xs leading-6 text-slate-200">{f.remediation}</p>
                        <div className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Rule ID
                        </div>
                        <code className="mt-1 inline-block rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                          {f.ruleId}
                        </code>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Collected Evidence
                      </div>
                      <pre className="max-h-56 overflow-auto rounded-md border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
                        {JSON.stringify(f.evidence, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
