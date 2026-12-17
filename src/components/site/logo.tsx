import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 64 64" className="size-8 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="16" className="fill-card stroke-border" strokeWidth="1.5" />
        <path
          d="M14 22h22l-6-6M50 42H28l6 6"
          fill="none"
          className="stroke-primary"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="font-display text-xl font-bold tracking-tight">
        Trade<span className="text-primary">Net</span>
      </span>
    </span>
  );
}
