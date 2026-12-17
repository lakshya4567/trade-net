import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Direction = "up" | "left" | "right";

const OFFSET: Record<Direction, string> = {
  up: "translate-y-6",
  left: "-translate-x-6",
  right: "translate-x-6",
};

/**
 * Slides content in as it scrolls into view. Content that is already on screen when the page
 * loads is never hidden, so text and cards do not wait on an animation.
 */
export function Reveal({ children, from = "up", className }: { children: ReactNode; from?: Direction; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"static" | "hidden" | "shown">("static");

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    setPhase("hidden");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setPhase("shown");
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        phase === "hidden" && `opacity-0 ${OFFSET[from]}`,
        phase === "shown" && "translate-x-0 translate-y-0 opacity-100 transition-all duration-700 ease-out",
        className,
      )}
    >
      {children}
    </div>
  );
}
