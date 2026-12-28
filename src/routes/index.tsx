import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ArrowRight, Banknote, Coins, Gavel, Handshake, ListPlus, Plus, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Eyebrow, Pill } from "@/components/site/bits";
import { Reveal } from "@/components/site/reveal";
import { ListingCard } from "@/components/listing/listing-card";
import { categoriesQuery, listingsQuery } from "@/lib/queries";
import { inr } from "@/lib/format";
import type { ListingWithImages } from "@/lib/listing-data";

const HOME_FILTERS = {};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TradeNet — Exchange, buy, sell and auction your assets" },
      {
        name: "description",
        content:
          "Swap an asset for another, add cash to balance a deal, sell outright, use Trade Credits or run an auction. TradeNet makes exchanging as practical as buying.",
      },
      { property: "og:title", content: "TradeNet — Exchange, buy, sell and auction your assets" },
      {
        property: "og:description",
        content: "Your assets have possibilities beyond simply selling them. List one and see what it can become.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(listingsQuery(HOME_FILTERS)),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]);
  },
  component: Home,
  errorComponent: HomeError,
  notFoundComponent: () => <p className="p-10 text-center text-muted-foreground">Page not found.</p>,
});

function HomeError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md px-5 py-24 text-center">
      <h1 className="text-3xl font-bold">The marketplace didn't load</h1>
      <p className="mt-3 text-muted-foreground">Please try again in a moment.</p>
      <Button className="mt-6" onClick={() => { void router.invalidate(); reset(); }}>
        Try again
      </Button>
    </div>
  );
}

const WAYS = [
  { icon: ArrowLeftRight, title: "Item for item", body: "Swap one asset directly for another. No money has to change hands." },
  { icon: Plus, title: "Item plus cash", body: "When values differ, either side adds cash to balance the exchange." },
  { icon: Banknote, title: "Cash for item", body: "A conventional sale, when a straight purchase suits both sides." },
  { icon: Coins, title: "Trade Credits", body: "Platform credits used under clear rules. They are not cash and carry no guaranteed money value." },
  { icon: Gavel, title: "Auctions", body: "Members compete with cash, items or both. The seller chooses the offer that suits them." },
];

const STEPS = [
  { icon: ListPlus, title: "List an asset", body: "Add photos, your suggested value and the ways you are willing to trade." },
  { icon: Search, title: "Discover and match", body: "Search the marketplace or let your want list surface listings that fit." },
  { icon: Handshake, title: "Negotiate the terms", body: "Build an offer from items and cash, counter back and forth, then agree." },
  { icon: ShieldCheck, title: "Confirm together", body: "A trade is only marked complete once both sides confirm it happened." },
];

function HeroExchange({ a, b }: { a: ListingWithImages | undefined; b: ListingWithImages | undefined }) {
  if (!a || !b) return null;
  return (
    <div className="relative mx-auto w-full max-w-xl" aria-label="Example exchange between two demonstration listings">
      <div className="glass glass-sheen lift w-[72%] overflow-hidden rounded-[2rem]">
        <img src={a.images[0]} alt={a.title} fetchPriority="high" className="aspect-[4/3] w-full object-cover" />
        <div className="p-5">
          <p className="truncate font-semibold">{a.title}</p>
          <p className="text-sm text-muted-foreground">Owner's suggested value · {inr(a.suggested_value)}</p>
        </div>
      </div>
      <div className="glass glass-sheen lift relative -mt-8 ml-auto w-[72%] overflow-hidden rounded-[2rem]">
        <img src={b.images[0]} alt={b.title} fetchPriority="high" className="aspect-[4/3] w-full object-cover" />
        <div className="p-5">
          <p className="truncate font-semibold">{b.title}</p>
          <p className="text-sm text-muted-foreground">Owner's suggested value · {inr(b.suggested_value)}</p>
        </div>
      </div>
      <div className="absolute left-1/2 top-[47%] flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-glow">
        <ArrowLeftRight className="size-7" aria-hidden="true" />
      </div>
      <Pill className="absolute -bottom-3 left-2 bg-background/90">Demonstration listings</Pill>
    </div>
  );
}

function Home() {
  const { data: listings } = useSuspenseQuery(listingsQuery(HOME_FILTERS));
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const topCategories = categories.filter((category) => category.parent_id === null);
  const latest = listings.items.slice(0, 8);
  const hasDemo = latest.some((listing) => listing.is_demo);

  return (
    <div>
      <section className="relative isolate mx-auto grid max-w-7xl items-center gap-14 overflow-hidden px-5 pb-24 pt-16 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-24"><div aria-hidden="true" className="ambient-glow pointer-events-none absolute -right-24 top-0 -z-10 size-[28rem] rounded-full bg-primary/10 blur-[110px]" />
        <div className="motion-enter">
          <Eyebrow>Your assets. Your value. More possibilities.</Eyebrow>
          <h1 className="mt-5 max-w-3xl text-5xl font-extrabold leading-[0.98] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
            Your assets can do more than <span className="bg-gradient-to-r from-primary via-primary to-primary/55 bg-clip-text text-transparent">sell</span>.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground sm:text-xl">
            TradeNet is a marketplace where people and businesses exchange, buy, sell and auction what they own.
            Swap a camera for a laptop, add cash to balance a deal, or let members compete for it.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="xl">
              <Link to="/marketplace" data-tour="marketplace-cta">
                Browse the marketplace
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="xl" variant="glass">
              <Link to="/sell" data-tour="list-asset-cta">List an asset</Link>
            </Button>
            <Button asChild size="xl" variant="glass">
              <Link to="/dashboard/credits">Get Trade Credits</Link>
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Trade Credits currently have a free demo top-up: one claim per day. No real payment is taken.
          </p>
          <p className="mt-6 text-sm text-muted-foreground">
            Free to join. Fees are not being charged yet — see{" "}
            <Link to="/policies" className="text-primary underline-offset-4 hover:underline">fees and policies</Link>.
          </p>
        </div>
        <div className="motion-enter [animation-delay:140ms]"><HeroExchange a={latest[0]} b={latest[1]} /></div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <Reveal>
          <Eyebrow data-tour="trade-methods">Five ways to trade</Eyebrow>
          <h2 className="mt-3 max-w-2xl text-4xl font-bold sm:text-5xl">Exchanging is as practical as buying.</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
            Every listing shows which of these its owner accepts, so you always know what kind of offer to make.
          </p>
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {WAYS.map((way, index) => (
            <Reveal key={way.title} from={index % 2 === 0 ? "left" : "right"} className="h-full">
              <div className="glass h-full rounded-3xl p-6">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                  <way.icon className="size-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-xl font-semibold">{way.title}</h3>
                <p className="mt-2 text-muted-foreground">{way.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="mt-8">
          <Button asChild variant="link" className="px-0 text-base">
            <Link to="/how-it-works">
              See how each method works
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow data-tour="latest-listings">On the marketplace</Eyebrow>
            <h2 className="mt-3 text-4xl font-bold sm:text-5xl">Latest listings</h2>
          </div>
          <Button asChild variant="glass">
            <Link to="/marketplace">
              View all
              <ArrowRight />
            </Link>
          </Button>
        </Reveal>
        {hasDemo ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Listings marked "Demonstration" are sample data that shows how the marketplace looks. They cannot be traded.
          </p>
        ) : null}
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {latest.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <Reveal>
          <Eyebrow>How a trade works</Eyebrow>
          <h2 className="mt-3 max-w-2xl text-4xl font-bold sm:text-5xl">From listing to a confirmed exchange.</h2>
        </Reveal>
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <Reveal key={step.title} from={index % 2 === 0 ? "left" : "right"} className="h-full">
              <li className="glass-solid h-full rounded-3xl p-6">
                <div className="flex items-center justify-between">
                  <step.icon className="size-7 text-primary" aria-hidden="true" />
                  <span className="font-display text-4xl font-bold text-foreground/15">0{index + 1}</span>
                </div>
                <h3 className="mt-5 text-xl font-semibold">{step.title}</h3>
                <p className="mt-2 text-muted-foreground">{step.body}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <Reveal>
          <Eyebrow>Categories</Eyebrow>
          <h2 className="mt-3 text-4xl font-bold sm:text-5xl">Find what you are looking for</h2>
        </Reveal>
        <div className="mt-8 flex flex-wrap gap-3">
          {topCategories.map((category) => (
            <Link
              key={category.id}
              to="/marketplace"
              search={{ category: category.slug }}
              className="glass rounded-full px-5 py-3 text-base font-medium transition-colors hover:border-primary/50 hover:text-primary"
            >
              {category.name}
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <Reveal>
          <div className="glass glass-sheen rounded-[2.5rem] px-7 py-14 text-center sm:px-14">
            <h2 className="mx-auto max-w-3xl text-4xl font-bold sm:text-5xl">
              Something you own is exactly what someone else is looking for.
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
              List it once and choose how you are willing to trade. You stay in control of every offer you accept.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="xl">
                <Link to="/sell">List your first asset</Link>
              </Button>
              <Button asChild size="xl" variant="glass">
                <Link to="/how-it-works">Learn how trading works</Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
