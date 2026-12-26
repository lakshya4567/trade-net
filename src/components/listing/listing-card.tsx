import { Link } from "@tanstack/react-router";
import { Clock, ImageOff, MapPin } from "lucide-react";
import { useNow } from "@/hooks/use-auth";
import { MethodPills, Pill } from "@/components/site/bits";
import { CONDITION_LABEL, acceptedMethods, inr, timeLeft } from "@/lib/format";
import type { ListingWithImages } from "@/lib/listing-data";

export function TimeLeft({ until }: { until: string }) {
  const now = useNow();
  return <span>{now === null ? "Ending soon" : timeLeft(until, now)}</span>;
}

export function ListingCard({ listing, priority }: { listing: ListingWithImages; priority?: boolean }) {
  const image = listing.images[0];
  const place = [listing.city, listing.state].filter(Boolean).join(", ");
  return (
    <Link
      to="/listing/$id"
      params={{ id: listing.id }}
      className="glass glass-sheen lift group flex h-full flex-col overflow-hidden rounded-3xl focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-card">
        {image ? (
          <img
            src={image}
            alt={listing.title}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)] group-hover:scale-[1.07]"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-8" aria-hidden="true" />
            <span className="sr-only">No photo</span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {listing.is_demo ? <Pill className="bg-background/80 backdrop-blur-sm">Demonstration</Pill> : null}
          {listing.kind === "auction" ? (
            <Pill tone="gold" className="bg-background/80 backdrop-blur-sm">
              <Clock className="size-3.5" aria-hidden="true" />
              <TimeLeft until={listing.auction_ends_at ?? listing.expires_at} />
            </Pill>
          ) : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-lg font-semibold leading-snug">{listing.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {CONDITION_LABEL[listing.condition]}
            {listing.quantity > 1 ? ` · Lot of ${listing.quantity}` : ""}
          </p>
        </div>
        <div>
          <p className="font-display text-2xl font-bold text-primary">
            {inr(listing.kind === "auction" ? (listing.auction_start_value ?? 0) : listing.suggested_value)}
          </p>
          <p className="text-xs text-muted-foreground">
            {listing.kind === "auction" ? "Starting value set by the seller" : "Owner's suggested value"}
          </p>
        </div>
        <div className="mt-auto space-y-3">
          <MethodPills methods={acceptedMethods(listing)} auction={listing.kind === "auction"} compact />
          {place ? (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{place}</span>
            </p>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
