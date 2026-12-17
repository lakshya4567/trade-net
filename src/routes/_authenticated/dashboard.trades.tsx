import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { EmptyState, Pill } from "@/components/site/bits";
import { TRADE_STATUS_LABEL, dateTime, inr } from "@/lib/format";
import { nameOf, useNames } from "@/lib/my-data";

export const Route = createFileRoute("/_authenticated/dashboard/trades")({ component: Trades });

function Trades() {
  const { userId } = Route.useRouteContext();
  const { data, isPending } = useQuery({
    queryKey: ["trades", userId],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("transactions").select("*").or(`party_a.eq.${userId},party_b.eq.${userId}`).order("created_at", { ascending: false }).limit(200);
      if (error) throw new Error(error.message);
      const ids = [...new Set(rows.map((row) => row.listing_id))];
      const { data: listings } = ids.length ? await supabase.from("listings").select("id, title").in("id", ids) : { data: [] };
      const titles = new Map((listings ?? []).map((listing) => [listing.id, listing.title]));
      return rows.map((row) => ({ ...row, title: titles.get(row.listing_id) ?? "Listing" }));
    },
  });
  const names = useNames((data ?? []).flatMap((trade) => [trade.party_a, trade.party_b]));
  const active = (data ?? []).filter((trade) => trade.status === "awaiting_confirmation" || trade.status === "disputed");
  const past = (data ?? []).filter((trade) => trade.status === "completed" || trade.status === "cancelled");

  const rows = (list: NonNullable<typeof data>) => (
    <ul className="space-y-3">
      {list.map((trade) => {
        const other = trade.party_a === userId ? trade.party_b : trade.party_a;
        const confirmed = trade.party_a === userId ? trade.a_confirmed_at : trade.b_confirmed_at;
        return (
          <li key={trade.id}>
            <Link to="/trade/$id" params={{ id: trade.id }} className="glass lift grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl p-5">
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold">{trade.title}</p>
                <p className="truncate text-sm text-muted-foreground">
                  With {nameOf(names.data, other)} · {dateTime(trade.created_at)}
                  {trade.agreed_cash !== 0 ? ` · ${inr(Math.abs(trade.agreed_cash))} cash` : ""}
                </p>
                {trade.status === "awaiting_confirmation" && !confirmed ? <p className="mt-1 text-sm font-semibold text-primary">Waiting for your confirmation</p> : null}
              </div>
              <Pill tone={trade.status === "completed" ? "good" : trade.status === "awaiting_confirmation" ? "gold" : trade.status === "disputed" ? "bad" : "neutral"}>
                {TRADE_STATUS_LABEL[trade.status]}
              </Pill>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-bold">Trades</h1>
      {isPending ? <p className="text-muted-foreground">Loading…</p> : null}
      {data && data.length === 0 ? (
        <EmptyState title="No trades yet" body="A trade starts when an offer is accepted or a seller chooses a bid." action={<Button asChild><Link to="/marketplace">Browse the marketplace</Link></Button>} />
      ) : null}
      {active.length ? <section><h2 className="mb-4 text-2xl font-semibold">Active</h2>{rows(active)}</section> : null}
      {past.length ? <section><h2 className="mb-4 text-2xl font-semibold">Trading history</h2>{rows(past)}</section> : null}
    </div>
  );
}
