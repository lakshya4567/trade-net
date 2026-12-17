import { useState } from "react";
import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BadgeCheck, Clock, ImageOff, MapPin, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, MethodPills, PageShell, Pill } from "@/components/site/bits";
import { TimeLeft } from "@/components/listing/listing-card";
import { ListingActions } from "@/components/listing/listing-actions";
import { listingQuery, settingsQuery } from "@/lib/queries";
import { CASH_ADJUSTMENT_LABEL, CONDITION_LABEL, STATUS_LABEL, acceptedMethods, dateTime, inr, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/listing/$id")({
  loader: async ({ context, params }) => {
    if (!UUID.test(params.id)) throw notFound();
    const [detail] = await Promise.all([
      context.queryClient.ensureQueryData(listingQuery(params.id)),
      context.queryClient.ensureQueryData(settingsQuery),
    ]);
    if (!detail) throw notFound();
    return { title: detail.listing.title, description: detail.listing.description.slice(0, 155), image: detail.listing.images[0] ?? null };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Listing — TradeNet" }, { name: "robots", content: "noindex" }] };
    const description = loaderData.description || "A listing on TradeNet, open to exchange, cash and other offers.";
    const image = loaderData.image?.startsWith("https://") ? loaderData.image : null;
    return {
      meta: [
        { title: `${loaderData.title} — TradeNet` },
        { name: "description", content: description },
        { property: "og:title", content: `${loaderData.title} — TradeNet` },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(image ? [{ property: "og:image", content: image }, { name: "twitter:image", content: image }] : []),
      ],
    };
  },
  component: ListingPage,
  errorComponent: ListingError,
  notFoundComponent: ListingMissing,
});

function ListingMissing() {
  return (
    <PageShell>
      <EmptyState
        title="This listing isn't available"
        body="It may have been removed, paused or traded."
        action={<Button asChild><Link to="/marketplace">Back to the marketplace</Link></Button>}
      />
    </PageShell>
  );
}

function ListingError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <PageShell>
      <EmptyState title="This listing didn't load" body="Please try again in a moment." action={<Button onClick={() => { void router.invalidate(); reset(); }}>Try again</Button>} />
    </PageShell>
  );
}

function Gallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const current = images[index] ?? images[0];
  return (
    <div className="space-y-3">
      <div className="glass glass-sheen aspect-[4/3] overflow-hidden rounded-[2rem]">
        {current ? (
          <img src={current} alt={title} fetchPriority="high" className="size-full object-cover" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageOff className="size-10" aria-hidden="true" />
            No photos added
          </div>
        )}
      </div>
      {images.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((image, position) => (
            <button
              key={image}
              type="button"
              onClick={() => setIndex(position)}
              aria-label={`Show photo ${position + 1}`}
              aria-current={position === index}
              className={cn("size-20 shrink-0 overflow-hidden rounded-2xl border-2 transition-colors", position === index ? "border-primary" : "border-transparent opacity-70 hover:opacity-100")}
            >
              <img src={image} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function specRows(value: unknown): { label: string; value: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row: unknown) => {
    if (typeof row !== "object" || row === null || !("label" in row) || !("value" in row)) return [];
    return typeof row.label === "string" && typeof row.value === "string" ? [{ label: row.label, value: row.value }] : [];
  });
}

function ListingPage() {
  const { id } = Route.useParams();
  const { data: detail } = useSuspenseQuery(listingQuery(id));
  const { data: settings } = useSuspenseQuery(settingsQuery);
  if (!detail) return <ListingMissing />;
  const { listing, owner, category, subcategory, bids } = detail;
  const auction = listing.kind === "auction";
  const place = [listing.city, listing.state].filter(Boolean).join(", ");
  const specs = specRows(listing.specifications);
  const activeBids = bids.filter((bid) => bid.status === "active" || bid.status === "won");
  const top = activeBids.reduce((best, bid) => Math.max(best, bid.total_value ?? 0), 0);

  return (
    <PageShell>
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link to="/marketplace" className="hover:text-primary">Marketplace</Link>
        {category ? (
          <>
            <span aria-hidden="true">/</span>
            <Link to="/marketplace" search={{ category: category.slug }} className="hover:text-primary">{category.name}</Link>
          </>
        ) : null}
        {subcategory ? (
          <>
            <span aria-hidden="true">/</span>
            <Link to="/marketplace" search={{ category: subcategory.slug }} className="hover:text-primary">{subcategory.name}</Link>
          </>
        ) : null}
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.15fr_1fr]">
        <Gallery images={listing.images} title={listing.title} />

        <div className="space-y-7">
          <div>
            <div className="flex flex-wrap gap-2">
              {listing.is_demo ? <Pill>Demonstration data</Pill> : null}
              <Pill tone={listing.status === "active" ? "good" : "neutral"}>{STATUS_LABEL[listing.status]}</Pill>
              {auction ? (
                <Pill tone="gold">
                  <Clock className="size-3.5" aria-hidden="true" />
                  <TimeLeft until={listing.auction_ends_at ?? listing.expires_at} />
                </Pill>
              ) : null}
            </div>
            <h1 className="mt-4 text-4xl font-bold sm:text-5xl">{listing.title}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
              <span>{CONDITION_LABEL[listing.condition]}</span>
              {listing.quantity > 1 ? <span>Lot of {listing.quantity}</span> : null}
              {place ? (
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-4" aria-hidden="true" />
                  {place}
                </span>
              ) : null}
            </p>
          </div>

          <div className="glass rounded-3xl p-6">
            {auction ? (
              <dl className="grid grid-cols-2 gap-5">
                <div>
                  <dt className="text-sm text-muted-foreground">Starting value set by the seller</dt>
                  <dd className="font-display text-3xl font-bold text-primary">{inr(listing.auction_start_value ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Highest offer so far</dt>
                  <dd className="font-display text-3xl font-bold">{activeBids.length ? inr(top) : "No bids yet"}</dd>
                </div>
              </dl>
            ) : (
              <div>
                <p className="text-sm text-muted-foreground">Owner's suggested value</p>
                <p className="font-display text-4xl font-bold text-primary">{inr(listing.suggested_value)}</p>
              </div>
            )}
            <p className="mt-4 text-sm text-muted-foreground">
              {auction
                ? "The seller chooses the winning offer; the highest total does not win automatically."
                : "This is the owner's own figure, not a verified or guaranteed market value. The final value is whatever the two of you agree."}
            </p>
            {listing.ai_estimate_low !== null && listing.ai_estimate_high !== null ? (
              <p className="mt-3 rounded-xl border border-border p-3 text-sm">
                <span className="font-semibold">AI estimate (indicative only): </span>
                {inr(listing.ai_estimate_low)} – {inr(listing.ai_estimate_high)}
              </p>
            ) : null}
          </div>

          {!auction ? (
            <div>
              <h2 className="text-lg font-semibold">Accepted trading methods</h2>
              <div className="mt-3"><MethodPills methods={acceptedMethods(listing)} /></div>
              <dl className="mt-4 space-y-2 text-muted-foreground">
                {listing.preferred_items ? (
                  <div><dt className="inline font-semibold text-foreground">Would like in exchange: </dt><dd className="inline">{listing.preferred_items}</dd></div>
                ) : null}
                <div><dt className="inline font-semibold text-foreground">Cash adjustment: </dt><dd className="inline">{CASH_ADJUSTMENT_LABEL[listing.cash_adjustment] ?? "Open to discussion"}</dd></div>
              </dl>
            </div>
          ) : (
            <p className="text-muted-foreground">Bid with cash, your own listed items, or both. A bid cannot be withdrawn or reduced once placed.</p>
          )}

          <ListingActions detail={detail} settings={settings} />

          {owner ? (
            <Link to="/u/$id" params={{ id: owner.id }} className="glass lift block rounded-3xl p-5">
              <p className="text-sm text-muted-foreground">Listed by</p>
              <p className="mt-1 flex items-center gap-2 text-xl font-semibold">
                {owner.display_name}
                {owner.is_verified ? <BadgeCheck className="size-5 text-primary" aria-label="Verified by TradeNet" /> : null}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
                <span className="capitalize">{owner.account_type} account</span>
                <span className="flex items-center gap-1">
                  <Star className="size-4 text-primary" aria-hidden="true" />
                  {owner.rating_count ? `${owner.rating_avg.toFixed(1)} (${owner.rating_count})` : "No reviews yet"}
                </span>
                <span>{owner.completed_trades} completed trades</span>
              </p>
              {!owner.is_verified ? <p className="mt-2 text-sm text-muted-foreground">This member has not been verified by TradeNet.</p> : null}
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-12 grid gap-8 lg:grid-cols-[1.15fr_1fr]">
        <section>
          <h2 className="text-2xl font-semibold">Description</h2>
          <p className="mt-4 whitespace-pre-line text-lg text-muted-foreground">{listing.description || "The owner has not added a description."}</p>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">Details</h2>
          <dl className="mt-4 divide-y divide-border rounded-3xl border border-border">
            {[
              ["Brand", listing.brand],
              ["Model", listing.model],
              ["Condition", CONDITION_LABEL[listing.condition]],
              ["Quantity", String(listing.quantity)],
              ["Listed", shortDate(listing.created_at)],
              [auction ? "Auction ends" : "Listing expires", dateTime(listing.expires_at)],
              ...specs.map((spec) => [spec.label, spec.value]),
            ].flatMap(([label, value]) =>
              value ? [
                <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4 px-5 py-3.5">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>,
              ] : [],
            )}
          </dl>
        </section>
      </div>

      {auction ? (
        <section className="mt-12">
          <h2 className="text-2xl font-semibold">Bid history</h2>
          {bids.length === 0 ? (
            <p className="mt-4 text-muted-foreground">No bids have been placed yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-border rounded-3xl border border-border">
              {bids.map((bid) => (
                <li key={bid.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{bid.bidder_name}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {inr(bid.cash_amount)} cash{bid.items.length ? ` + ${bid.items.map((item) => item.title).join(", ")}` : ""} · {dateTime(bid.created_at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-xl font-bold">{inr(bid.total_value)}</p>
                    <p className="text-xs text-muted-foreground">
                      {bid.status === "won" ? "Chosen by seller" : bid.status === "superseded" ? "Improved later" : bid.status === "not_selected" ? "Not chosen" : "Standing"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </PageShell>
  );
}
