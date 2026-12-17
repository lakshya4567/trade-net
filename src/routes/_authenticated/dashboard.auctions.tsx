import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { EmptyState, Pill } from "@/components/site/bits";
import { TimeLeft } from "@/components/listing/listing-card";
import { STATUS_LABEL, dateTime, inr } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard/auctions")({ component: Auctions });

const BID_LABEL: Record<string, string> = { active: "Standing", superseded: "Improved later", won: "Chosen by seller", not_selected: "Not chosen" };

function Auctions() {
  const { userId } = Route.useRouteContext();
  const { data, isPending } = useQuery({
    queryKey: ["my-auctions", userId],
    queryFn: async () => {
      const [mine, bids] = await Promise.all([
        supabase.from("listings").select("id, title, status, auction_ends_at, expires_at, auction_start_value").eq("owner_id", userId).eq("kind", "auction").order("created_at", { ascending: false }).limit(100),
        supabase.from("bids").select("id, listing_id, total_value, status, created_at").eq("bidder_id", userId).neq("status", "superseded").order("created_at", { ascending: false }).limit(100),
      ]);
      if (mine.error) throw new Error(mine.error.message);
      if (bids.error) throw new Error(bids.error.message);
      const ids = [...new Set(bids.data.map((bid) => bid.listing_id))];
      const { data: listings } = ids.length ? await supabase.from("listings").select("id, title, status, expires_at").in("id", ids) : { data: [] };
      const byId = new Map((listings ?? []).map((listing) => [listing.id, listing]));
      const auctionIds = mine.data.map((auction) => auction.id);
      const { data: counts } = auctionIds.length ? await supabase.from("bids").select("listing_id").in("listing_id", auctionIds).eq("status", "active") : { data: [] };
      return {
        auctions: mine.data.map((auction) => ({ ...auction, bidCount: (counts ?? []).filter((row) => row.listing_id === auction.id).length })),
        bids: bids.data.map((bid) => ({ ...bid, listing: byId.get(bid.listing_id) })),
      };
    },
  });

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-bold">Auctions &amp; bids</h1>
        <Button asChild><Link to="/sell">Start an auction</Link></Button>
      </header>
      {isPending ? <p className="text-muted-foreground">Loading…</p> : null}
      {data && data.auctions.length === 0 && data.bids.length === 0 ? (
        <EmptyState title="No auction activity yet" body="Auctions you run and bids you place appear here." action={<Button asChild><Link to="/marketplace" search={{ kind: "auction" }}>Browse auctions</Link></Button>} />
      ) : null}
      {data && data.auctions.length > 0 ? (
        <section>
          <h2 className="mb-4 text-2xl font-semibold">Your auctions</h2>
          <ul className="space-y-3">
            {data.auctions.map((auction) => (
              <li key={auction.id}>
                <Link to="/listing/$id" params={{ id: auction.id }} className="glass lift grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl p-5">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold">{auction.title}</p>
                    <p className="text-sm text-muted-foreground">
                      Starts at {inr(auction.auction_start_value ?? 0)} · {auction.bidCount} standing {auction.bidCount === 1 ? "bid" : "bids"} ·{" "}
                      {auction.status === "active" ? <TimeLeft until={auction.auction_ends_at ?? auction.expires_at} /> : `ended ${dateTime(auction.auction_ends_at ?? auction.expires_at)}`}
                    </p>
                  </div>
                  <Pill tone={auction.status === "active" ? "gold" : "neutral"}>{STATUS_LABEL[auction.status]}</Pill>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {data && data.bids.length > 0 ? (
        <section>
          <h2 className="mb-4 text-2xl font-semibold">Your bids</h2>
          <ul className="space-y-3">
            {data.bids.map((bid) => (
              <li key={bid.id}>
                <Link to="/listing/$id" params={{ id: bid.listing_id }} className="glass lift grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl p-5">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold">{bid.listing?.title ?? "Auction no longer available"}</p>
                    <p className="text-sm text-muted-foreground">Your bid {inr(bid.total_value)} · placed {dateTime(bid.created_at)}</p>
                  </div>
                  <Pill tone={bid.status === "won" ? "good" : bid.status === "active" ? "gold" : "neutral"}>{BID_LABEL[bid.status] ?? bid.status}</Pill>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
