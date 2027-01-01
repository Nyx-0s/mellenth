"use client";

import { useEffect, useState } from "react";
import { Check, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SENTINEL_PLANS, type PlanId } from "@/lib/plans";
import { formatDateTime, formatInr } from "@/lib/utils";

interface BillingPayload {
  subscription: {
    plan: string;
    status: string;
    domainLimit: number;
    scansPerMonth: number;
    priceInr: number;
    billingCycle: string;
  } | null;
  usage: {
    domainsUsed: number;
    domainLimit: number;
    scansUsed: number;
    scansPerMonth: number;
  };
  requests: Array<{
    id: string;
    plan: string;
    amountInr: number;
    status: string;
    createdAt: string;
  }>;
}

export default function BillingPage() {
  const [data, setData] = useState<BillingPayload | null>(null);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/billing");
    setData(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  async function requestUpgrade(plan: PlanId) {
    setBusyPlan(plan);
    setMessage(null);
    const res = await fetch("/api/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan }),
    });
    const out = await res.json();
    setBusyPlan(null);
    setMessage(out.message ?? out.error ?? "Request submitted.");
    load();
  }

  const currentPlanId = (data?.subscription?.plan ?? "trial") as PlanId;
  const currentPlan = SENTINEL_PLANS[currentPlanId] ?? SENTINEL_PLANS.trial;
  const paidPlans: PlanId[] = ["snapshot", "remediation", "continuous_starter", "continuous_pro"];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Subscription &amp; Billing
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage plan limits, track scan usage, and request commercial Snapshot, Remediation, or Continuous Monitoring packages.
        </p>
      </div>

      {message && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {message}
        </div>
      )}

      {/* Current Plan & Usage */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Plan</span>
            <CreditCard className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 text-lg font-semibold text-slate-100">
            {currentPlan.name}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {currentPlan.priceLabel} · Status:{" "}
            <span className="text-emerald-400">{data?.subscription?.status ?? "active"}</span>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Domain Allowance</span>
            <span className="font-mono text-slate-200">
              {data?.usage.domainsUsed ?? 0} / {data?.usage.domainLimit ?? 2}
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-sky-500"
              style={{
                width: `${Math.min(
                  100,
                  ((data?.usage.domainsUsed ?? 0) / Math.max(1, data?.usage.domainLimit ?? 2)) * 100
                )}%`,
              }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">Registered domains in workspace</p>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Monthly Scan Quota</span>
            <span className="font-mono text-slate-200">
              {data?.usage.scansUsed ?? 0} / {data?.usage.scansPerMonth ?? 10}
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-emerald-500"
              style={{
                width: `${Math.min(
                  100,
                  ((data?.usage.scansUsed ?? 0) / Math.max(1, data?.usage.scansPerMonth ?? 10)) * 100
                )}%`,
              }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">Resets on the 1st of each month</p>
        </div>
      </div>

      {/* Commercial Plans */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {paidPlans.map((id) => {
          const p = SENTINEL_PLANS[id];
          const isCurrent = currentPlanId === id;
          return (
            <div
              key={p.id}
              className={`flex flex-col rounded-lg border p-5 ${
                p.recommended ? "border-sky-500/40 bg-[#0f1729]" : "border-border bg-card"
              }`}
            >
              <div className="text-sm font-semibold text-slate-100">{p.name}</div>
              <div className="mt-2 text-xl font-semibold text-slate-50">{p.priceLabel}</div>
              <ul className="mt-4 flex-1 space-y-2 text-xs text-slate-300">
                {p.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-1.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
              <Button
                className="mt-5 w-full"
                size="sm"
                variant={isCurrent ? "secondary" : p.recommended ? "default" : "outline"}
                disabled={isCurrent || busyPlan === p.id}
                onClick={() => requestUpgrade(p.id)}
              >
                {isCurrent ? "Active Plan" : busyPlan === p.id ? "Submitting..." : p.ctaLabel}
              </Button>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-slate-400">
        Pay directly via UPI, Bank Transfer (NEFT/IMPS/RTGS/SWIFT), or PayPal.me on{" "}
        <a href="/pay" className="font-medium text-sky-400 hover:underline">
          mellenth.tech/pay
        </a>{" "}
        and submit your UTR or PayPal transaction ID for verification. No card is charged directly in this workspace.
      </p>

      {/* Request History */}
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <div className="border-b border-border px-5 py-3.5 text-sm font-semibold text-slate-100">
          Billing &amp; Upgrade Requests
        </div>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wider text-slate-400">
              <th className="px-5 py-3 font-medium">Plan</th>
              <th className="px-5 py-3 font-medium">Amount</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Requested</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {!data?.requests?.length ? (
              <tr>
                <td colSpan={4} className="px-5 py-6 text-center text-xs text-slate-500">
                  No billing requests yet.
                </td>
              </tr>
            ) : (
              data.requests.map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-3 text-xs text-slate-100">
                    {SENTINEL_PLANS[r.plan as PlanId]?.name ?? r.plan}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-200">
                    {formatInr(r.amountInr)}
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant={r.status === "paid" ? "verified" : "pending"}>
                      {r.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-400">
                    {formatDateTime(r.createdAt)}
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
