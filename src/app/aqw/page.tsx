"use client";

import { useState } from "react";
import { CheckCircle2, Download, Play, Plus, Trash2, XCircle, Zap } from "lucide-react";
import { ProductNav } from "@/components/products/product-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { AqwRunReport } from "@/lib/engines/aqw";

interface CustomCheckRow {
  id: string;
  name: string;
  url: string;
  expectedStatus: number;
  maxLatencyMs: number;
  mustContain: string;
}

export default function AqwPage() {
  const [report, setReport] = useState<AqwRunReport | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"mellenth_self" | "custom">("mellenth_self");
  const [customChecks, setCustomChecks] = useState<CustomCheckRow[]>([
    {
      id: "c-1",
      name: "Custom Public Check",
      url: "https://example.com/",
      expectedStatus: 200,
      maxLatencyMs: 2000,
      mustContain: "Example Domain",
    },
  ]);

  async function runSuite(preset: "mellenth_self" | "custom") {
    setRunning(true);
    setError(null);
    const res = await fetch("/api/products/aqw", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preset,
        suiteName: preset === "mellenth_self" ? "Mellenth Live Contract Suite" : "Custom Direct-HTTP Suite",
        checks:
          preset === "custom"
            ? customChecks.map((c) => ({
                id: c.id,
                name: c.name,
                url: c.url,
                expectedStatus: Number(c.expectedStatus) || 200,
                maxLatencyMs: Number(c.maxLatencyMs) || 2000,
                mustContain: c.mustContain || undefined,
              }))
            : undefined,
      }),
    });
    const d = await res.json();
    setRunning(false);
    if (!res.ok) {
      setError(d.error ?? "Failed to execute QA suite.");
      return;
    }
    setReport(d.report);
  }

  function exportJson() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aqw-verification-report.json";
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
              Division: Automation · Hybrid Autonomous QA Workforce
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
              AQW
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#9e9296]">
              Verifies live HTTP APIs, JSON contracts, security headers, and latency SLAs directly in milliseconds — eliminating flaky selector-based click loops for daily regression checks.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="bg-[#e11d2e] text-white hover:bg-[#ff3040]"
              disabled={running}
              onClick={() => {
                setMode("mellenth_self");
                runSuite("mellenth_self");
              }}
            >
              <Play className="h-3.5 w-3.5" />
              {running && mode === "mellenth_self" ? "Running..." : "Run Live Mellenth Suite"}
            </Button>
            {report && (
              <Button size="sm" variant="outline" className="border-[#3a2029]" onClick={exportJson}>
                <Download className="h-3.5 w-3.5" /> Export Report
              </Button>
            )}
          </div>
        </div>

        {/* Summary KPIs */}
        {report && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">SLA Pass Rate</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white">
                {report.passRatePct}%
              </div>
              <div className="mt-1 text-xs text-[#6e6367]">
                {report.passedChecks}/{report.totalChecks} checks passed
              </div>
            </div>
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">Total HTTP Latency</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white">
                {report.totalLatencyMs}ms
              </div>
              <div className="mt-1 text-xs text-[#6e6367]">Avg {report.avgLatencyMs}ms / check</div>
            </div>
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">Est. Browser Time</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white">
                {(report.estimatedBrowserMs / 1000).toFixed(1)}s
              </div>
              <div className="mt-1 text-xs text-[#6e6367]">~2.4s/step headless baseline</div>
            </div>
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-emerald-400">
                <Zap className="h-3 w-3" /> Speedup Estimate
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-emerald-300">
                {report.speedupFactor}
              </div>
              <div className="mt-1 text-xs text-[#6e6367]">Direct HTTP vs DOM clicking</div>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-md border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        {/* Live Results */}
        {report && (
          <div className="space-y-3">
            {report.results.map((r) => (
              <div key={r.id} className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {r.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-400" />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-white">{r.name}</div>
                      <div className="font-mono text-[11px] text-[#9e9296]">{r.url}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs text-[#d5c8cc]">{r.latencyMs}ms</span>
                    <span className="font-mono text-[11px] text-[#6e6367]">{r.bytes} B</span>
                    <Badge variant={r.passed ? "verified" : "critical"}>
                      {r.status ? `HTTP ${r.status}` : "ERR"}
                    </Badge>
                  </div>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {r.assertions.map((a, idx) => (
                    <div
                      key={idx}
                      className={`rounded border px-2.5 py-1.5 text-[11px] ${
                        a.passed
                          ? "border-emerald-500/20 bg-emerald-500/5 text-emerald-200"
                          : "border-red-500/25 bg-red-500/10 text-red-200"
                      }`}
                    >
                      <div className="font-medium">{a.label}</div>
                      <div className="opacity-75">{a.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Custom Suite Builder */}
        <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Custom Public Endpoint Suite</h2>
              <p className="text-xs text-[#9e9296]">
                SSRF-protected: only valid public domains (or same-origin self checks) are permitted.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="border-[#3a2029]"
                onClick={() =>
                  setCustomChecks((prev) => [
                    ...prev,
                    {
                      id: `c-${Date.now()}`,
                      name: "Endpoint Check",
                      url: "https://example.com/",
                      expectedStatus: 200,
                      maxLatencyMs: 2000,
                      mustContain: "",
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Check
              </Button>
              <Button
                size="sm"
                className="bg-[#e11d2e] text-white hover:bg-[#ff3040]"
                disabled={running}
                onClick={() => {
                  setMode("custom");
                  runSuite("custom");
                }}
              >
                Run Custom Suite
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            {customChecks.map((row) => (
              <div key={row.id} className="grid gap-2 rounded border border-[#201217] bg-[#080406] p-3 md:grid-cols-12">
                <Input
                  className="border-[#28171d] bg-[#0e070a] text-xs md:col-span-3"
                  placeholder="Check name"
                  value={row.name}
                  onChange={(e) =>
                    setCustomChecks((p) => p.map((x) => (x.id === row.id ? { ...x, name: e.target.value } : x)))
                  }
                />
                <Input
                  className="border-[#28171d] bg-[#0e070a] font-mono text-xs md:col-span-4"
                  placeholder="https://example.com/"
                  value={row.url}
                  onChange={(e) =>
                    setCustomChecks((p) => p.map((x) => (x.id === row.id ? { ...x, url: e.target.value } : x)))
                  }
                />
                <Input
                  type="number"
                  className="border-[#28171d] bg-[#0e070a] text-xs md:col-span-1"
                  placeholder="200"
                  value={row.expectedStatus}
                  onChange={(e) =>
                    setCustomChecks((p) =>
                      p.map((x) => (x.id === row.id ? { ...x, expectedStatus: Number(e.target.value) } : x))
                    )
                  }
                />
                <Input
                  className="border-[#28171d] bg-[#0e070a] text-xs md:col-span-3"
                  placeholder="Must contain..."
                  value={row.mustContain}
                  onChange={(e) =>
                    setCustomChecks((p) => p.map((x) => (x.id === row.id ? { ...x, mustContain: e.target.value } : x)))
                  }
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:col-span-1"
                  onClick={() => setCustomChecks((p) => p.filter((x) => x.id !== row.id))}
                >
                  <Trash2 className="h-4 w-4 text-[#9e9296] hover:text-red-400" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
