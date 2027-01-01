"use client";

import { useEffect, useState } from "react";
import { FileDown, FilePlus2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";

interface ReportItem {
  id: string;
  title: string;
  executiveSummary: string;
  riskScore: number;
  findingCount: number;
  createdAt: string;
  domain: { hostname: string };
  scan: { completedAt: string | null; engineUsed: string };
}

interface ScanOption {
  id: string;
  status: string;
  riskScore: number | null;
  createdAt: string;
  domain: { hostname: string };
}

export default function ReportsPage() {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [scans, setScans] = useState<ScanOption[]>([]);
  const [selectedScanId, setSelectedScanId] = useState("");
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load() {
    const [rRes, sRes] = await Promise.all([fetch("/api/reports"), fetch("/api/scans")]);
    const rData = await rRes.json();
    const sData = await sRes.json();
    setReports(rData.reports ?? []);
    const completed = (sData.scans ?? []).filter((s: ScanOption) => s.status === "completed");
    setScans(completed);
    if (!selectedScanId && completed.length > 0) setSelectedScanId(completed[0].id);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createReport() {
    if (!selectedScanId) return;
    setCreating(true);
    setFeedback(null);
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scanId: selectedScanId }),
    });
    const data = await res.json();
    setCreating(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Failed to generate report.");
      return;
    }
    setFeedback("Report generated and ready for download.");
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          PDF Security Reports
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Executive-ready A4 briefings including scope attestation, posture score, severity charts, and remediation guidance.
        </p>
      </div>

      {feedback && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {feedback}
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Completed scan
          </label>
          <Select
            value={selectedScanId}
            onChange={(e) => setSelectedScanId(e.target.value)}
          >
            <option value="">Select completed scan...</option>
            {scans.map((s) => (
              <option key={s.id} value={s.id}>
                {s.domain.hostname} — Score {s.riskScore ?? "—"}/100 ({formatDateTime(s.createdAt)})
              </option>
            ))}
          </Select>
        </div>
        <Button disabled={!selectedScanId || creating} onClick={createReport}>
          <FilePlus2 className="h-4 w-4" />
          {creating ? "Generating..." : "Generate PDF Report"}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {reports.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-10 text-center text-xs text-slate-500 md:col-span-2">
            No PDF reports generated yet. Select a completed scan above to create your first briefing.
          </div>
        ) : (
          reports.map((r) => (
            <div key={r.id} className="flex flex-col rounded-lg border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">{r.title}</h2>
                  <p className="mt-0.5 font-mono text-xs text-sky-400">
                    {r.domain.hostname}
                  </p>
                </div>
                <div className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-slate-100">
                  {r.riskScore}/100
                </div>
              </div>
              <p className="mt-3 flex-1 text-xs leading-6 text-slate-400">
                {r.executiveSummary}
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
                <span className="text-[11px] text-slate-500">
                  {formatDateTime(r.createdAt)} · {r.findingCount} findings
                </span>
                <Button size="sm" variant="outline" asChild>
                  <a href={`/api/reports/${r.id}/download`} target="_blank" rel="noopener noreferrer">
                    <FileDown className="h-3.5 w-3.5" />
                    Download PDF
                  </a>
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
