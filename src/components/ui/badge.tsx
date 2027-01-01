import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider transition-colors",
  {
    variants: {
      variant: {
        default: "border-slate-700 bg-slate-800/80 text-slate-200",
        verified: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
        pending: "border-amber-500/30 bg-amber-500/10 text-amber-300",
        failed: "border-red-500/30 bg-red-500/10 text-red-300",
        critical: "border-red-500/35 bg-red-500/15 text-red-300",
        high: "border-orange-500/35 bg-orange-500/15 text-orange-300",
        medium: "border-amber-500/35 bg-amber-500/15 text-amber-300",
        low: "border-sky-500/35 bg-sky-500/15 text-sky-300",
        info: "border-slate-600/40 bg-slate-500/15 text-slate-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function severityVariant(severity: string): BadgeProps["variant"] {
  if (severity === "critical") return "critical";
  if (severity === "high") return "high";
  if (severity === "medium") return "medium";
  if (severity === "low") return "low";
  return "info";
}
