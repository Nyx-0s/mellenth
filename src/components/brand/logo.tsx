import { Shield } from "lucide-react";
import { cn } from "@/lib/utils";

export function MellenthLogo({
  subtitle,
  compact = false,
  className,
}: {
  subtitle?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700/80 bg-slate-900 text-sky-400">
        <Shield className="h-4 w-4" strokeWidth={2.2} />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-tight text-slate-100">
            Mellenth
          </div>
          {subtitle && (
            <div className="text-[11px] font-medium text-slate-400">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
