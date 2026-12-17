import type { ReactNode } from "react";
import { ArrowLeftRight, Banknote, Coins, Gavel, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { METHODS, type MethodKey } from "@/lib/format";

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">{children}</p>;
}

export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-5 py-10 sm:px-8 sm:py-14", className)}>{children}</div>;
}

export function PageTitle({ eyebrow, title, intro }: { eyebrow?: string; title: string; intro?: string }) {
  return (
    <header className="max-w-3xl">
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h1 className="mt-3 text-4xl font-bold sm:text-5xl">{title}</h1>
      {intro ? <p className="mt-4 text-lg text-muted-foreground">{intro}</p> : null}
    </header>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="glass rounded-3xl px-6 py-14 text-center">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-muted-foreground">{body}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Pill({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "gold" | "good" | "bad"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
        tone === "neutral" && "border-border bg-foreground/5 text-foreground",
        tone === "gold" && "border-primary/40 bg-primary/10 text-primary",
        tone === "good" && "border-success/40 bg-success/10 text-success",
        tone === "bad" && "border-destructive/40 bg-destructive/10 text-destructive",
        className,
      )}
    >
      {children}
    </span>
  );
}

const METHOD_ICON: Record<MethodKey, ReactNode> = {
  exchange: <ArrowLeftRight className="size-3.5" aria-hidden="true" />,
  exchange_cash: (
    <span className="inline-flex items-center" aria-hidden="true">
      <ArrowLeftRight className="size-3.5" />
      <Plus className="size-3" />
    </span>
  ),
  cash: <Banknote className="size-3.5" aria-hidden="true" />,
  credits: <Coins className="size-3.5" aria-hidden="true" />,
};

export function MethodPills({ methods, auction, compact }: { methods: MethodKey[]; auction?: boolean; compact?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {auction ? (
        <Pill tone="gold">
          <Gavel className="size-3.5" aria-hidden="true" />
          Auction
        </Pill>
      ) : null}
      {methods.map((key) => {
        const method = METHODS.find((entry) => entry.key === key);
        if (!method) return null;
        return (
          <Pill key={key}>
            {METHOD_ICON[key]}
            {compact ? method.short : method.label}
          </Pill>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold">{label}</span>
      {children}
      {hint ? <span className="block text-sm text-muted-foreground">{hint}</span> : null}
    </label>
  );
}
