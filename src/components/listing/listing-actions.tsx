import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, useNow } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage, inr, isLive } from "@/lib/format";
import { listingQuery, settingFlag, settingNumber, type ListingDetail, type Setting } from "@/lib/queries";
import { BidForm } from "./bid-form";
import { OfferForm } from "./offer-form";
import { ReportDialog } from "./report-dialog";

function SaveButton({ listingId, userId }: { listingId: string; userId: string }) {
  const queryClient = useQueryClient();
  const key = ["saved", userId, listingId];
  const { data: saved } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data } = await supabase.from("saved_listings").select("listing_id").eq("user_id", userId).eq("listing_id", listingId).maybeSingle();
      return data !== null;
    },
  });
  const toggle = useMutation({
    mutationFn: async () => {
      const result = saved
        ? await supabase.from("saved_listings").delete().eq("user_id", userId).eq("listing_id", listingId)
        : await supabase.from("saved_listings").insert({ user_id: userId, listing_id: listingId });
      if (result.error) throw new Error(result.error.message);
    },
    onSuccess: async () => {
      toast.success(saved ? "Removed from saved listings." : "Saved to your dashboard.");
      await queryClient.invalidateQueries({ queryKey: ["saved"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  return (
    <Button variant="glass" onClick={() => toggle.mutate()} disabled={toggle.isPending} aria-pressed={saved === true}>
      <Heart className={saved ? "fill-primary text-primary" : ""} />
      {saved ? "Saved" : "Save"}
    </Button>
  );
}

export function ListingActions({ detail, settings }: { detail: ListingDetail; settings: Setting[] }) {
  const { listing, bids } = detail;
  const { user, ready } = useAuth();
  const now = useNow();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [offerOpen, setOfferOpen] = useState(false);
  const [bidOpen, setBidOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const live = now === null ? listing.status === "active" : isLive(listing, now);
  const isOwner = user !== null && user.id === listing.owner_id;
  const myBid = user ? bids.find((bid) => bid.bidder_id === user.id && bid.status === "active") : undefined;
  const refresh = () => queryClient.invalidateQueries({ queryKey: listingQuery(listing.id).queryKey });

  const message = async () => {
    if (!listing.owner_id) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("start_conversation", { _other: listing.owner_id, _listing: listing.id });
    setBusy(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    await navigate({ to: "/dashboard/messages", search: { c: data } });
  };

  const endAuction = async (winningBid?: string) => {
    setBusy(true);
    const { data, error } = await supabase.rpc("end_auction", { _listing: listing.id, ...(winningBid ? { _winning_bid: winningBid } : {}) });
    setBusy(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    await refresh();
    if (data) {
      toast.success("Offer chosen. A trade has been opened.");
      await navigate({ to: "/trade/$id", params: { id: data } });
    } else {
      toast.success("Auction ended without choosing an offer.");
    }
  };

  if (listing.is_demo) {
    return (
      <div className="rounded-2xl border border-border bg-foreground/[0.03] p-5">
        <p className="font-semibold">This is a demonstration listing</p>
        <p className="mt-1 text-muted-foreground">It shows how a listing looks. It has no owner and cannot receive offers or messages.</p>
        <Button asChild className="mt-4"><Link to="/sell">List a real asset</Link></Button>
      </div>
    );
  }

  if (!ready) return <div className="h-12 animate-pulse rounded-full bg-foreground/5" />;

  if (!user) {
    return (
      <div className="space-y-3">
        <Button asChild size="xl" className="w-full">
          <Link to="/auth" search={{ redirect: `/listing/${listing.id}` }}>
            Sign in to {listing.kind === "auction" ? "place a bid" : "make an offer"}
          </Link>
        </Button>
        <p className="text-sm text-muted-foreground">You need a free account to make offers, bid, save listings and message owners.</p>
      </div>
    );
  }

  if (isOwner) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-primary/40 bg-primary/10 p-5">
          <p className="font-semibold text-primary">This is your listing</p>
          <p className="mt-1 text-muted-foreground">
            {listing.kind === "auction" ? "You can end the auction early, choose an offer below, or reject all offers." : "Offers you receive appear in your dashboard."}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="glass"><Link to="/dashboard/listings">Manage listing</Link></Button>
          {listing.kind === "standard" ? <Button asChild><Link to="/dashboard/offers">View offers</Link></Button> : null}
          {listing.kind === "auction" && listing.status === "active" ? (
            <Button variant="destructive" disabled={busy} onClick={() => void endAuction()}>
              End auction and reject all offers
            </Button>
          ) : null}
        </div>
        {listing.kind === "auction" && listing.status === "active" && bids.some((bid) => bid.status === "active") ? (
          <div className="space-y-2">
            <p className="font-semibold">Choose a winning offer</p>
            {bids.filter((bid) => bid.status === "active").map((bid) => (
              <div key={bid.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border p-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{bid.bidder_name} · {inr(bid.total_value)}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {inr(bid.cash_amount)} cash{bid.items.length ? ` + ${bid.items.map((item) => item.title).join(", ")}` : ""}
                  </p>
                </div>
                <Button size="sm" disabled={busy} onClick={() => void endAuction(bid.id)}>Choose</Button>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {live && listing.kind === "standard" ? (
        <Button size="xl" className="w-full" onClick={() => setOfferOpen(true)}>Make an offer</Button>
      ) : null}
      {live && listing.kind === "auction" ? (
        <Button size="xl" className="w-full" onClick={() => setBidOpen(true)}>
          {myBid ? `Improve my bid (${inr(myBid.total_value)})` : "Place a bid"}
        </Button>
      ) : null}
      {!live ? <p className="rounded-2xl border border-border p-4 text-muted-foreground">This listing is no longer open to offers.</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button variant="glass" onClick={() => void message()} disabled={busy}>
          <MessageCircle />
          Message owner
        </Button>
        <SaveButton listingId={listing.id} userId={user.id} />
        <ReportDialog targetType="listing" targetId={listing.id} reporterId={user.id} />
      </div>

      <Dialog open={offerOpen} onOpenChange={setOfferOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Build your offer</DialogTitle>
            <DialogDescription>The owner can accept, reject or counter. Nothing is final until both of you confirm the trade.</DialogDescription>
          </DialogHeader>
          {listing.owner_id ? (
            <OfferForm
              listingId={listing.id}
              listingTitle={listing.title}
              buyerId={user.id}
              sellerId={listing.owner_id}
              viewerId={user.id}
              acceptsCredits={listing.accepts_credits}
              feePercent={settingNumber(settings, "transaction_fee_percent", 0)}
              feeSplit={settingNumber(settings, "fee_split_percent", 50)}
              charging={settingFlag(settings, "charging_enabled")}
              onDone={() => setOfferOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={bidOpen} onOpenChange={setBidOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{myBid ? "Improve your bid" : "Place a bid"}</DialogTitle>
            <DialogDescription>Bid cash, your own listed items, or both. Bids and bidder names are public.</DialogDescription>
          </DialogHeader>
          <BidForm
            listingId={listing.id}
            viewerId={user.id}
            startValue={listing.auction_start_value ?? 0}
            myCurrentTotal={myBid ? (myBid.total_value ?? 0) : null}
            penaltyPercent={settingNumber(settings, "default_penalty_min_percent", 5)}
            onDone={() => { setBidOpen(false); void refresh(); }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
