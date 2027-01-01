"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Download, Play, ShieldAlert } from "lucide-react";
import { ProductNav } from "@/components/products/product-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AdscMigrationReport, SchemaTemplateId } from "@/lib/engines/adsc";

interface SampleItem {
  id: SchemaTemplateId;
  name: string;
  description: string;
  csv: string;
}

export default function AdscPage() {
  const [samples, setSamples] = useState<SampleItem[]>([]);
  const [templateId, setTemplateId] = useState<SchemaTemplateId>("staff_directory");
  const [csv, setCsv] = useState("");
  const [report, setReport] = useState<AdscMigrationReport | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runPipeline(tpl: SchemaTemplateId, content: string) {
    setRunning(true);
    setError(null);
    const res = await fetch("/api/products/adsc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateId: tpl, csv: content }),
    });
    const d = await res.json();
    setRunning(false);
    if (!res.ok) {
      setError(d.error ?? "Migration validation failed.");
      return;
    }
    setReport(d.report);
  }

  useEffect(() => {
    fetch("/api/products/adsc")
      .then((r) => r.json())
      .then((d) => {
        const list: SampleItem[] = d.samples ?? [];
        setSamples(list);
        if (list[0]) {
          setTemplateId(list[0].id);
          setCsv(list[0].csv);
          runPipeline(list[0].id, list[0].csv);
        }
      });
  }, []);

  function downloadFile(name: string, content: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#060305] text-[#f6f3f2]">
      <ProductNav />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#ff6b4a]">
              Division: Automation · Quarantine-First ERP Migration
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
              ADSC
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#9e9296]">
              Normalizes messy spreadsheets, isolates invalid or duplicate rows into quarantine, runs ConsentArkhe batch gating, and outputs SHA-256 read-back reconciliation proof before anything touches production ERPs.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {samples.map((s) => (
              <Button
                key={s.id}
                size="sm"
                variant={templateId === s.id ? "default" : "outline"}
                className={
                  templateId === s.id
                    ? "bg-[#e11d2e] text-white hover:bg-[#ff3040]"
                    : "border-[#3a2029] text-[#d5c8cc]"
                }
                onClick={() => {
                  setTemplateId(s.id);
                  setCsv(s.csv);
                  runPipeline(s.id, s.csv);
                }}
              >
                {s.name}
              </Button>
            ))}
          </div>
        </div>

        {/* Summary KPIs */}
        {report && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">Total Rows</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white">{report.totalRows}</div>
              <div className="mt-1 text-xs text-[#6e6367]">{report.normalizedFieldsCount} fields normalized</div>
            </div>
            <div className="rounded-lg border border-emerald-500/25 bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-emerald-400">Clean &amp; Staged</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-emerald-300">{report.cleanCount}</div>
              <div className="mt-1 text-xs text-[#6e6367]">Ready for controlled seed</div>
            </div>
            <div className="rounded-lg border border-amber-500/25 bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-amber-400">Quarantined</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-amber-300">{report.quarantinedCount}</div>
              <div className="mt-1 text-xs text-[#6e6367]">Blocked from ERP write</div>
            </div>
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">Control Sum</div>
              <div className="mt-2 font-mono text-xl font-semibold text-white">
                {report.reconciliation.cleanNumericSum.toLocaleString("en-IN")}
              </div>
              <div className="mt-1 text-xs text-[#6e6367]">{report.reconciliation.numericSumField}</div>
            </div>
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">Reconciliation</div>
              <div className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                {report.reconciliation.readBackMatched ? "SHA-256 Match" : "Mismatch"}
              </div>
              <div className="mt-1 truncate font-mono text-[10px] text-[#6e6367]">
                {report.reconciliation.cleanSha256.slice(0, 18)}…
              </div>
            </div>
          </div>
        )}

        {/* CSV Input */}
        <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Source CSV Input</h2>
              <p className="text-xs text-[#9e9296]">
                Paste your spreadsheet rows (CSV) and run the 5-stage validation &amp; quarantine pipeline.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                className="bg-[#e11d2e] text-white hover:bg-[#ff3040]"
                disabled={running}
                onClick={() => runPipeline(templateId, csv)}
              >
                <Play className="h-3.5 w-3.5" />
                {running ? "Validating..." : "Run Staging Pipeline"}
              </Button>
              {report && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-[#3a2029]"
                    onClick={() => downloadFile("adsc-clean-staged.csv", report.cleanCsv, "text/csv")}
                  >
                    <Download className="h-3.5 w-3.5" /> Clean CSV
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-amber-500/35 text-amber-300"
                    onClick={() => downloadFile("adsc-quarantine.csv", report.quarantineCsv, "text/csv")}
                  >
                    <Download className="h-3.5 w-3.5" /> Quarantine CSV
                  </Button>
                </>
              )}
            </div>
          </div>
          {error && (
            <div className="rounded border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}
          <textarea
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            spellCheck={false}
            className="h-44 w-full rounded-md border border-[#28171d] bg-[#080406] p-3 font-mono text-[11px] text-[#d5c8cc] focus:outline-none focus:ring-1 focus:ring-[#e11d2e]"
          />
        </div>

        {/* ConsentArkhe Gate + Quarantine Details */}
        {report && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <ShieldAlert className="h-4 w-4 text-amber-400" />
                  Quarantined Rows ({report.quarantinedCount})
                </div>
                <Badge variant={report.quarantinedCount > 0 ? "pending" : "verified"}>
                  {report.quarantinedCount > 0 ? "Isolated" : "Zero Errors"}
                </Badge>
              </div>
              <div className="mt-3 space-y-2.5">
                {report.quarantinedRows.length === 0 ? (
                  <p className="text-xs text-emerald-300">Every row passed schema and integrity validation.</p>
                ) : (
                  report.quarantinedRows.map((q) => (
                    <div key={q.rowNumber} className="rounded border border-amber-500/20 bg-[#080406] p-3">
                      <div className="font-mono text-[11px] text-amber-300">
                        Row {q.rowNumber} · {Object.values(q.raw).slice(0, 2).join(" — ")}
                      </div>
                      <ul className="mt-1.5 space-y-1 text-[11px] text-[#d5c8cc]">
                        {q.errors.map((e, i) => (
                          <li key={i}>
                            <span className="font-mono text-[#ff6b4a]">{e.code}</span> ({e.field}): {e.message}
                            {e.suggestion ? <span className="text-[#9e9296]"> — {e.suggestion}</span> : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
                <h3 className="text-sm font-semibold text-white">ConsentArkhe Commit Gate Verdict</h3>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge variant={report.consentGate.verdict === "AUTO_ALLOWED" ? "verified" : "pending"}>
                    {report.consentGate.verdict}
                  </Badge>
                  <span className="font-mono text-xs text-[#d5c8cc]">
                    Risk {report.consentGate.riskScore}/100 · Approvers: {report.consentGate.requiredApprovers}
                  </span>
                </div>
                <ul className="mt-3 space-y-1 text-xs text-[#9e9296]">
                  {report.consentGate.reasons.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
                <h3 className="text-sm font-semibold text-white">Read-Back Reconciliation Proof</h3>
                <div className="mt-2.5 space-y-1.5 rounded border border-[#201217] bg-[#080406] p-3 font-mono text-[10px] text-[#9e9296]">
                  <div className="truncate">source_sha256: {report.reconciliation.sourceSha256}</div>
                  <div className="truncate text-emerald-300">clean_sha256:  {report.reconciliation.cleanSha256}</div>
                  <div>numeric_sum ({report.reconciliation.numericSumField}): {report.reconciliation.cleanNumericSum}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
