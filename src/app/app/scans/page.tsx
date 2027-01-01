"use client";

import { useEffect, useState } from "react";
import { FileDown, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

interface DomainOption {
  id: string;
  hostname: string;
  verificationStatus: string;
}

interface ScanItem {
  id: string;
  status: string;
  scanProfile: string;
  engineUsed: string;
  riskScore: number | null;
  assetCount: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  infoCount: number;
  durationMs: number | null;
  errorMessage: string | null;
  rawEvidence: Record<string, unknown>;
  createdAt: string;
  completedAt: string | null;
  domain: { id: string; hostname: string };
}

export default function ScansPage() {
  const [domains, setDomains] = useState<DomainOption[]>([]);
  const [scans, setScans] = useState<ScanItem[]>([]);
  const [selectedDomainId, setSelectedDomainId] = useState("");
  const [profile, setProfile] = useState<"standard" | "snapshot" | "dns_tls">("standard");
  const [running, setRunning] = useState(false);
  const [selectedScan, setSelectedScan] = useState<ScanItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function loadAll() {
    const [dRes, sRes] = await Promise.all([fetch("/api/domains"), fetch("/api/scans")]);
    const dData = await dRes.json();
    const sData = await sRes.json();
    const list: DomainOption[] = dData.domains ?? [];
    setDomains(list);
    setScans(sData.scans ?? []);
    if (!selectedDomainId) {
      const firstVerified = list.find((d) => d.verificationStatus === "verified");
      if (firstVerified) setSelectedDomainId(firstVerified.id);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function triggerScan() {
    if (!selectedDomainId) return;
    setRunning(true);
    setFeedback(null);
    const res = await fetch("/api/scans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domainId: selectedDomainId, profile }),
    });
    const data = await res.json();
    setRunning(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error ?? "Scan refused." });
      return;
    }
    setFeedback({
      type: "ok",
      text: `Completed ${data.scan.domain.hostname} scan using ${data.scan.engineUsed} — Posture ${data.scan.riskScore ?? "—"}/100.`,
    });
    loadAll();
  }

  async function generateReport(scanId: string) {
    setFeedback(null);
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scanId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error ?? "Failed to create report." });
      return;
    }
    setFeedback({
      type: "ok",
      text: "PDF report generated. Open PDF Reports or download directly.",
    });
    window.open(`/api/reports/${data.report.id}/download`, "_blank");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Scans &amp; History
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Trigger authorized assessments, inspect raw collected evidence, and export PDF briefings.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-md border px-4 py-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-red-500/30 bg-red-500/10 text-red-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Trigger bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Target domain (must be verified)
          </label>
          <Select
            value={selectedDomainId}
            onChange={(e) => setSelectedDomainId(e.target.value)}
          >
            <option value="">Select domain...</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.hostname} ({d.verificationStatus})
              </option>
            ))}
          </Select>
        </div>
        <div className="sm:w-52">
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Scan profile
          </label>
          <Select
            value={profile}
            onChange={(e) => setProfile(e.target.value as "standard" | "snapshot" | "dns_tls")}
          >
            <option value="standard">Standard External</option>
            <option value="snapshot">72-Hr Snapshot</option>
            <option value="dns_tls">DNS &amp; TLS Only</option>
          </Select>
        </div>
        <Button disabled={!selectedDomainId || running} onClick={triggerScan}>
          <Play className="h-4 w-4" />
          {running ? "Scanning..." : "Run Authorized Scan"}
        </Button>
      </div>

      {/* History Table */}
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wider text-slate-400">
              <th className="px-4 py-3 font-medium">Domain</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Score</th>
              <th className="px-4 py-3 font-medium">C / H / M / L</th>
              <th className="px-4 py-3 font-medium">Engine</th>
              <th className="px-4 py-3 font-medium">Run Time</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {scans.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-xs text-slate-500">
                  No scans recorded yet.
                </td>
              </tr>
            ) : (
              scans.map((s) => (
                <tr key={s.id} className="transition hover:bg-slate-900/50">
                  <td className="px-4 py-3.5">
                    <div className="font-mono text-xs font-medium text-slate-100">
                      {s.domain.hostname}
                    </div>
                    <div className="text-[11px] text-slate-500">{s.scanProfile}</div>
                  </td>
                  <td className="px-4 py-3.5">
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
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-100">
                    {s.riskScore !== null ? `${s.riskScore}/100` : "—"}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-300">
                    <span className="text-red-400">{s.criticalCount}</span> /{" "}
                    <span className="text-orange-400">{s.highCount}</span> /{" "}
                    <span className="text-amber-400">{s.mediumCount}</span> /{" "}
                    <span className="text-sky-400">{s.lowCount}</span>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[11px] text-slate-400">
                    {s.engineUsed}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-400">
                    <div>{formatDateTime(s.completedAt ?? s.createdAt)}</div>
                    {s.durationMs ? (
                      <div className="text-[11px] text-slate-500">
                        {(s.durationMs / 1000).toFixed(1)}s
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setSelectedScan(selectedScan?.id === s.id ? null : s)
                        }
                      >
                        Evidence
                      </Button>
                      {s.status === "completed" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => generateReport(s.id)}
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          PDF
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Evidence Drawer */}
      {selectedScan && (
        <div className="rounded-lg border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Raw Evidence Snapshot — {selectedScan.domain.hostname}
              </h2>
              <p className="text-xs text-slate-400">
                Scan ID: {selectedScan.id} · Collected {formatDateTime(selectedScan.completedAt ?? selectedScan.createdAt)}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelectedScan(null)}>
              Close
            </Button>
          </div>
          {selectedScan.errorMessage && (
            <div className="mb-3 rounded border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
              {selectedScan.errorMessage}
            </div>
          )}
          <pre className="max-h-96 overflow-auto rounded-md border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] text-slate-300">
            {JSON.stringify(selectedScan.rawEvidence, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
