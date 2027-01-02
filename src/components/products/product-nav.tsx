"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MellenthMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/employees", label: "AI Employees" },
  { href: "/dare", label: "Break It" },
  { href: "/prometheus", label: "Prometheus" },
  { href: "/sentinel", label: "Sentinel" },
  { href: "/consentarkhe", label: "ConsentArkhe" },
  { href: "/aqw", label: "AQW" },
  { href: "/adsc", label: "ADSC" },
  { href: "/pay", label: "Pay / Invoice" },
  { href: "/investor", label: "Data Room" },
];

export function ProductNav() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-[#28171d] bg-[#060305]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" prefetch={false} className="flex items-center gap-2 shrink-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#3a2029] bg-[#060305]">
            <MellenthMark className="h-[18px] w-[18px]" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-[#f6f3f2]">
            Mellenth
          </span>
        </Link>

        <nav className="flex items-center gap-1 overflow-x-auto py-1">
          {LINKS.map((l) => {
            const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                  active
                    ? "bg-[#e11d2e]/15 text-[#ff8678] border border-[#e11d2e]/30"
                    : "text-[#9e9296] hover:bg-white/5 hover:text-[#f6f3f2]"
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/app"
          className="hidden sm:inline-flex shrink-0 items-center rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#f6f3f2] transition hover:bg-white/10"
        >
          Sentinel Console
        </Link>
      </div>
    </header>
  );
}
