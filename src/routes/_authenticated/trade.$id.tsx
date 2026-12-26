import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Star } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, Field, PageShell, Pill } from "@/components/site/bits";
import { TRADE_STATUS_LABEL, dateTime, errorMessage, inr } from "@/lib/format";
import { nameOf, useNames } from "@/lib/my-data";
import { settingFlag, settingNumber, settingsQuery } from "@/lib/queries";
import { tradeFee } from "@/lib/fees";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/trade/$id")({
  head: () => ({
    meta: [
      { title: "Trade — TradeNet" },
      { name: "description", content: "The agreed terms and status of a TradeNet trade." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Trade — TradeNet" },
      { property: "og:description", content: "The agreed terms and status of a TradeNet trade." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TradePage,
});

async function loadTrade(id: string) {
  const { data: trade, error } = await supabase.from("transactions").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!trade) return null;
  const [items, disputes, reviews, shipments] = await Promise.all([
    supabase.from("transaction_items").select("listing_id, giver_id").eq("transaction_id", id),
    supabase.from("disputes").select("*").eq("transaction_id", id).order("created_at", { ascending: false }),
    supabase.from("reviews").select("reviewer_id, rating, comment").eq("transaction_id", id),
    supabase.from("shipments").select("id, provider, status, tracking_number").eq("transaction_id", id),
  ]);
  const ids = (items.data ?? []).map((item) => item.listing_id);
  const { data: listings } = ids.length ? await supabase.from("listings").select("id, title").in("id", ids) : { data: [] };
  const byId = new Map((listings ?? []).map((listing) => [listing.id, listing]));
  return {
    trade,
    items: (items.data ?? []).map((item) => ({ ...item, title: byId.get(item.listing_id)?.title ?? "Listed item" })),
    disputes: disputes.data ?? [],
    reviews: reviews.data ?? [],
    shipments: shipments.data ?? [],
  };
}

type Work = () => PromiseLike<{ error: { message: string } | null }>;

function TradePage() {
  const { id } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: settings = [] } = useQuery(settingsQuery);
  const { data, isPending } = useQuery({ queryKey: ["trade", id], queryFn: () => loadTrade(id) });
  const names = useNames(data ? [data.trade.party_a, data.trade.party_b] : []);
  const [cancelReason, setCancelReason] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeDetails, setDisputeDetails] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const act = useMutation({
    mutationFn: async ({ work }: { work: Work; done: string }) => {
      const { error } = await work();
      if (error) throw new Error(error.message);
    },
    onSuccess: async (_data, variables) => {
      toast.success(variables.done);
      await queryClient.invalidateQueries({ queryKey: ["trade", id] });
      await queryClient.invalidateQueries({ queryKey: ["trades"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (isPending) return <PageShell><p className="text-muted-foreground">Loading trade…</p></PageShell>;
  if (!data) {
    return (
      <PageShell>
        <EmptyState title="Trade not found" body="This trade doesn't exist or you are not part of it." action={<Button asChild><Link to="/dashboard/trades">My trades</Link></Button>} />
      </PageShell>
    );
  }

  const { trade, items, disputes, reviews, shipments } = data;
  const isParty = trade.party_a === userId || trade.party_b === userId;
  const iAmA = trade.party_a === userId;
  const other = iAmA ? trade.party_b : trade.party_a;
  const otherName = nameOf(names.data, other);
  const mineConfirmed = iAmA ? trade.a_confirmed_at : trade.b_confirmed_at;
  const theirsConfirmed = iAmA ? trade.b_confirmed_at : trade.a_confirmed_at;
  const iGive = items.filter((item) => item.giver_id === userId);
  const iGet = items.filter((item) => item.giver_id !== userId);
  const cashFromA = trade.agreed_cash;
  const iPayCash = (iAmA && cashFromA > 0) || (!iAmA && cashFromA < 0);
  const iPayCredits = iAmA && trade.agreed_credits > 0;
  const charging = settingFlag(settings, "charging_enabled");
  const fee = tradeFee(Math.abs(cashFromA), trade.fee_percent, settingNumber(settings, "fee_split_percent", 50));
  const myReview = reviews.find((review) => review.reviewer_id === userId);
  const openDispute = disputes.find((dispute) => dispute.status === "open" || dispute.status === "investigating");

  const submitDispute = (event: FormEvent) => {
    event.preventDefault();
    act.mutate({
      work: () => supabase.from("disputes").insert({ transaction_id: id, opened_by: userId, reason: disputeReason.trim(), details: disputeDetails.trim() || null }),
      done: "Dispute opened. TradeNet staff will review it.",
    });
    setDisputeReason("");
    setDisputeDetails("");
  };
  const submitReview = (event: FormEvent) => {
    event.preventDefault();
    act.mutate({
      work: () => supabase.from("reviews").insert({ transaction_id: id, reviewer_id: userId, reviewee_id: other, rating, comment: comment.trim() || null }),
      done: "Thanks — your review is posted.",
    });
  };
  const submitCancel = (event: FormEvent) => {
    event.preventDefault();
    act.mutate({ work: () => supabase.rpc("cancel_transaction", { _tx: id, _reason: cancelReason }), done: "Trade cancelled. The items are back on the marketplace." });
  };

  return (
    <PageShell className="max-w-4xl">
      <div className="flex flex-wrap items-center gap-3">
        <Pill tone={trade.status === "completed" ? "good" : trade.status === "awaiting_confirmation" ? "gold" : trade.status === "disputed" ? "bad" : "neutral"}>
          {TRADE_STATUS_LABEL[trade.status]}
        </Pill>
        <span className="text-sm text-muted-foreground">Agreed {dateTime(trade.created_at)}</span>
      </div>
      <h1 className="mt-4 text-4xl font-bold">
        Trade {isParty ? `with ${otherName}` : `between ${nameOf(names.data, trade.party_a)} and ${nameOf(names.data, trade.party_b)}`}
      </h1>

      <section className="glass mt-8 rounded-3xl p-7">
        <h2 className="text-2xl font-semibold">Agreed terms</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-border p-5">
            <p className="text-sm font-semibold text-primary">{isParty ? "You give" : `${nameOf(names.data, trade.party_a)} gives`}</p>
            <ul className="mt-2 space-y-1">
              {(isParty ? iGive : items.filter((item) => item.giver_id === trade.party_a)).map((item) => (
                <li key={item.listing_id}><Link to="/listing/$id" params={{ id: item.listing_id }} className="hover:text-primary">{item.title}</Link></li>
              ))}
              {(isParty ? iPayCash : cashFromA > 0) ? <li>{inr(Math.abs(cashFromA))} cash</li> : null}
              {(isParty ? iPayCredits : trade.agreed_credits > 0) ? <li>{trade.agreed_credits} Trade Credits</li> : null}
            </ul>
          </div>
          <div className="rounded-2xl border border-border p-5">
            <p className="text-sm font-semibold text-primary">{isParty ? "You receive" : `${nameOf(names.data, trade.party_b)} gives`}</p>
            <ul className="mt-2 space-y-1">
              {(isParty ? iGet : items.filter((item) => item.giver_id === trade.party_b)).map((item) => (
                <li key={item.listing_id}><Link to="/listing/$id" params={{ id: item.listing_id }} className="hover:text-primary">{item.title}</Link></li>
              ))}
              {(isParty ? !iPayCash && cashFromA !== 0 : cashFromA < 0) ? <li>{inr(Math.abs(cashFromA))} cash</li> : null}
              {isParty && !iAmA && trade.agreed_credits > 0 ? <li>{trade.agreed_credits} Trade Credits</li> : null}
            </ul>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">These are the terms the two parties agreed. TradeNet did not set or verify the values.</p>
        <div className="mt-5 rounded-2xl border border-border bg-foreground/[0.03] p-4 text-sm">
          <p className="font-semibold">Fees</p>
          <p className="mt-1 text-muted-foreground">
            Transaction fee {trade.fee_percent}% of the agreed cash value: {inr(fee.total)} in total, {inr(fee.each)} for each party.{" "}
            {charging ? "" : "Fees are not being charged at the moment, so nothing is due."}
          </p>
        </div>
      </section>

      <section className="glass mt-5 rounded-3xl p-7">
        <h2 className="text-2xl font-semibold">Confirmation</h2>
        <p className="mt-2 text-muted-foreground">A trade is completed only when both sides confirm the exchange has actually happened.</p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {[{ label: isParty ? "You" : nameOf(names.data, trade.party_a), at: isParty ? mineConfirmed : trade.a_confirmed_at }, { label: isParty ? otherName : nameOf(names.data, trade.party_b), at: isParty ? theirsConfirmed : trade.b_confirmed_at }].map((row) => (
            <li key={row.label} className={cn("flex items-center gap-3 rounded-2xl border p-4", row.at ? "border-success/40 bg-success/10" : "border-border")}>
              {row.at ? <Check className="size-5 shrink-0 text-success" aria-hidden="true" /> : <Clock className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />}
              <span className="min-w-0">
                <span className="block truncate font-semibold">{row.label}</span>
                <span className="block text-sm text-muted-foreground">{row.at ? `Confirmed ${dateTime(row.at)}` : "Not confirmed yet"}</span>
              </span>
            </li>
          ))}
        </ul>
        {isParty && trade.status === "awaiting_confirmation" ? (
          <div className="mt-6 space-y-5">
            {!mineConfirmed ? (
              <Button size="xl" disabled={act.isPending} onClick={() => act.mutate({ work: () => supabase.rpc("confirm_transaction", { _tx: id }), done: "Confirmed on your side." })}>
                I confirm the exchange is done
              </Button>
            ) : (
              <p className="text-primary">You have confirmed. Waiting for {otherName}.</p>
            )}
            <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" onSubmit={submitCancel}>
              <Field label="Cancel this trade">
                <Input value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="Reason (optional)" maxLength={500} />
              </Field>
              <Button type="submit" variant="destructive" disabled={act.isPending}>Cancel trade</Button>
            </form>
            <p className="text-sm text-muted-foreground">Once fees are charged, applicable fees may be retained on cancellation. None are charged now.</p>
          </div>
        ) : null}
        {trade.status === "cancelled" ? <p className="mt-5 text-muted-foreground">This trade was cancelled{trade.cancel_reason ? `: ${trade.cancel_reason}` : "."}</p> : null}
        {trade.status === "completed" && trade.completed_at ? <p className="mt-5 text-success">Completed {dateTime(trade.completed_at)}.</p> : null}
      </section>

      {isParty && iAmA && trade.status === "awaiting_confirmation" ? (
        <section className="glass mt-5 rounded-3xl p-7">
          <h2 className="text-2xl font-semibold">Buyer checkout</h2>
          <p className="mt-2 text-muted-foreground">Continue to the delivery address, credit breakdown, and demo delivery estimate.</p>
          <Button asChild className="mt-4"><Link to="/checkout/$id" params={{ id }}>Continue Pay</Link></Button>
        </section>
      ) : null}

      <section className="glass mt-5 grid gap-6 rounded-3xl p-7 sm:grid-cols-2">
        <div>
          <h2 className="text-xl font-semibold">Payment</h2>
          <p className="mt-2 text-muted-foreground">Online payment is not available yet. Any cash is settled directly between the two parties; TradeNet has not received or checked a payment for this trade.</p>
        </div>
        <div>
          <h2 className="text-xl font-semibold">Delivery</h2>
          <p className="mt-2 text-muted-foreground">
            {shipments.length === 0
              ? "No shipment has been booked. Delivery booking through logistics partners is not available yet, so the handover is arranged between the two parties."
              : shipments.map((shipment) => `${shipment.provider ?? "Provider"}: ${shipment.status}${shipment.tracking_number ? ` (${shipment.tracking_number})` : ""}`).join(" · ")}
          </p>
        </div>
      </section>

      {isParty && trade.status === "completed" ? (
        <section className="glass mt-5 rounded-3xl p-7">
          <h2 className="text-2xl font-semibold">Review {otherName}</h2>
          {myReview ? (
            <p className="mt-3 text-muted-foreground">You rated this trade {myReview.rating} out of 5{myReview.comment ? `: "${myReview.comment}"` : "."}</p>
          ) : (
            <form onSubmit={submitReview} className="mt-4 space-y-4">
              <fieldset>
                <legend className="text-sm font-semibold">Rating</legend>
                <div className="mt-2 flex gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button key={value} type="button" onClick={() => setRating(value)} aria-label={`${value} out of 5`} aria-pressed={rating === value} className="rounded-full p-1.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                      <Star className={cn("size-7", value <= rating ? "fill-primary text-primary" : "text-muted-foreground")} />
                    </button>
                  ))}
                </div>
              </fieldset>
              <Field label="Comment (optional)"><Textarea value={comment} onChange={(event) => setComment(event.target.value)} maxLength={2000} rows={3} /></Field>
              <Button type="submit" disabled={act.isPending}>Post review</Button>
            </form>
          )}
        </section>
      ) : null}

      <section className="glass mt-5 rounded-3xl p-7">
        <h2 className="text-2xl font-semibold">Disputes</h2>
        {disputes.length === 0 ? <p className="mt-2 text-muted-foreground">No dispute has been opened on this trade.</p> : null}
        <ul className="mt-4 space-y-3">
          {disputes.map((dispute) => (
            <li key={dispute.id} className="rounded-2xl border border-border p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                <p className="font-semibold">{dispute.reason}</p>
                <Pill className="capitalize">{dispute.status}</Pill>
              </div>
              {dispute.details ? <p className="mt-2 text-muted-foreground">{dispute.details}</p> : null}
              <p className="mt-2 text-sm text-muted-foreground">Opened by {dispute.opened_by === userId ? "you" : nameOf(names.data, dispute.opened_by)} · {dateTime(dispute.created_at)}</p>
              {dispute.resolution ? <p className="mt-2">Resolution: {dispute.resolution}</p> : null}
            </li>
          ))}
        </ul>
        {isParty && !openDispute && (trade.status === "awaiting_confirmation" || trade.status === "completed") ? (
          <form onSubmit={submitDispute} className="mt-5 space-y-4">
            <Field label="Open a dispute" hint="The trade is paused while TradeNet staff review it.">
              <Input value={disputeReason} onChange={(event) => setDisputeReason(event.target.value)} required maxLength={200} placeholder="What went wrong?" />
            </Field>
            <Field label="Details"><Textarea value={disputeDetails} onChange={(event) => setDisputeDetails(event.target.value)} maxLength={4000} rows={3} /></Field>
            <Button type="submit" variant="glass" disabled={act.isPending}>Open dispute</Button>
          </form>
        ) : null}
      </section>
    </PageShell>
  );
}
