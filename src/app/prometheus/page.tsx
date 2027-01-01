"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, ArrowRight, Play, ShieldCheck } from "lucide-react";
import { ProductNav } from "@/components/products/product-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { PrometheusAnalysis, SignalEvent } from "@/lib/engines/prometheus";

interface ScenarioOption {
  id: string;
  name: string;
  description: string;
  events: SignalEvent[];
}

export default function PrometheusPage() {
  const [scenarios, setScenarios] = useState<ScenarioOption[]>([]);
  const [selectedId, setSelectedId] = useState("credential_cascade");
  const [rawJson, setRawJson] = useState("");
  const [analysis, setAnalysis] = useState<PrometheusAnalysis | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simulatedGate, setSimulatedGate] = useState<string | null>(null);

  async function runAnalysis(events: SignalEvent[]) {
    setRunning(true);
    setError(null);
    setSimulatedGate(null);
    const res = await fetch("/api/products/prometheus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ events }),
    });
    const data = await res.json();
    setRunning(false);
    if (!res.ok) {
      setError(data.error ?? "Analysis failed.");
      return;
    }
    setAnalysis(data.analysis);
  }

  useEffect(() => {
    fetch("/api/products/prometheus")
      .then((r) => r.json())
      .then((data) => {
        const list: ScenarioOption[] = data.scenarios ?? [];
        setScenarios(list);
        const first = list.find((s) => s.id === "credential_cascade") ?? list[0];
        if (first) {
          setSelectedId(first.id);
          setRawJson(JSON.stringify(first.events, null, 2));
          runAnalysis(first.events);
        }
      });
  }, []);

  function switchScenario(id: string) {
    const sc = scenarios.find((s) => s.id === id);
    if (!sc) return;
    setSelectedId(id);
    setRawJson(JSON.stringify(sc.events, null, 2));
    runAnalysis(sc.events);
  }

  function handleCustomRun() {
    try {
      const parsed = JSON.parse(rawJson);
      if (!Array.isArray(parsed)) throw new Error("Input must be a JSON array of signal events.");
      runAnalysis(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid JSON.");
    }
  }

  const graphLayout = useMemo(() => {
    if (!analysis) return { pos: new Map<string, { x: number; y: number }>(), height: 280 };
    const cols: Record<string, typeof analysis.nodes> = {
      actor: analysis.nodes.filter((n) => n.kind === "actor"),
      endpoint: analysis.nodes.filter((n) => n.kind === "endpoint"),
      resource: analysis.nodes.filter((n) => n.kind === "resource"),
    };
    const maxLen = Math.max(cols.actor.length, cols.endpoint.length, cols.resource.length, 1);
    const height = Math.max(260, maxLen * 64 + 60);
    const pos = new Map<string, { x: number; y: number }>();
    const xs = { actor: 115, endpoint: 360, resource: 605 };

    (["actor", "endpoint", "resource"] as const).forEach((kind) => {
      const list = cols[kind];
      const step = (height - 60) / Math.max(1, list.length);
      list.forEach((n, i) => {
        pos.set(n.id, { x: xs[kind], y: 38 + step * i + step / 2 });
      });
    });
    return { pos, height };
  }, [analysis]);

  return (
    <div className="min-h-screen bg-[#060305] text-[#f6f3f2]">
      <ProductNav />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#ff6b4a]">
              Division: Intelligence · Causal Early-Warning Graph
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
              Prometheus
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#9e9296]">
              Transforms live JSON signal streams into a directed causal graph with Shannon entropy, burst z-scores, multi-hop risk propagation, and simulated ConsentArkhe containment gates.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {scenarios.map((s) => (
              <Button
                key={s.id}
                size="sm"
                variant={selectedId === s.id ? "default" : "outline"}
                className={
                  selectedId === s.id
                    ? "bg-[#e11d2e] text-white hover:bg-[#ff3040]"
                    : "border-[#3a2029] text-[#d5c8cc] hover:bg-white/5"
                }
                onClick={() => switchScenario(s.id)}
              >
                {s.name}
              </Button>
            ))}
          </div>
        </div>

        {/* Metrics */}
        {analysis && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">Global Risk</div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold text-white">
                  {simulatedGate
                    ? analysis.counterfactuals.find((c) => c.id === simulatedGate)?.projectedRiskAfterGate ?? analysis.globalRiskScore
                    : analysis.globalRiskScore}
                </span>
                <span className="text-xs text-[#6e6367]">/ 100</span>
              </div>
              <div className="mt-1 text-xs font-medium text-[#ff6b4a]">
                {simulatedGate ? "Simulated Post-Gate" : analysis.preBreachStage}
              </div>
            </div>
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">Endpoint Entropy</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white">
                {analysis.metrics.endpointEntropy}
              </div>
              <div className="mt-1 text-xs text-[#6e6367]">Shannon bits</div>
            </div>
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">Failure Ratio</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white">
                {Math.round(analysis.metrics.failureRatio * 100)}%
              </div>
              <div className="mt-1 text-xs text-[#6e6367]">4xx / 5xx share</div>
            </div>
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">Burst Z-Score</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white">
                {analysis.metrics.burstZScore}
              </div>
              <div className="mt-1 text-xs text-[#6e6367]">Peak minute spike</div>
            </div>
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-4">
              <div className="text-[11px] uppercase tracking-wider text-[#9e9296]">Outbound Egress</div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white">
                {analysis.metrics.egressMb} MB
              </div>
              <div className="mt-1 text-xs text-[#6e6367]">{analysis.totalEvents} events analyzed</div>
            </div>
          </div>
        )}

        {/* Causal Graph */}
        {analysis && (
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Activity className="h-4 w-4 text-[#e11d2e]" />
                  Causal Propagation Graph (Actor → Endpoint → Resource)
                </div>
                <span className="font-mono text-[11px] text-[#9e9296]">
                  {analysis.nodes.length} nodes · {analysis.edges.length} edges
                </span>
              </div>
              <div className="overflow-x-auto rounded-md border border-[#201217] bg-[#080406]">
                <svg viewBox={`0 0 720 ${graphLayout.height}`} className="w-full min-w-[640px]">
                  {analysis.edges.map((e) => {
                    const p1 = graphLayout.pos.get(e.source);
                    const p2 = graphLayout.pos.get(e.target);
                    if (!p1 || !p2) return null;
                    const hot = e.riskContribution >= 60;
                    return (
                      <line
                        key={e.id}
                        x1={p1.x + 86}
                        y1={p1.y}
                        x2={p2.x - 86}
                        y2={p2.y}
                        stroke={hot ? "#e11d2e" : "#4b383f"}
                        strokeOpacity={hot ? 0.78 : 0.5}
                        strokeWidth={Math.min(4, 1 + e.weight * 0.45)}
                      />
                    );
                  })}
                  {analysis.nodes.map((n) => {
                    const p = graphLayout.pos.get(n.id);
                    if (!p) return null;
                    const border =
                      n.riskScore >= 75
                        ? "#e11d2e"
                        : n.riskScore >= 50
                        ? "#f59e0b"
                        : "#2e4b3f";
                    return (
                      <g key={n.id} transform={`translate(${p.x - 86}, ${p.y - 20})`}>
                        <rect
                          width="172"
                          height="40"
                          rx="6"
                          fill="#12090c"
                          stroke={border}
                          strokeWidth="1.2"
                        />
                        <text x="10" y="16" fontSize="9.5" fill="#9e9296" fontFamily="monospace">
                          {n.kind.toUpperCase()} · {n.riskScore}
                        </text>
                        <text x="10" y="30" fontSize="10.5" fill="#f6f3f2" fontFamily="monospace">
                          {n.label.length > 22 ? `${n.label.slice(0, 21)}…` : n.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Anomalies & Counterfactuals */}
            <div className="space-y-4">
              <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  Detected Signals
                </div>
                <div className="mt-3 space-y-2.5">
                  {analysis.anomalies.length === 0 ? (
                    <div className="rounded border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                      No anomalous cascades detected in this signal stream.
                    </div>
                  ) : (
                    analysis.anomalies.map((a) => (
                      <div key={a.code} className="rounded border border-[#28171d] bg-[#080406] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-[#ff6b4a]">{a.code}</span>
                          <Badge variant={a.severity === "critical" ? "critical" : a.severity === "high" ? "high" : "medium"}>
                            {a.severity}
                          </Badge>
                        </div>
                        <div className="mt-1 text-xs font-medium text-slate-100">{a.title}</div>
                        <div className="mt-0.5 text-[11px] text-[#9e9296]">{a.evidence}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Counterfactual Gate Simulation
                </div>
                <p className="mt-1 text-[11px] text-[#9e9296]">
                  Preview exact global risk reduction before deploying a ConsentArkhe policy gate.
                </p>
                <div className="mt-3 space-y-2.5">
                  {analysis.counterfactuals.length === 0 ? (
                    <div className="text-xs text-[#6e6367]">Baseline is healthy — no gate needed.</div>
                  ) : (
                    analysis.counterfactuals.map((c) => {
                      const active = simulatedGate === c.id;
                      return (
                        <div key={c.id} className="rounded border border-[#28171d] bg-[#080406] p-3">
                          <div className="text-xs font-medium text-slate-100">{c.recommendedGate}</div>
                          <div className="mt-1 text-[11px] text-emerald-400">
                            Risk {c.currentRisk} → {c.projectedRiskAfterGate} (−{c.riskReductionPct}%)
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 border-[#3a2029] text-[11px]"
                              onClick={() => setSimulatedGate(active ? null : c.id)}
                            >
                              {active ? "Reset Simulation" : "Simulate Gate"}
                            </Button>
                            <Link
                              href="/consentarkhe"
                              className="inline-flex h-7 items-center gap-1 rounded px-2 text-[11px] font-medium text-[#ff6b4a] hover:text-white"
                            >
                              Open ConsentArkhe <ArrowRight className="h-3 w-3" />
                            </Link>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Custom JSON Signal Input */}
        <div className="rounded-lg border border-[#28171d] bg-[#0e070a] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Live JSON Signal Stream</h2>
              <p className="text-xs text-[#9e9296]">
                Edit or paste your own HTTP/audit event array to recompute the causal graph in real time.
              </p>
            </div>
            <Button
              size="sm"
              className="bg-[#e11d2e] text-white hover:bg-[#ff3040]"
              disabled={running}
              onClick={handleCustomRun}
            >
              <Play className="h-3.5 w-3.5" />
              {running ? "Analyzing..." : "Run Graph Engine"}
            </Button>
          </div>
          {error && (
            <div className="mb-3 rounded border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}
          <textarea
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            spellCheck={false}
            className="h-56 w-full rounded-md border border-[#28171d] bg-[#080406] p-3 font-mono text-[11px] text-[#d5c8cc] focus:outline-none focus:ring-1 focus:ring-[#e11d2e]"
          />
        </div>
      </main>
    </div>
  );
}
