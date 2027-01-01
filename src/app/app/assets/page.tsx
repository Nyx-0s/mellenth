"use client";

import { useEffect, useState } from "react";
import { Search, Server } from "lucide-react";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

interface AssetItem {
  id: string;
  hostname: string;
  assetType: string;
  ipAddresses: string[];
  openPorts: Array<{ port: number; service: string; severity: string }>;
  httpStatus: number | null;
  pageTitle: string | null;
  serverHeader: string | null;
  technologies: string[];
  tlsIssuer: string | null;
  tlsProtocol: string | null;
  tlsExpiresAt: string | null;
  isLive: boolean;
  domain: { hostname: string };
  _count: { findings: number };
}

export default function AssetsPage() {
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [assetType, setAssetType] = useState("all");

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (assetType !== "all") params.set("assetType", assetType);
      const res = await fetch(`/api/assets?${params.toString()}`);
      const data = await res.json();
      setAssets(data.assets ?? []);
      setLoading(false);
    }, 180);
    return () => clearTimeout(timer);
  }, [q, assetType]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Asset Inventory
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Root domains, passively discovered subdomains, resolved IPs, TLS metadata, and exposed ports.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <Input
            placeholder="Search hostname or page title..."
            className="pl-9"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Select
          className="sm:w-52"
          value={assetType}
          onChange={(e) => setAssetType(e.target.value)}
        >
          <option value="all">All asset types</option>
          <option value="root_domain">Root domains</option>
          <option value="subdomain">Subdomains</option>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wider text-slate-400">
              <th className="px-4 py-3 font-medium">Hostname</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">IPs</th>
              <th className="px-4 py-3 font-medium">HTTP / Tech</th>
              <th className="px-4 py-3 font-medium">TLS</th>
              <th className="px-4 py-3 font-medium">Ports</th>
              <th className="px-4 py-3 font-medium text-right">Findings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                  Loading asset inventory...
                </td>
              </tr>
            ) : assets.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-xs text-slate-500">
                  <Server className="mx-auto mb-2 h-5 w-5 text-slate-600" />
                  No assets discovered yet. Run an authorized scan on a verified domain.
                </td>
              </tr>
            ) : (
              assets.map((a) => (
                <tr key={a.id} className="transition hover:bg-slate-900/50">
                  <td className="px-4 py-3.5">
                    <div className="font-mono text-xs font-medium text-slate-100">
                      {a.hostname}
                    </div>
                    {a.pageTitle && (
                      <div className="mt-0.5 max-w-[240px] truncate text-[11px] text-slate-500">
                        {a.pageTitle}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant={a.assetType === "root_domain" ? "low" : "default"}>
                      {a.assetType === "root_domain" ? "Root" : "Subdomain"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-300">
                    {Array.isArray(a.ipAddresses) && a.ipAddresses.length > 0
                      ? a.ipAddresses.slice(0, 2).join(", ")
                      : "—"}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="text-xs text-slate-200">
                      {a.httpStatus ? `HTTP ${a.httpStatus}` : a.isLive ? "Live" : "Observed"}
                    </div>
                    {Array.isArray(a.technologies) && a.technologies.length > 0 && (
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {a.technologies.join(" · ")}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-300">
                    {a.tlsProtocol ? (
                      <>
                        <div>{a.tlsProtocol}</div>
                        <div className="text-[11px] text-slate-500">
                          {a.tlsIssuer ?? ""}
                          {a.tlsExpiresAt ? ` · exp ${formatDate(a.tlsExpiresAt)}` : ""}
                        </div>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-300">
                    {Array.isArray(a.openPorts) && a.openPorts.length > 0
                      ? a.openPorts.map((p) => `${p.port}/${p.service}`).join(", ")
                      : "—"}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-200">
                    {a._count.findings}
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
