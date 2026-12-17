import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { dateTime } from "@/lib/format";
import { useCreditBalance } from "@/lib/my-data";

export const Route = createFileRoute("/_authenticated/dashboard/credits")({ component: Credits });

function Credits() {
  const { userId } = Route.useRouteContext();
  const balance = useCreditBalance(userId);
  const { data: ledger } = useQuery({
    queryKey: ["credit-ledger", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("credit_ledger").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200);
      if (error) throw new Error(error.message);
      return data;
    },
  });

  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-bold">Trade Credits</h1>
      <section className="glass glass-sheen rounded-[2rem] p-8">
        <p className="text-muted-foreground">Your balance</p>
        <p className="mt-2 font-display text-6xl font-extrabold text-primary">{balance.data ?? 0}</p>
        <p className="mt-3 max-w-xl text-muted-foreground">Trade Credits are not cash. They cannot be withdrawn as money and have no guaranteed monetary value.</p>
      </section>

      <section className="glass rounded-3xl p-7">
        <h2 className="text-2xl font-semibold">How credits work</h2>
        <ul className="mt-4 space-y-2 text-muted-foreground">
          <li>You can offer credits only on listings whose owner accepts them.</li>
          <li>Credits move between accounts only when a trade is completed — never when an offer is made or accepted.</li>
          <li>Credits cannot be bought at the moment. Balances are adjusted only by authorised TradeNet staff, each time with a recorded reason.</li>
          <li>Every change to your balance appears in the ledger below and cannot be edited or deleted.</li>
        </ul>
        <Link to="/policies" className="mt-4 inline-block text-primary hover:underline">Read the full Trade Credits rules</Link>
      </section>

      <section>
        <h2 className="text-2xl font-semibold">Ledger</h2>
        {ledger?.length === 0 ? <p className="mt-3 text-muted-foreground">No credit activity yet.</p> : null}
        {ledger && ledger.length > 0 ? (
          <div className="mt-4 overflow-x-auto rounded-3xl border border-border">
            <table className="w-full min-w-[32rem] text-left">
              <thead className="text-sm text-muted-foreground">
                <tr className="border-b border-border">
                  <th scope="col" className="px-5 py-3 font-medium">When</th>
                  <th scope="col" className="px-5 py-3 font-medium">Reason</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Change</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Balance after</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ledger.map((row) => (
                  <tr key={row.id}>
                    <td className="px-5 py-3 text-muted-foreground">{dateTime(row.created_at)}</td>
                    <td className="px-5 py-3">{row.reason}</td>
                    <td className={`px-5 py-3 text-right font-semibold ${row.delta >= 0 ? "text-success" : "text-destructive"}`}>{row.delta >= 0 ? `+${row.delta}` : row.delta}</td>
                    <td className="px-5 py-3 text-right">{row.balance_after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
