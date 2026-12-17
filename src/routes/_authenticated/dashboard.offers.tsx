import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, Pill } from "@/components/site/bits";
import { OfferForm } from "@/components/listing/offer-form";
import { OFFER_STATUS_LABEL, dateTime, errorMessage, inr } from "@/lib/format";
import { nameOf, useNames } from "@/lib/my-data";
import { settingFlag, settingNumber, settingsQuery } from "@/lib/queries";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/dashboard/offers")({ component: Offers });

type OfferView = Tables<"offers"> & {
  listingTitle: string;
  acceptsCredits: boolean;
  offered: { id: string; title: string }[];
  requested: { id: string; title: string }[];
  events: { id: string; event: string; actor_id: string | null; created_at: string }[];
};

const EVENT_LABEL: Record<string, string> = {
  created: "Offer made",
  created_as_counter: "Sent as a counteroffer",
  countered: "Countered with new terms",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

async function loadOffers(userId: string): Promise<OfferView[]> {
  const { data: offers, error } = await supabase
    .from("offers").select("*").or(`from_user.eq.${userId},to_user.eq.${userId}`).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  const ids = offers.map((offer) => offer.id);
  if (ids.length === 0) return [];
  const [items, events] = await Promise.all([
    supabase.from("offer_items").select("offer_id, listing_id, side").in("offer_id", ids),
    supabase.from("offer_events").select("id, offer_id, event, actor_id, created_at").in("offer_id", ids).order("created_at"),
  ]);
  const listingIds = [...new Set([...offers.map((offer) => offer.listing_id), ...(items.data ?? []).map((item) => item.listing_id)])];
  const { data: listings } = await supabase.from("listings").select("id, title, accepts_credits").in("id", listingIds);
  const byId = new Map((listings ?? []).map((listing) => [listing.id, listing]));
  const title = (id: string) => byId.get(id)?.title ?? "Listing no longer available";
  return offers.map((offer) => ({
    ...offer,
    listingTitle: title(offer.listing_id),
    acceptsCredits: byId.get(offer.listing_id)?.accepts_credits ?? false,
    offered: (items.data ?? []).filter((item) => item.offer_id === offer.id && item.side === "offered").map((item) => ({ id: item.listing_id, title: title(item.listing_id) })),
    requested: (items.data ?? []).filter((item) => item.offer_id === offer.id && item.side === "requested").map((item) => ({ id: item.listing_id, title: title(item.listing_id) })),
    events: (events.data ?? []).filter((event) => event.offer_id === offer.id),
  }));
}

function Terms({ offer, userId }: { offer: OfferView; userId: string }) {
  const iAmBuyer = offer.buyer_id === userId;
  const buyerGives = [
    ...offer.offered.map((item) => item.title),
    ...(offer.cash_amount > 0 ? [`${inr(offer.cash_amount)} cash`] : []),
    ...(offer.credits_amount > 0 ? [`${offer.credits_amount} Trade Credits`] : []),
  ];
  const sellerGives = [offer.listingTitle, ...offer.requested.map((item) => item.title), ...(offer.cash_amount < 0 ? [`${inr(-offer.cash_amount)} cash`] : [])];
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border border-border p-4">
        <dt className="text-sm font-semibold text-primary">{iAmBuyer ? "You give" : "They give"}</dt>
        <dd className="mt-1">{buyerGives.length ? buyerGives.join(" + ") : "Nothing"}</dd>
      </div>
      <div className="rounded-2xl border border-border p-4">
        <dt className="text-sm font-semibold text-primary">{iAmBuyer ? "You receive" : "You give"}</dt>
        <dd className="mt-1">{sellerGives.join(" + ")}</dd>
      </div>
    </dl>
  );
}

function Offers() {
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [counter, setCounter] = useState<OfferView | null>(null);
  const { data: settings = [] } = useQuery(settingsQuery);
  const { data: offers, isPending } = useQuery({ queryKey: ["offers", userId], queryFn: () => loadOffers(userId) });
  const names = useNames((offers ?? []).flatMap((offer) => [offer.from_user, offer.to_user]));

  const respond = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "accept" | "reject" | "withdraw" }) => {
      const { data, error } = await supabase.rpc("respond_offer", { _offer: id, _action: action });
      if (error) throw new Error(error.message);
      return { action, tradeId: data };
    },
    onSuccess: async ({ action, tradeId }) => {
      await queryClient.invalidateQueries({ queryKey: ["offers"] });
      if (action === "accept" && tradeId) {
        toast.success("Offer accepted. Confirm the trade once the exchange has happened.");
        await navigate({ to: "/trade/$id", params: { id: tradeId } });
      } else {
        toast.success(action === "reject" ? "Offer rejected." : "Offer withdrawn.");
      }
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const incoming = (offers ?? []).filter((offer) => offer.to_user === userId);
  const sent = (offers ?? []).filter((offer) => offer.from_user === userId);

  const list = (rows: OfferView[], empty: string) =>
    rows.length === 0 ? (
      <EmptyState title="No offers here" body={empty} action={<Button asChild><Link to="/marketplace">Browse the marketplace</Link></Button>} />
    ) : (
      <ul className="space-y-4">
        {rows.map((offer) => {
          const mine = offer.from_user === userId;
          const open = offer.status === "pending";
          return (
            <li key={offer.id} className="glass space-y-4 rounded-3xl p-6">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <Link to="/listing/$id" params={{ id: offer.listing_id }} className="block truncate text-xl font-semibold hover:text-primary">{offer.listingTitle}</Link>
                  <p className="text-sm text-muted-foreground">
                    {mine ? `To ${nameOf(names.data, offer.to_user)}` : `From ${nameOf(names.data, offer.from_user)}`} · {dateTime(offer.created_at)}
                    {offer.parent_offer_id ? " · counteroffer" : ""}
                  </p>
                </div>
                <Pill tone={offer.status === "accepted" ? "good" : open ? "gold" : "neutral"}>{OFFER_STATUS_LABEL[offer.status]}</Pill>
              </div>
              <Terms offer={offer} userId={userId} />
              {offer.message ? <p className="rounded-2xl bg-foreground/[0.04] p-4 text-muted-foreground">"{offer.message}"</p> : null}
              {open ? (
                <div className="flex flex-wrap gap-2">
                  {!mine ? (
                    <>
                      <Button disabled={respond.isPending} onClick={() => respond.mutate({ id: offer.id, action: "accept" })}>Accept</Button>
                      <Button variant="glass" onClick={() => setCounter(offer)}>Counter</Button>
                      <Button variant="ghost" disabled={respond.isPending} onClick={() => respond.mutate({ id: offer.id, action: "reject" })}>Reject</Button>
                    </>
                  ) : (
                    <Button variant="glass" disabled={respond.isPending} onClick={() => respond.mutate({ id: offer.id, action: "withdraw" })}>Withdraw offer</Button>
                  )}
                </div>
              ) : null}
              <details className="text-sm text-muted-foreground">
                <summary className="cursor-pointer font-medium hover:text-foreground">Offer history</summary>
                <ol className="mt-2 space-y-1">
                  {offer.events.map((event) => (
                    <li key={event.id}>{dateTime(event.created_at)} — {EVENT_LABEL[event.event] ?? event.event} by {event.actor_id === userId ? "you" : nameOf(names.data, event.actor_id)}</li>
                  ))}
                </ol>
              </details>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold">Offers</h1>
      {isPending ? <p className="text-muted-foreground">Loading…</p> : null}
      <Tabs defaultValue="incoming">
        <TabsList>
          <TabsTrigger value="incoming">Incoming ({incoming.filter((offer) => offer.status === "pending").length})</TabsTrigger>
          <TabsTrigger value="sent">Sent ({sent.filter((offer) => offer.status === "pending").length})</TabsTrigger>
        </TabsList>
        <TabsContent value="incoming" className="mt-5">{list(incoming, "Offers other members make to you appear here.")}</TabsContent>
        <TabsContent value="sent" className="mt-5">{list(sent, "Offers and counteroffers you send appear here.")}</TabsContent>
      </Tabs>

      <Dialog open={counter !== null} onOpenChange={(open) => { if (!open) setCounter(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Counter with new terms</DialogTitle>
            <DialogDescription>Your counteroffer replaces the offer you received.</DialogDescription>
          </DialogHeader>
          {counter ? (
            <OfferForm
              key={counter.id}
              listingId={counter.listing_id}
              listingTitle={counter.listingTitle}
              buyerId={counter.buyer_id}
              sellerId={counter.seller_id}
              viewerId={userId}
              acceptsCredits={counter.acceptsCredits}
              feePercent={settingNumber(settings, "transaction_fee_percent", 0)}
              feeSplit={settingNumber(settings, "fee_split_percent", 50)}
              charging={settingFlag(settings, "charging_enabled")}
              parentOfferId={counter.id}
              initial={{ offered: counter.offered.map((item) => item.id), requested: counter.requested.map((item) => item.id), cash: counter.cash_amount, credits: counter.credits_amount }}
              onDone={() => setCounter(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
