import { cn } from "@/lib/utils";

export function MellenthMark({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="11 7 42 50"
      fill="none"
      aria-hidden="true"
      className={cn("h-4 w-4", className)}
    >
      <polygon points="12.5,8 17.3,21 17.3,29.5 12.5,22" fill="#b8b6b5" />
      <polygon points="51.5,8 46.7,21 46.7,29.5 51.5,22" fill="#b8b6b5" />
      <polygon points="12.5,22 17.3,29.5 17.3,45 22,53 12.5,45" fill="#f0eeec" />
      <polygon points="51.5,22 46.7,29.5 46.7,45 42,53 51.5,45" fill="#f0eeec" />
      <polygon points="17.3,29.5 22,32.5 22,53 17.3,45" fill="#d0cecd" />
      <polygon points="46.7,29.5 42,32.5 42,53 46.7,45" fill="#d0cecd" />
      <polygon points="12.5,8 31.2,28.5 31.2,36.2 17.3,21" fill="#f6f3f2" />
      <polygon points="51.5,8 32.8,28.5 32.8,36.2 46.7,21" fill="#f6f3f2" />
      <polygon points="17.3,21 31.2,36.2 31.2,43.2 22,32.5" fill="#c8c6c5" />
      <polygon points="46.7,21 32.8,36.2 32.8,43.2 42,32.5" fill="#c8c6c5" />
      <rect x="31.05" y="8" width="1.9" height="48" fill="#e11d2e" />
    </svg>
  );
}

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
      <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#2d1a22] bg-[#060305]">
        <MellenthMark className="h-5 w-5" />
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
