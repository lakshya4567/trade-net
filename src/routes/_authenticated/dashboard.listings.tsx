import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useNow } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { EmptyState, Pill } from "@/components/site/bits";
import { STATUS_LABEL, dateTime, errorMessage, inr } from "@/lib/format";
import { fetchOwnListings } from "@/lib/my-data";
import { settingNumber, settingsQuery } from "@/lib/queries";
import type { TablesUpdate } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/dashboard/listings")({ component: MyListings });

function MyListings() {
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const now = useNow();
  const { data: settings = [] } = useQuery(settingsQuery);
  const { data: listings, isPending } = useQuery({ queryKey: ["my-listings", userId], queryFn: () => fetchOwnListings(userId) });

  const change = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TablesUpdate<"listings">; done: string }) => {
      const { error } = await supabase.from("listings").update(patch).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async (_data, variables) => {
      toast.success(variables.done);
      await queryClient.invalidateQueries({ queryKey: ["my-listings"] });
      await queryClient.invalidateQueries({ queryKey: ["listings"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const renewDays = Math.min(30, settingNumber(settings, "max_listing_days", 60));
  const renew = (id: string) =>
    change.mutate({ id, patch: { status: "active", expires_at: new Date(Date.now() + renewDays * 86400000).toISOString() }, done: `Renewed for ${renewDays} days.` });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-bold">My listings</h1>
        <Button asChild><Link to="/sell">List an asset</Link></Button>
      </header>
      {isPending ? <p className="text-muted-foreground">Loading…</p> : null}
      {listings && listings.length === 0 ? (
        <EmptyState title="You haven't listed anything yet" body="List an asset and choose how you are willing to trade it." action={<Button asChild><Link to="/sell">List your first asset</Link></Button>} />
      ) : null}
      <ul className="space-y-3">
        {(listings ?? []).map((listing) => {
          const expired = listing.status === "expired" || (listing.status === "active" && now !== null && new Date(listing.expires_at).getTime() <= now);
          const editable = ["draft", "active", "paused", "expired"].includes(listing.status);
          return (
            <li key={listing.id} className="glass grid gap-4 rounded-3xl p-4 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-center">
              <div className="size-24 overflow-hidden rounded-2xl bg-card">
                {listing.images[0] ? <img src={listing.images[0]} alt="" loading="lazy" className="size-full object-cover" /> : null}
              </div>
              <div className="min-w-0">
                <Link to="/listing/$id" params={{ id: listing.id }} className="block truncate text-lg font-semibold hover:text-primary">{listing.title}</Link>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Pill tone={expired ? "bad" : listing.status === "active" ? "good" : "neutral"}>{expired ? "Expired" : STATUS_LABEL[listing.status]}</Pill>
                  {listing.kind === "auction" ? <Pill tone="gold">Auction</Pill> : null}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {inr(listing.kind === "auction" ? (listing.auction_start_value ?? 0) : listing.suggested_value)} · {listing.kind === "auction" ? "ends" : "expires"} {dateTime(listing.expires_at)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 sm:justify-end">
                {editable ? <Button asChild size="sm" variant="glass"><Link to="/sell" search={{ edit: listing.id }}>Edit</Link></Button> : null}
                {listing.kind === "standard" && listing.status === "active" && !expired ? (
                  <Button size="sm" variant="glass" disabled={change.isPending} onClick={() => change.mutate({ id: listing.id, patch: { status: "paused" }, done: "Listing paused." })}>Pause</Button>
                ) : null}
                {listing.kind === "standard" && listing.status === "paused" ? (
                  <Button size="sm" variant="glass" disabled={change.isPending} onClick={() => change.mutate({ id: listing.id, patch: { status: "active" }, done: "Listing is live again." })}>Resume</Button>
                ) : null}
                {listing.kind === "standard" && editable ? (
                  <Button size="sm" variant="glass" disabled={change.isPending} onClick={() => renew(listing.id)}>Renew</Button>
                ) : null}
                {editable && listing.kind === "standard" ? (
                  <Button size="sm" variant="ghost" disabled={change.isPending} onClick={() => change.mutate({ id: listing.id, patch: { status: "removed" }, done: "Listing removed." })}>Remove</Button>
                ) : null}
                {listing.kind === "auction" && listing.status === "active" ? (
                  <Button asChild size="sm" variant="glass"><Link to="/listing/$id" params={{ id: listing.id }}>Manage auction</Link></Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
