import { useCallback, useEffect, useMemo, useState } from "react";
import { HelpCircle, X, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

type TourStep = {
  target: string;
  title: string;
  body: string;
  placement?: "top" | "bottom";
};

const STEPS: TourStep[] = [
  { target: "brand", title: "Welcome to TradeNet", body: "This is your starting point. You can return to the homepage from the TradeNet logo." },
  { target: "marketplace-nav", title: "Explore the marketplace", body: "Browse assets listed by people and businesses. Open a listing to see its details and available trade methods." },
  { target: "search", title: "Search for what you need", body: "Search by product, category or keyword to find relevant listings." },
  { target: "ai-assistant", title: "Meet the AI assistant", body: "Ask the assistant to help discover listings. It uses the marketplace listings available on TradeNet." },
  { target: "list-asset", title: "List an asset", body: "Create a listing for something you want to sell, exchange or offer to other members." },
  { target: "trade-methods", title: "More than buying and selling", body: "TradeNet supports item swaps, item plus cash, direct purchases, Trade Credits and auctions." },
  { target: "latest-listings", title: "Discover real listings", body: "Explore the latest assets and open a listing to learn more or make an offer." },
];

const STORAGE_KEY = "tradenet-guided-tour-v1";

function isVisible(element: HTMLElement) {
  const style = window.getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
}

export function GuidedTour() {
  const [welcome, setWelcome] = useState(false);
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null);
  const [hasSeen, setHasSeen] = useState(true);

  useEffect(() => {
    try {
      const seen = window.localStorage.getItem(STORAGE_KEY) === "done";
      setHasSeen(seen);
      if (!seen) setWelcome(true);
    } catch {
      setHasSeen(true);
    }
  }, []);

  const finish = useCallback(() => {
    setActive(false);
    setWelcome(false);
    setTargetElement(null);
    try { window.localStorage.setItem(STORAGE_KEY, "done"); } catch { /* storage may be unavailable */ }
    setHasSeen(true);
  }, []);

  const start = useCallback(() => {
    setWelcome(false);
    setIndex(0);
    setActive(true);
  }, []);

  useEffect(() => {
    if (!active) return;
    const step = STEPS[index];
    const target = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (!target || !isVisible(target)) {
      const nextVisible = STEPS.findIndex((candidate, candidateIndex) => {
        const element = document.querySelector<HTMLElement>(`[data-tour="${candidate.target}"]`);
        return candidateIndex >= index && !!element && isVisible(element);
      });
      if (nextVisible >= 0 && nextVisible !== index) {
        setIndex(nextVisible);
        return;
      }
      setTargetElement(null);
      setPosition({ top: 0, left: 0 });
      return;
    }

    setTargetElement(target);
    target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    const update = () => {
      const rect = target.getBoundingClientRect();
      const width = Math.min(340, window.innerWidth - 32);
      const left = Math.max(16, Math.min(window.innerWidth - width - 16, rect.left + rect.width / 2 - width / 2));
      const below = rect.bottom + 16 + 190 < window.innerHeight;
      setPosition({
        top: below ? Math.min(window.innerHeight - 210, rect.bottom + 14) : Math.max(16, rect.top - 204),
        left,
      });
    };
    const frame = window.requestAnimationFrame(update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [active, index]);

  useEffect(() => {
    if (!targetElement) return;
    targetElement.classList.add("tn-tour-target");
    return () => targetElement.classList.remove("tn-tour-target");
  }, [targetElement]);

  const current = STEPS[index];
  const progress = useMemo(() => Math.round(((index + 1) / STEPS.length) * 100), [index]);

  return (
    <>
      <Button
        type="button"
        variant="glass"
        size="icon"
        onClick={() => { setWelcome(true); setActive(false); }}
        aria-label="Help and guided tour"
        title="Take a guided tour"
        className="fixed bottom-5 right-5 z-[80] size-11 rounded-full shadow-xl"
      >
        <HelpCircle className="size-5" />
      </Button>

      {welcome && !active ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="tn-tour-welcome-title">
          <div className="glass glass-sheen w-full max-w-md rounded-3xl border border-border p-7 shadow-2xl">
            <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Sparkles /></div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">TradeNet walkthrough</p>
            <h2 id="tn-tour-welcome-title" className="mt-2 text-2xl font-bold">Welcome! Let's take a quick tour.</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">We'll point out the main areas of TradeNet and explain how buying, selling and exchanging work. You can skip the tour or restart it whenever you need.</p>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={finish}>Skip for now</Button>
              <Button onClick={start}>Start tour <ChevronRight className="ml-1 size-4" /></Button>
            </div>
          </div>
        </div>
      ) : null}

      {active ? (
        <>
          <div className="fixed inset-0 z-[90] bg-black/60 transition-opacity" aria-hidden="true" onClick={finish} />
          {targetElement ? (
            <div className="pointer-events-none fixed z-[91] rounded-xl border-2 border-primary shadow-[0_0_0_4px_rgba(255,255,255,0.18),0_0_35px_rgba(255,255,255,0.25)]" style={{
              top: targetElement.getBoundingClientRect().top - 6,
              left: targetElement.getBoundingClientRect().left - 6,
              width: targetElement.getBoundingClientRect().width + 12,
              height: targetElement.getBoundingClientRect().height + 12,
            }} />
          ) : null}
          <section className="glass glass-sheen fixed z-[95] w-[min(340px,calc(100vw-32px))] rounded-3xl border border-white/20 p-5 text-foreground shadow-[0_24px_80px_-28px_rgba(0,0,0,0.7)] backdrop-blur-2xl" style={{ top: position.top, left: position.left }} role="dialog" aria-modal="true" aria-labelledby="tn-tour-title">
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">Guided tour · {index + 1} of {STEPS.length}</span>
              <button type="button" onClick={finish} aria-label="Close tour" className="rounded-full p-1.5 text-muted-foreground hover:bg-foreground/10"><X className="size-4" /></button>
            </div>
            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} /></div>
            <h2 id="tn-tour-title" className="text-lg font-bold">{current.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{current.body}</p>
            {!targetElement ? <p className="mt-2 text-xs text-muted-foreground">This feature may be hidden at this screen size. Continue to the next step.</p> : null}
            <div className="mt-5 flex items-center justify-between">
              <Button size="sm" variant="ghost" onClick={finish}>Skip tour</Button>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={index === 0} onClick={() => setIndex((value) => Math.max(0, value - 1))}><ChevronLeft className="size-4" /> Back</Button>
                <Button size="sm" onClick={() => index === STEPS.length - 1 ? finish() : setIndex((value) => Math.min(STEPS.length - 1, value + 1))}>{index === STEPS.length - 1 ? "Finish" : "Next"} <ChevronRight className="size-4" /></Button>
              </div>
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
