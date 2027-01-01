"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { MellenthLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [industry, setIndustry] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          organizationName,
          industry: industry || undefined,
          email,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Registration failed.");
        setLoading(false);
        return;
      }

      const signed = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      setLoading(false);
      if (signed?.error) {
        router.push("/login");
        return;
      }
      router.push("/app");
      router.refresh();
    } catch {
      setError("Network error while creating organization.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <Link href="/" className="mb-8">
        <MellenthLogo subtitle="Zero-Trust Sentinel Console" />
      </Link>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-xl">Create organization workspace</CardTitle>
          <CardDescription>
            Starts on the free Evaluation Workspace (2 verified domains, 10 scans/month).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Your name
                </label>
                <Input
                  id="reg-name"
                  required
                  placeholder="Priya Nair"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="reg-industry" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Industry (optional)
                </label>
                <Input
                  id="reg-industry"
                  placeholder="B2B SaaS / Fintech"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-org" className="mb-1.5 block text-xs font-medium text-slate-300">
                Organization name
              </label>
              <Input
                id="reg-org"
                required
                placeholder="Acme Security Pvt. Ltd."
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                Work email
              </label>
              <Input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                placeholder="security@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="mb-1.5 block text-xs font-medium text-slate-300">
                Password (min. 10 characters)
              </label>
              <Input
                id="reg-password"
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                placeholder="Create a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating workspace..." : "Create Workspace"}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-400">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-sky-400 hover:text-sky-300">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
