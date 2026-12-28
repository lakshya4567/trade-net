import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("tradenet-logo inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 64 64" className="size-9 shrink-0" role="img" aria-label="TradeNet">
        <path d="M8 10h39l9 9H27l29 29-10 9-29-29v18H8V10Z" fill="#FFD500" />
        <path d="M37 10h10l9 9H46l-9-9Z" fill="#F4B900" />
      </svg>
      <span className="font-display text-[1.35rem] font-extrabold tracking-[-0.045em] leading-none">
        <span className="logo-word">Trade</span><span className="logo-accent">Net</span>
      </span>
    </span>
  );
}
