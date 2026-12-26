import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, PackageCheck, MapPin } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, PageShell } from "@/components/site/bits";
import { errorMessage, inr } from "@/lib/format";
import { tradeFee } from "@/lib/fees";

export const Route = createFileRoute("/_authenticated/checkout/$id")({ component: DemoCheckout });

type Address = { full_name: string; phone: string; address_line: string; city: string; state: string; postal_code: string };

function DemoCheckout() {
  const { id } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [address, setAddress] = useState<Address>({ full_name: "", phone: "", address_line: "", city: "", state: "", postal_code: "" });
  const [receipt, setReceipt] = useState<{ paid_at: string; estimated_delivery_at: string } | null>(null);
  const { data: trade, isPending } = useQuery({
    queryKey: ["checkout-trade", id],
    queryFn: async () => {
      const { data, error } = await (supabase.from as any)("transactions").select("id, party_a, party_b, agreed_cash, agreed_credits, fee_percent, status, checkout_paid_at, delivery_address, estimated_delivery_at").eq("id", id).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const pay = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase.rpc as any)("checkout_demo_trade", { _tx: id, _address: address });
      if (error) throw new Error(error.message);
      return data as { paid_at: string; estimated_delivery_at: string; already_paid: boolean };
    },
    onSuccess: async (result) => {
      setReceipt({ paid_at: result.paid_at, estimated_delivery_at: result.estimated_delivery_at });
      await queryClient.invalidateQueries({ queryKey: ["checkout-trade", id] });
      await queryClient.invalidateQueries({ queryKey: ["credit-balance"] });
      await queryClient.invalidateQueries({ queryKey: ["credit-ledger"] });
      toast.success(result.already_paid ? "Checkout was already completed." : "Demo trade checkout complete.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const set = (key: keyof Address, value: string) => setAddress((old) => ({ ...old, [key]: value }));
  if (isPending) return <PageShell><p className="text-muted-foreground">Loading checkout…</p></PageShell>;
  if (!trade || trade.party_a !== userId || trade.status !== "awaiting_confirmation") return <PageShell><div className="glass rounded-3xl p-7"><h1 className="text-2xl font-bold">Checkout unavailable</h1><p className="mt-2 text-muted-foreground">Only the buyer can check out an active, accepted trade.</p><Button asChild className="mt-5"><Link to="/dashboard/trades">Back to trades</Link></Button></div></PageShell>;
  const fee = tradeFee(Math.abs(Number(trade.agreed_cash)), Number(trade.fee_percent), 50);
  const completed = receipt ?? (trade.checkout_paid_at && trade.estimated_delivery_at ? { paid_at: trade.checkout_paid_at, estimated_delivery_at: trade.estimated_delivery_at } : null);
  const deliveryDate = completed ? new Date(completed.estimated_delivery_at) : new Date(Date.now() + 5 * 86400000);
  const dateLabel = deliveryDate.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  return (
    <PageShell className="max-w-3xl">
      <Link to="/trade/$id" params={{ id }} className="text-sm text-muted-foreground hover:text-foreground">← Back to trade</Link>
      {completed ? (
        <div className="mt-6 space-y-5">
          <section className="glass rounded-3xl p-8 text-center">
            <CheckCircle2 className="mx-auto size-14 text-success" />
            <h1 className="mt-4 text-3xl font-bold">Trade confirmed!</h1>
            <p className="mt-2 text-muted-foreground">Your demo checkout is complete. The agreed Trade Credits have been transferred to the seller.</p>
          </section>
          <section className="glass rounded-3xl p-7">
            <div className="flex items-center gap-3"><PackageCheck className="size-7 text-primary" /><h2 className="text-2xl font-semibold">Demo delivery</h2></div>
            <p className="mt-3 text-muted-foreground">Your delivery is simulated for this demo. No courier has been booked and no tracking number exists.</p>
            <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/5 p-5">
              <p className="text-sm text-muted-foreground">Estimated delivery date</p>
              <p className="mt-1 text-2xl font-bold">{dateLabel}</p>
              <p className="mt-1 text-sm text-muted-foreground">5 days after checkout</p>
            </div>
          </section>
          <Button asChild><Link to="/trade/$id" params={{ id }}>View trade details</Link></Button>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          <div><p className="text-sm font-semibold text-primary">BUYER CHECKOUT</p><h1 className="mt-2 text-4xl font-bold">Complete your trade</h1><p className="mt-2 text-muted-foreground">Add your delivery address and review the agreed amount before continuing.</p></div>
          <section className="glass rounded-3xl p-7">
            <div className="flex items-center gap-2"><MapPin className="size-5 text-primary" /><h2 className="text-xl font-semibold">Delivery address</h2></div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Full name"><Input value={address.full_name} onChange={(e) => set("full_name", e.target.value)} required /></Field>
              <Field label="Phone number"><Input value={address.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" required /></Field>
              <div className="sm:col-span-2"><Field label="House / street / area"><Input value={address.address_line} onChange={(e) => set("address_line", e.target.value)} required /></Field></div>
              <Field label="City"><Input value={address.city} onChange={(e) => set("city", e.target.value)} required /></Field>
              <Field label="State"><Input value={address.state} onChange={(e) => set("state", e.target.value)} required /></Field>
              <Field label="PIN code"><Input value={address.postal_code} onChange={(e) => set("postal_code", e.target.value)} required /></Field>
            </div>
          </section>
          <section className="glass rounded-3xl p-7">
            <h2 className="text-xl font-semibold">Payment summary</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Trade Credits to seller</dt><dd className="font-semibold tabular-nums">{trade.agreed_credits.toLocaleString("en-IN")} TC</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">TradeNet platform fee (cash-based)</dt><dd className="font-semibold tabular-nums">{inr(fee.total)} total</dd></div>
              <div className="flex justify-between gap-4 border-t border-border pt-3"><dt className="font-semibold">Credits deducted at checkout</dt><dd className="text-lg font-bold tabular-nums">{trade.agreed_credits.toLocaleString("en-IN")} TC</dd></div>
            </dl>
            <p className="mt-4 rounded-xl bg-foreground/[0.04] p-3 text-sm text-muted-foreground">Demo checkout only. No real money or cash-based platform fee is collected. The displayed platform fee is informational; any future real-money collection requires a supported payment provider.</p>
            <Button className="mt-5 w-full" size="xl" disabled={pay.isPending || !Object.values(address).every((v) => v.trim().length > 0)} onClick={() => pay.mutate()}>{pay.isPending ? "Processing…" : "Pay with Trade Credits"}</Button>
          </section>
        </div>
      )}
    </PageShell>
  );
}
