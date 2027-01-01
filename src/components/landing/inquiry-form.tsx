"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { CheckCircle2 } from "lucide-react";

export function InquiryForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [domain, setDomain] = useState("");
  const [packageInterest, setPackageInterest] = useState("snapshot_9999");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          company,
          domain: domain || undefined,
          packageInterest,
          message: message || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to submit your request.");
      } else {
        setSuccess(data.message ?? "Request received.");
        setName("");
        setEmail("");
        setCompany("");
        setDomain("");
        setMessage("");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-6 text-emerald-100">
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          Engagement Request Logged
        </div>
        <p className="mt-2 text-sm text-emerald-200/90">{success}</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4 border-emerald-500/40 text-emerald-100 hover:bg-emerald-500/20"
          onClick={() => setSuccess(null)}
        >
          Submit another request
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Full name
          </label>
          <Input
            required
            placeholder="Aryan Ahlawat"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Work email
          </label>
          <Input
            required
            type="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Company / Organization
          </label>
          <Input
            required
            placeholder="Acme Fintech Pvt. Ltd."
            value={company}
            onChange={(e) => setCompany(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Primary domain (optional)
          </label>
          <Input
            placeholder="company.com"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-slate-300">
          Commercial engagement
        </label>
        <Select
          value={packageInterest}
          onChange={(e) => setPackageInterest(e.target.value)}
        >
          <option value="snapshot_9999">72-Hour External Exposure Snapshot (₹9,999)</option>
          <option value="remediation">Remediation Engagement (₹29,999–₹75,000+)</option>
          <option value="continuous_15k">Continuous Monitoring (₹15,000/month)</option>
          <option value="continuous_40k">Continuous Monitoring Pro (₹40,000/month)</option>
          <option value="other">Other Mellenth portfolio inquiry</option>
        </Select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-slate-300">
          Scope notes or timeline
        </label>
        <Textarea
          placeholder="Tell us about your domains, compliance deadline, or security goals."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>

      {error && (
        <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? "Submitting..." : "Request Authorized Assessment"}
      </Button>
      <p className="text-xs text-slate-500">
        No scan ever runs from this form. Domain ownership verification and written authorization are required inside the Sentinel workspace.
      </p>
    </form>
  );
}
