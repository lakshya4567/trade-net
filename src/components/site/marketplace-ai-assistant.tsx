import { useState, type FormEvent } from "react";
import { Bot, LoaderCircle, Send, Sparkles, X } from "lucide-react";
import { askMarketplaceAssistant } from "@/lib/marketplace-assistant.functions";
import { ListingCard } from "@/components/listing/listing-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  listings?: Awaited<ReturnType<typeof askMarketplaceAssistant>>["listings"];
  total?: number;
};

const SUGGESTIONS = [
  "Find a laptop under ₹25,000 for coding",
  "Show me furniture available for exchange",
  "What are the best-value cameras?",
];

export function MarketplaceAIAssistant({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (event?: FormEvent, suggested?: string) => {
    event?.preventDefault();
    const message = (suggested ?? input).trim();
    if (!message || busy) return;
    const previous = messages;
    setMessages((current) => [...current, { role: "user", content: message }]);
    setInput("");
    setError("");
    setBusy(true);
    try {
      const result = await askMarketplaceAssistant({
        data: {
          message,
          history: previous.slice(-10).map(({ role, content }) => ({ role, content })),
        },
      });
      setMessages((current) => [...current, {
        role: "assistant",
        content: result.reply,
        listings: result.listings,
        total: result.total,
      }]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setMessages([]);
    setInput("");
    setError("");
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex h-dvh w-full flex-col gap-0 border-border bg-background/95 p-0 backdrop-blur-2xl sm:max-w-xl">
        <SheetHeader className="border-b border-border px-5 py-5 pr-14 text-left">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow">
              <Sparkles className="size-5" />
            </span>
            <div className="min-w-0">
              <SheetTitle className="font-display text-xl">TradeNet AI</SheetTitle>
              <SheetDescription>Find items and understand listings</SheetDescription>
            </div>
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
              <span className="size-1.5 rounded-full bg-primary" /> Shopping assistant
            </span>
          </div>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-5" aria-live="polite">
          {messages.length === 0 ? (
            <div className="flex min-h-full flex-col justify-center">
              <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
                <Bot className="size-8" />
              </div>
              <h3 className="mt-5 text-center font-display text-2xl font-bold">What are you looking for?</h3>
              <p className="mx-auto mt-2 max-w-sm text-center text-sm text-muted-foreground">
                Describe what you need in your own words. I’ll search real TradeNet listings and help you understand the options.
              </p>
              <div className="mt-7 grid gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void send(undefined, suggestion)}
                    className="glass rounded-2xl px-4 py-3 text-left text-sm transition-colors hover:border-primary/40 hover:bg-primary/5"
                  >
                    <span className="mr-2 text-primary">✦</span>{suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => (
              <div key={index} className={message.role === "user" ? "ml-auto max-w-[88%]" : "mr-auto max-w-full"}>
                <div className={message.role === "user"
                  ? "rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm font-medium text-primary-foreground"
                  : "rounded-2xl rounded-bl-md border border-border bg-card px-4 py-3 text-sm leading-relaxed"}>
                  {message.content}
                </div>
                {message.role === "assistant" && message.total !== undefined ? (
                  <div className="mt-3">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {message.total} {message.total === 1 ? "matching listing" : "matching listings"}
                    </p>
                    {message.listings?.length ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {message.listings.map((listing) => <ListingCard key={listing.id} listing={listing} priority />)}
                      </div>
                    ) : (
                      <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
                        No exact matches yet. You can try a wider budget or a different keyword.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            ))
          )}
          {busy ? (
            <div className="mr-auto flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin text-primary" /> Searching TradeNet…
            </div>
          ) : null}
          {error ? (
            <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div>
          ) : null}
        </div>

        <div className="border-t border-border bg-background/90 p-4 sm:p-5">
          {messages.length > 0 ? (
            <div className="mb-3 flex justify-end">
              <Button type="button" variant="ghost" size="sm" onClick={reset} disabled={busy}>New conversation</Button>
            </div>
          ) : null}
          <form onSubmit={(event) => void send(event)} className="flex items-center gap-2 rounded-2xl border border-border bg-card p-2 shadow-inner focus-within:border-primary/50">
            <Input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about an item or describe what you need…"
              aria-label="Message TradeNet AI"
              className="h-11 min-w-0 flex-1 border-0 bg-transparent shadow-none focus-visible:ring-0"
              disabled={busy}
            />
            <Button type="submit" size="icon" className="size-11 shrink-0 rounded-xl" disabled={busy || !input.trim()} aria-label="Send message">
              {busy ? <LoaderCircle className="animate-spin" /> : <Send />}
            </Button>
          </form>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            AI uses listing information provided on TradeNet. Always confirm details with the seller.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
