"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Globe,
  Play,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

interface DomainItem {
  id: string;
  hostname: string;
  displayName: string | null;
  verificationStatus: string;
  verificationMethod: string;
  verificationToken: string;
  verificationAttempts: number;
  lastVerificationError: string | null;
  verifiedAt: string | null;
  authorizedAt: string | null;
  lastScanAt: string | null;
  riskScore: number | null;
  _count: { assets: number; findings: number; scans: number };
}

export default function DomainsPage() {
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hostname, setHostname] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [method, setMethod] = useState<"dns_txt" | "http_well_known">("dns_txt");
  const [authorized, setAuthorized] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function loadDomains() {
    setLoading(true);
    const res = await fetch("/api/domains");
    const data = await res.json();
    setDomains(data.domains ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadDomains();
  }, []);

  async function addDomain(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    const res = await fetch("/api/domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hostname,
        displayName: displayName || undefined,
        verificationMethod: method,
        authorizationAccepted: authorized,
      }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error ?? "Failed to onboard domain." });
      return;
    }
    setHostname("");
    setDisplayName("");
    setAuthorized(false);
    setFeedback({
      type: "ok",
      text: `${data.domain.hostname} added. Publish the verification token below, then click Verify Ownership.`,
    });
    loadDomains();
  }

  async function verifyDomain(id: string, verifyMethod: string) {
    setBusyId(id);
    setFeedback(null);
    const res = await fetch(`/api/domains/${id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method: verifyMethod }),
    });
    const data = await res.json();
    setBusyId(null);
    setFeedback({
      type: data.verified ? "ok" : "err",
      text: data.detail ?? data.error ?? "Verification check complete.",
    });
    loadDomains();
  }

  async function runScan(id: string, domainHost: string) {
    setBusyId(id);
    setFeedback(null);
    const res = await fetch("/api/scans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domainId: id, profile: "standard" }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error ?? "Scan refused." });
      return;
    }
    setFeedback({
      type: "ok",
      text: `Scan completed for ${domainHost} — Posture score ${data.scan?.riskScore ?? "—"}/100 (${data.scan?.engineUsed}).`,
    });
    loadDomains();
  }

  async function deleteDomain(id: string, host: string) {
    if (!confirm(`Remove ${host} and its associated assets, scans, and findings?`)) return;
    setBusyId(id);
    await fetch(`/api/domains/${id}`, { method: "DELETE" });
    setBusyId(null);
    loadDomains();
  }

  function copyToken(id: string, value: string) {
    navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Domains &amp; Verification
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Scans are strictly locked to domains with confirmed written authorization and verified ownership.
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

      {/* Onboarding Form */}
      <form
        onSubmit={addDomain}
        className="rounded-lg border border-border bg-card p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Globe className="h-4 w-4 text-sky-400" />
          Onboard a Customer Domain
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Domain name (FQDN)
            </label>
            <Input
              required
              placeholder="example.com"
              value={hostname}
              onChange={(e) => setHostname(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Display label (optional)
            </label>
            <Input
              placeholder="Production Web Platform"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Verification method
            </label>
            <Select
              value={method}
              onChange={(e) => setMethod(e.target.value as "dns_txt" | "http_well_known")}
            >
              <option value="dns_txt">DNS TXT Record (Recommended)</option>
              <option value="http_well_known">HTTPS /.well-known File</option>
            </Select>
          </div>
        </div>

        <label className="flex items-start gap-2.5 rounded-md border border-border bg-[#090e18] p-3 text-xs text-slate-300">
          <input
            type="checkbox"
            required
            checked={authorized}
            onChange={(e) => setAuthorized(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-sky-500"
          />
          <span>
            I confirm that my organization owns or holds explicit written authorization to assess this domain and its subdomains. I understand Zero-Trust Sentinel logs this attestation and blocks scans on unverified targets.
          </span>
        </label>

        <Button type="submit" disabled={submitting || !authorized} size="sm">
          {submitting ? "Adding..." : "Register Domain & Generate Token"}
        </Button>
      </form>

      {/* Domain List */}
      <div className="space-y-4">
        {loading ? (
          <div className="rounded-lg border border-border bg-card p-8 text-center text-sm text-slate-500">
            Loading domains...
          </div>
        ) : domains.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-10 text-center text-sm text-slate-500">
            No domains registered yet. Add your first domain above to begin verification.
          </div>
        ) : (
          domains.map((d) => {
            const isVerified = d.verificationStatus === "verified";
            return (
              <div key={d.id} className="rounded-lg border border-border bg-card p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-mono text-base font-semibold text-slate-100">
                        {d.hostname}
                      </h2>
                      <Badge
                        variant={
                          isVerified
                            ? "verified"
                            : d.verificationStatus === "failed"
                            ? "failed"
                            : "pending"
                        }
                      >
                        {d.verificationStatus}
                      </Badge>
                      {d.riskScore !== null && (
                        <span className="font-mono text-xs text-slate-300">
                          Posture: {d.riskScore}/100
                        </span>
                      )}
                    </div>
                    {d.displayName && (
                      <p className="mt-1 text-xs text-slate-400">{d.displayName}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
                      <span>Assets: {d._count.assets}</span>
                      <span>Findings: {d._count.findings}</span>
                      <span>Scans: {d._count.scans}</span>
                      <span>Last scan: {formatDateTime(d.lastScanAt)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busyId === d.id}
                      onClick={() => verifyDomain(d.id, d.verificationMethod)}
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${busyId === d.id ? "animate-spin" : ""}`} />
                      {isVerified ? "Re-verify" : "Verify Ownership"}
                    </Button>
                    <Button
                      size="sm"
                      disabled={!isVerified || busyId === d.id}
                      title={!isVerified ? "Verify ownership before running a scan" : "Run authorized scan"}
                      onClick={() => runScan(d.id, d.hostname)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Run Scan
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={busyId === d.id}
                      onClick={() => deleteDomain(d.id, d.hostname)}
                      aria-label={`Delete ${d.hostname}`}
                    >
                      <Trash2 className="h-4 w-4 text-slate-500 hover:text-red-400" />
                    </Button>
                  </div>
                </div>

                {/* Verification Instructions */}
                {!isVerified && (
                  <div className="mt-4 rounded-md border border-slate-800 bg-[#080d17] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Action required: Prove ownership via{" "}
                      {d.verificationMethod === "dns_txt" ? "DNS TXT record" : "HTTPS well-known file"}
                    </div>
                    {d.verificationMethod === "dns_txt" ? (
                      <div className="mt-2.5 space-y-2 text-xs text-slate-300">
                        <div>
                          Add a TXT record at{" "}
                          <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-sky-300">
                            _mellenth-verify.{d.hostname}
                          </code>{" "}
                          (or the apex domain) with value:
                        </div>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 overflow-x-auto rounded border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-[11px] text-emerald-300">
                            {d.verificationToken}
                          </code>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => copyToken(d.id, d.verificationToken)}
                          >
                            {copiedId === d.id ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2.5 space-y-2 text-xs text-slate-300">
                        <div>
                          Serve the exact token below at{" "}
                          <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-sky-300">
                            https://{d.hostname}/.well-known/mellenth-verify.txt
                          </code>
                        </div>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 overflow-x-auto rounded border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-[11px] text-emerald-300">
                            {d.verificationToken}
                          </code>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => copyToken(d.id, d.verificationToken)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    )}
                    {d.lastVerificationError && (
                      <p className="mt-2.5 text-xs text-red-300">
                        Last check: {d.lastVerificationError}
                      </p>
                    )}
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
