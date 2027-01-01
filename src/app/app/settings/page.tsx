"use client";

import { useEffect, useState } from "react";
import { Server, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

interface SettingsPayload {
  organization: {
    id: string;
    name: string;
    slug: string;
    industry: string | null;
    website: string | null;
  } | null;
  members: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    lastLoginAt: string | null;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    resourceType: string;
    metadata: Record<string, unknown>;
    createdAt: string;
    user: { name: string; email: string } | null;
  }>;
  scanner: {
    mode: string;
    pythonConfigured: boolean;
    pythonUrl: string | null;
  };
}

export default function SettingsPage() {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/settings");
    const out: SettingsPayload = await res.json();
    setData(out);
    setName(out.organization?.name ?? "");
    setIndustry(out.organization?.industry ?? "");
    setWebsite(out.organization?.website ?? "");
  }

  useEffect(() => {
    load();
  }, []);

  async function saveOrg(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, industry, website }),
    });
    setSaving(false);
    setSavedMsg(res.ok ? "Organization profile updated." : "Failed to update profile.");
    if (res.ok) load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Settings &amp; Audit Log
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Organization details, scanner engine status, team access, and immutable authorization history.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <form
          onSubmit={saveOrg}
          className="space-y-4 rounded-lg border border-border bg-card p-6 lg:col-span-2"
        >
          <h2 className="text-sm font-semibold text-slate-100">Organization Profile</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Organization name
              </label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Industry
              </label>
              <Input
                placeholder="B2B SaaS / Fintech"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Website URL
            </label>
            <Input
              placeholder="https://company.com"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
            {savedMsg && <span className="text-xs text-emerald-400">{savedMsg}</span>}
          </div>
        </form>

        <div className="rounded-lg border border-border bg-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Server className="h-4 w-4 text-sky-400" />
            Scanner Engine
          </div>
          <div>
            <Badge variant={data?.scanner.pythonConfigured ? "verified" : "low"}>
              {data?.scanner.pythonConfigured ? "Python FastAPI Linked" : "Built-in Passive Mode"}
            </Badge>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              {data?.scanner.pythonConfigured
                ? `Connected to ${data.scanner.pythonUrl} with automatic Node.js passive fallback.`
                : "Running built-in DNS, TLS, HTTP header, and CT-log checks natively on Next.js. Set SCANNER_ENGINE_URL to connect the Python FastAPI port scanner."}
            </p>
          </div>
          <div className="border-t border-border pt-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              SSRF &amp; Auth Boundary Active
            </div>
          </div>
        </div>
      </div>

      {/* Team Members */}
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <div className="border-b border-border px-5 py-3.5 text-sm font-semibold text-slate-100">
          Workspace Members
        </div>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wider text-slate-400">
              <th className="px-5 py-3 font-medium">Name</th>
              <th className="px-5 py-3 font-medium">Email</th>
              <th className="px-5 py-3 font-medium">Role</th>
              <th className="px-5 py-3 font-medium">Last Login</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {data?.members.map((m) => (
              <tr key={m.id}>
                <td className="px-5 py-3 text-xs font-medium text-slate-100">{m.name}</td>
                <td className="px-5 py-3 text-xs text-slate-300">{m.email}</td>
                <td className="px-5 py-3">
                  <Badge variant="default">{m.role}</Badge>
                </td>
                <td className="px-5 py-3 text-xs text-slate-400">
                  {formatDateTime(m.lastLoginAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Audit Log */}
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <div className="border-b border-border px-5 py-3.5 text-sm font-semibold text-slate-100">
          Security &amp; Authorization Audit Log
        </div>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wider text-slate-400">
              <th className="px-5 py-3 font-medium">Action</th>
              <th className="px-5 py-3 font-medium">Actor</th>
              <th className="px-5 py-3 font-medium">Resource</th>
              <th className="px-5 py-3 font-medium">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {!data?.auditLogs.length ? (
              <tr>
                <td colSpan={4} className="px-5 py-6 text-center text-xs text-slate-500">
                  No audit events logged yet.
                </td>
              </tr>
            ) : (
              data.auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-5 py-3 font-mono text-xs text-sky-300">{l.action}</td>
                  <td className="px-5 py-3 text-xs text-slate-300">
                    {l.user?.email ?? "system"}
                  </td>
                  <td className="px-5 py-3 font-mono text-[11px] text-slate-400">
                    {l.resourceType}
                    {typeof l.metadata?.hostname === "string" ? ` (${l.metadata.hostname})` : ""}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-400">
                    {formatDateTime(l.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
