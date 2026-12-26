import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("tradenet-logo inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 64 64" className="size-9 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="18" className="logo-mark-bg" />
        <path
          d="M13 23h27l-7-7M51 41H24l7 7"
          fill="none"
          className="logo-mark-line"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="font-display text-[1.35rem] font-extrabold tracking-[-0.045em] leading-none">
        <span className="logo-word">Trade</span><span className="logo-accent">Net</span>
      </span>
    </span>
  );
}
