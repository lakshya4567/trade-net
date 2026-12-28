import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("tradenet-logo inline-flex items-center gap-[1px]", className)}>
      <span className="relative size-12 shrink-0 overflow-hidden md:size-14" aria-hidden="true">
        <img
          src="/logo.png"
          alt=""
          className="absolute left-1/2 top-1/2 size-[168px] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain"
        />
      </span>
      <span className="font-display text-[1.5rem] md:text-[1.75rem] font-extrabold tracking-[-0.045em] leading-none">
        <span className="logo-word">Trade</span><span className="logo-accent">Net</span>
      </span>
    </span>
  );
}
