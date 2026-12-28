import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("tradenet-logo inline-flex items-center gap-[1px]", className)}>
      <img
        src="/logo.png"
        alt=""
        aria-hidden="true"
        className="size-16 shrink-0 object-contain md:size-[120px]"
      />
      <span className="font-display text-[1.5rem] md:text-[1.75rem] font-extrabold tracking-[-0.045em] leading-none">
        <span className="logo-word">Trade</span><span className="logo-accent">Net</span>
      </span>
    </span>
  );
}
