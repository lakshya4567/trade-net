import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/site/bits";
import { ListingCard } from "@/components/listing/listing-card";
import { fetchListingsByIds } from "@/lib/my-data";

export const Route = createFileRoute("/_authenticated/dashboard/saved")({ component: Saved });

function Saved() {
  const { userId } = Route.useRouteContext();
  const { data, isPending } = useQuery({
    queryKey: ["saved", userId, "all"],
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("saved_listings").select("listing_id").eq("user_id", userId).order("created_at", { ascending: false }).limit(200);
      if (error) throw new Error(error.message);
      return fetchListingsByIds(rows.map((row) => row.listing_id));
    },
  });
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold">Saved listings</h1>
      {isPending ? <p className="text-muted-foreground">Loading…</p> : null}
      {data && data.length === 0 ? (
        <EmptyState title="Nothing saved yet" body="Tap Save on any listing to keep it here." action={<Button asChild><Link to="/marketplace">Browse the marketplace</Link></Button>} />
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {(data ?? []).map((listing) => <ListingCard key={listing.id} listing={listing} />)}
      </div>
    </div>
  );
}
