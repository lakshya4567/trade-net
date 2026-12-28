import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("tradenet-logo inline-flex items-center gap-2.5", className)}>
      <img
        src="/favicon.ico"
        alt=""
        aria-hidden="true"
        className="size-12 shrink-0 object-contain"
      />
      <span className="font-display text-[1.35rem] font-extrabold tracking-[-0.045em] leading-none">
        <span className="logo-word">Trade</span><span className="logo-accent">Net</span>
      </span>
    </span>
  );
}
