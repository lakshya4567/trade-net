import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, Pill } from "@/components/site/bits";
import { dateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard/disputes")({ component: Disputes });

function Disputes() {
  const { userId } = Route.useRouteContext();
  const { data, isPending } = useQuery({
    queryKey: ["disputes", userId],
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("disputes").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error(error.message);
      return rows;
    },
  });
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-4xl font-bold">Disputes</h1>
        <p className="mt-2 text-muted-foreground">Open a dispute from the trade it concerns. TradeNet staff review what both sides report and help you reach a resolution.</p>
      </header>
      {isPending ? <p className="text-muted-foreground">Loading…</p> : null}
      {data && data.length === 0 ? <EmptyState title="No disputes" body="Disputes on your trades will appear here." /> : null}
      <ul className="space-y-3">
        {(data ?? []).map((dispute) => (
          <li key={dispute.id}>
            <Link to="/trade/$id" params={{ id: dispute.transaction_id }} className="glass lift block rounded-3xl p-5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <p className="truncate text-lg font-semibold">{dispute.reason}</p>
                <Pill tone={dispute.status === "resolved" || dispute.status === "closed" ? "good" : "gold"} className="capitalize">{dispute.status}</Pill>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {dispute.opened_by === userId ? "Opened by you" : "Opened by your trade partner"} · {dateTime(dispute.created_at)}
              </p>
              {dispute.resolution ? <p className="mt-3 text-muted-foreground">Resolution: {dispute.resolution}</p> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
