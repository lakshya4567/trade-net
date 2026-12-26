import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Gift, LockKeyhole, Sparkles, Wallet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { dateTime, errorMessage } from "@/lib/format";
import { useCreditBalance } from "@/lib/my-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/dashboard/credits")({ component: Credits });

function Credits() {
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const balance = useCreditBalance(userId);
  const [amount, setAmount] = useState("100");
  const [savedAmount, setSavedAmount] = useState<number | null>(null);
  const [showDemoStep, setShowDemoStep] = useState(false);
  const claimDemoCredits = useMutation({
    mutationFn: async () => {
      if (savedAmount === null) throw new Error("Save a credit amount first.");
      const { data, error } = await supabase.rpc("claim_demo_credits", { _amount: savedAmount });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["credit-balance", userId] }),
        queryClient.invalidateQueries({ queryKey: ["credit-ledger", userId] }),
      ]);
      setShowDemoStep(false);
      setSavedAmount(null);
      toast.success("Your free demo credits have been added.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const parsedAmount = Number(amount);
  const validAmount = Number.isSafeInteger(parsedAmount) && parsedAmount >= 1 && parsedAmount <= 10000;
  const { data: ledger, isPending, error } = useQuery({
    queryKey: ["credit-ledger", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("credit_ledger").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(200);
      if (error) throw new Error(error.message);
      return data;
    },
  });

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Your TradeNet rewards</p>
        <h1 className="mt-2 text-4xl font-bold">Trade Credits</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">A platform loyalty balance for eligible TradeNet activity. It is not a bank balance or money.</p>
      </header>

      <section className="glass glass-sheen relative overflow-hidden rounded-[2rem] p-7 sm:p-9">
        <div className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-muted-foreground"><Wallet className="size-4" /> Available credits</div>
            <p className="mt-3 font-display text-6xl font-extrabold tracking-tight text-primary">{balance.data ?? "—"} <span className="text-2xl">TC</span></p>
            <p className="mt-3 text-sm text-muted-foreground">Your current Trade Credits balance</p>
          </div>
          <div className="rounded-2xl border border-primary/25 bg-primary/8 px-4 py-3">
            <div className="flex items-center gap-2 font-semibold text-primary"><LockKeyhole className="size-4" /> Non-withdrawable</div>
            <p className="mt-1 text-xs text-muted-foreground">Cannot be cashed out or transferred to a bank.</p>
          </div>
        </div>
      </section>

      <section className="glass rounded-3xl p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold">Top up Trade Credits</h2>
            <p className="mt-1 text-sm text-muted-foreground">Choose how many demo credits you want to add.</p>
          </div>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">One free demo top-up per day</span>
        </div>
        <p className="mt-4 rounded-2xl border border-border bg-background/50 p-3 text-sm text-muted-foreground">
          Demo mode: credits are free test credits. No real payment is taken, and no working QR code or payment link is generated.
          You can claim one top-up each day, up to 10,000 TC.
        </p>
        {!showDemoStep ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
            <label className="grid gap-2 text-sm font-medium">
              Credits amount (1–10,000)
              <Input type="number" min="1" max="10000" step="1" value={amount} onChange={(event) => { setAmount(event.target.value); setSavedAmount(null); }} placeholder="Enter credits" />
            </label>
            <Button type="button" variant="glass" disabled={!validAmount} onClick={() => setSavedAmount(parsedAmount)}>Save amount</Button>
            <Button type="button" disabled={savedAmount === null} onClick={() => setShowDemoStep(true)}>Pay</Button>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/5 p-5">
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">Demo top-up</p>
            <h3 className="mt-2 text-2xl font-bold">{savedAmount?.toLocaleString("en-IN")} TC</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              This is a demo only. No payment will happen. Select below to receive these credits for free.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="button" disabled={claimDemoCredits.isPending} onClick={() => claimDemoCredits.mutate()}>
                {claimDemoCredits.isPending ? "Adding credits…" : "Get free demo credits"}
              </Button>
              <Button type="button" variant="ghost" disabled={claimDemoCredits.isPending} onClick={() => setShowDemoStep(false)}>Back</Button>
            </div>
          </div>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="glass rounded-3xl p-6">
          <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-2xl bg-primary/12 text-primary"><Gift className="size-5" /></span><h2 className="text-xl font-semibold">How you receive credits</h2></div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">For now, credits may be granted by authorised TradeNet staff with a recorded reason, or received when an eligible credit-based trade is completed.</p>
        </div>
        <div className="glass rounded-3xl p-6">
          <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-2xl bg-primary/12 text-primary"><Sparkles className="size-5" /></span><h2 className="text-xl font-semibold">How you use credits</h2></div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">You can include credits in an offer on a listing whose owner accepts them. Credits move only when both sides complete the trade.</p>
        </div>
      </section>

      <section className="rounded-3xl border border-border p-6">
        <h2 className="text-xl font-semibold">Credit rules</h2>
        <ul className="mt-4 grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
          <li className="flex gap-2"><LockKeyhole className="mt-0.5 size-4 shrink-0 text-primary" /> Cannot be withdrawn, redeemed for cash, or sent to a bank account.</li>
          <li className="flex gap-2"><LockKeyhole className="mt-0.5 size-4 shrink-0 text-primary" /> Cannot currently be purchased with UPI, cards, or other payment methods.</li>
          <li className="flex gap-2"><ArrowUpRight className="mt-0.5 size-4 shrink-0 text-primary" /> A credit offer does not move credits; completion of the trade does.</li>
          <li className="flex gap-2"><ArrowDownLeft className="mt-0.5 size-4 shrink-0 text-primary" /> Every balance change is recorded in your permanent activity ledger.</li>
        </ul>
        <Button asChild variant="glass" className="mt-5"><Link to="/policies">Read TradeNet policies</Link></Button>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-2xl font-semibold">Credit activity</h2><p className="mt-1 text-sm text-muted-foreground">Your latest 200 balance changes.</p></div>
        </div>
        {error ? <p className="mt-4 text-sm text-destructive">Couldn't load your credit activity. Please refresh and try again.</p> : null}
        {isPending ? <p className="mt-4 text-muted-foreground">Loading activity…</p> : null}
        {ledger?.length === 0 ? <div className="mt-4 rounded-3xl border border-dashed border-border p-8 text-center text-muted-foreground">No credit activity yet. Eligible activity will appear here.</div> : null}
        {ledger && ledger.length > 0 ? (
          <div className="mt-4 overflow-x-auto rounded-3xl border border-border">
            <table className="w-full min-w-[34rem] text-left">
              <thead className="bg-muted/40 text-sm text-muted-foreground">
                <tr className="border-b border-border">
                  <th scope="col" className="px-5 py-3 font-medium">When</th>
                  <th scope="col" className="px-5 py-3 font-medium">Activity</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Change</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ledger.map((row) => (
                  <tr key={row.id}>
                    <td className="px-5 py-3 text-sm text-muted-foreground">{dateTime(row.created_at)}</td>
                    <td className="px-5 py-3">{row.reason}</td>
                    <td className={`px-5 py-3 text-right font-semibold tabular-nums ${row.delta >= 0 ? "text-success" : "text-destructive"}`}>{row.delta >= 0 ? `+${row.delta}` : row.delta} TC</td>
                    <td className="px-5 py-3 text-right tabular-nums">{row.balance_after} TC</td>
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
