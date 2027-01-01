import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOrgSession } from "@/lib/auth";
import { SidebarShell } from "@/components/app/sidebar-shell";
import { ProductNav } from "@/components/products/product-nav";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Show a clear setup notice instead of crashing if DATABASE_URL / AUTH_SECRET are not yet configured in Vercel.
  if (!process.env.DATABASE_URL || !process.env.AUTH_SECRET) {
    return (
      <div className="min-h-screen bg-[#060305] text-[#f6f3f2]">
        <ProductNav />
        <main className="mx-auto max-w-2xl px-6 py-20">
          <div className="rounded-lg border border-amber-500/35 bg-[#0e070a] p-8">
            <div className="font-mono text-xs uppercase tracking-wider text-amber-400">
              PostgreSQL Setup Required for Multi-Tenant Console
            </div>
            <h1 className="mt-2 text-2xl font-semibold text-white">
              Zero-Trust Sentinel SaaS Console
            </h1>
            <p className="mt-3 text-sm leading-6 text-[#9e9296]">
              The multi-tenant dashboard requires <code className="text-sky-300">DATABASE_URL</code> and{" "}
              <code className="text-sky-300">AUTH_SECRET</code> in your Vercel environment settings.
              Once attached, run <code className="text-emerald-300">npx prisma db push</code> to initialize all 11 tables.
            </p>
            <p className="mt-4 text-sm text-[#d5c8cc]">
              All other live Mellenth product engines work immediately with zero database required:
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <Link href="/prometheus" className="rounded border border-[#3a2029] px-3 py-1.5 hover:bg-white/5">Prometheus</Link>
              <Link href="/consentarkhe" className="rounded border border-[#3a2029] px-3 py-1.5 hover:bg-white/5">ConsentArkhe</Link>
              <Link href="/aqw" className="rounded border border-[#3a2029] px-3 py-1.5 hover:bg-white/5">AQW</Link>
              <Link href="/adsc" className="rounded border border-[#3a2029] px-3 py-1.5 hover:bg-white/5">ADSC</Link>
              <Link href="/investor" className="rounded bg-[#e11d2e] px-3 py-1.5 font-medium text-white">Data Room</Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const session = await requireOrgSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <SidebarShell
      organizationName={session.user.organizationName}
      userName={session.user.name ?? "User"}
      userEmail={session.user.email ?? ""}
      userRole={session.user.role}
    >
      {children}
    </SidebarShell>
  );
}
