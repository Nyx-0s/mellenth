"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Activity,
  Bot,
  CreditCard,
  FileDown,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Server,
  Settings,
  ShieldAlert,
  X,
} from "lucide-react";
import { MellenthLogo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/app", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/employees", label: "AI Employees", icon: Bot },
  { href: "/app/domains", label: "Domains & Verify", icon: Globe },
  { href: "/app/assets", label: "Asset Inventory", icon: Server },
  { href: "/app/findings", label: "Findings", icon: ShieldAlert },
  { href: "/app/scans", label: "Scans & History", icon: Activity },
  { href: "/app/reports", label: "PDF Reports", icon: FileDown },
  { href: "/app/billing", label: "Billing & Plan", icon: CreditCard },
  { href: "/app/settings", label: "Settings & Audit", icon: Settings },
];

interface SidebarShellProps {
  organizationName: string;
  userName: string;
  userEmail: string;
  userRole: string;
  children: React.ReactNode;
}

export function SidebarShell({
  organizationName,
  userName,
  userEmail,
  userRole,
  children,
}: SidebarShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-border px-5">
        <Link href="/app" onClick={() => setMobileOpen(false)}>
          <MellenthLogo subtitle="Zero-Trust Sentinel" />
        </Link>
        <button
          className="text-slate-400 hover:text-slate-100 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-border/70 px-5 py-3.5">
        <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
          Organization
        </div>
        <div className="mt-0.5 truncate text-sm font-medium text-slate-100">
          {organizationName}
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-sky-500/12 text-sky-300"
                  : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-slate-200">
              {userName}
            </div>
            <div className="truncate text-[11px] text-slate-500">
              {userEmail}
            </div>
          </div>
          <span className="rounded border border-slate-700 bg-slate-800/70 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
            {userRole}
          </span>
        </div>
        <button
          onClick={() => signOut({ callbackUrl: "/" })}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-border bg-transparent px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-slate-100"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-[#0a0f1a] lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-border bg-[#0a0f1a]">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-slate-100">
            {organizationName}
          </span>
          <div className="w-8" />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
