import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeftRight, Banknote, Coins, Gavel, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell, PageTitle } from "@/components/site/bits";
import { Reveal } from "@/components/site/reveal";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: "How trading works — TradeNet" },
      { name: "description", content: "The five ways to trade on TradeNet: item for item, item plus cash, cash, Trade Credits and auctions — and how a trade is confirmed." },
      { property: "og:title", content: "How trading works — TradeNet" },
      { property: "og:description", content: "Item for item, item plus cash, cash, Trade Credits and auctions, explained." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HowItWorks,
});

const METHODS = [
  {
    icon: ArrowLeftRight,
    title: "Item for item",
    summary: "A direct exchange.",
    example: "You offer your road bicycle for someone's camera. If both agree, the two items swap owners.",
    points: ["Offer one or several of your own listed items.", "You can also ask for more than one item from the same owner.", "No money has to change hands."],
  },
  {
    icon: Plus,
    title: "Item plus cash",
    summary: "An exchange with cash to balance it.",
    example: "Your laptop is suggested at ₹60,000 and their camera at ₹92,000. You offer the laptop plus ₹30,000.",
    points: ["Either side can add cash.", "The amount is whatever the two of you agree, not a figure TradeNet sets.", "The cash amount is recorded as part of the agreed terms."],
  },
  {
    icon: Banknote,
    title: "Cash for item",
    summary: "Conventional buying and selling.",
    example: "You offer ₹25,000 for an armchair suggested at ₹28,000. The owner can accept, reject or counter.",
    points: ["Make an offer at, above or below the suggested value.", "Online payment is not available yet, so cash is settled directly between the two of you."],
  },
  {
    icon: Coins,
    title: "Trade Credits",
    summary: "Platform credits used under defined rules.",
    example: "An owner who accepts credits can be offered 500 Trade Credits as part of a deal.",
    points: ["Credits are not cash and have no guaranteed money value.", "They move only when a trade is completed, and every change is recorded in your ledger.", "Only owners who switch credits on for a listing can be offered them."],
  },
  {
    icon: Gavel,
    title: "Auctions",
    summary: "Members compete by submitting offers.",
    example: "A seller runs a 7-day auction. Members bid cash, their own items, or both.",
    points: ["A bid cannot be withdrawn or reduced — only improved.", "The seller can end early, choose the offer that suits them, or reject all offers.", "A winning bidder who does not follow through may face a penalty under the published policy."],
  },
];

const FLOW = [
  { title: "An offer is made", body: "Built from items, cash and credits. Fees that would apply are shown before you send it." },
  { title: "The other side responds", body: "Accept, reject or counter with different terms. Every step is kept in the offer history." },
  { title: "Terms are agreed", body: "Accepting creates a trade and holds the items so they cannot be offered elsewhere." },
  { title: "Both sides confirm", body: "A trade is marked completed only after both people confirm the exchange happened. Until then either can cancel or open a dispute." },
];

function HowItWorks() {
  return (
    <PageShell>
      <PageTitle
        eyebrow="How it works"
        title="Five ways to trade, one clear process"
        intro="Every listing shows which methods its owner accepts. Pick the one that fits, or combine them in a single offer."
      />
      <div className="mt-12 space-y-5">
        {METHODS.map((method, index) => (
          <Reveal key={method.title} from={index % 2 === 0 ? "left" : "right"}>
            <section className="glass grid gap-6 rounded-3xl p-7 md:grid-cols-[auto_1fr_1fr] md:items-start md:p-9">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                <method.icon className="size-7" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-2xl font-semibold">{method.title}</h2>
                <p className="mt-1 text-lg text-muted-foreground">{method.summary}</p>
                <p className="mt-4 rounded-2xl border border-border bg-foreground/[0.03] p-4">
                  <span className="font-semibold text-primary">Example. </span>
                  {method.example}
                </p>
              </div>
              <ul className="space-y-3 text-muted-foreground">
                {method.points.map((point) => (
                  <li key={point} className="flex gap-3">
                    <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            </section>
          </Reveal>
        ))}
      </div>

      <h2 className="mt-20 text-4xl font-bold">From offer to completed trade</h2>
      <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FLOW.map((step, index) => (
          <li key={step.title} className="glass-solid rounded-3xl p-6">
            <span className="font-display text-4xl font-bold text-primary">0{index + 1}</span>
            <h3 className="mt-4 text-xl font-semibold">{step.title}</h3>
            <p className="mt-2 text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>

      <section className="glass mt-14 rounded-3xl p-7 md:p-9">
        <h2 className="text-2xl font-semibold">Three kinds of value, kept apart</h2>
        <dl className="mt-5 grid gap-6 md:grid-cols-3">
          <div>
            <dt className="font-semibold text-primary">Owner's suggested value</dt>
            <dd className="mt-1 text-muted-foreground">What the owner thinks the asset is worth. It is their opinion, not a verified price.</dd>
          </div>
          <div>
            <dt className="font-semibold text-primary">AI estimate</dt>
            <dd className="mt-1 text-muted-foreground">An indicative range, always labelled as an estimate and never a guaranteed market value. AI estimates are not available yet.</dd>
          </div>
          <div>
            <dt className="font-semibold text-primary">Final agreed value</dt>
            <dd className="mt-1 text-muted-foreground">Whatever the two people in a trade agree. Only they decide it.</dd>
          </div>
        </dl>
      </section>

      <div className="mt-12 flex flex-wrap gap-3">
        <Button asChild size="xl"><Link to="/marketplace">Browse the marketplace</Link></Button>
        <Button asChild size="xl" variant="glass"><Link to="/policies">Read fees and policies</Link></Button>
      </div>
    </PageShell>
  );
}
