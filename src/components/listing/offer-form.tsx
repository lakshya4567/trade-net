import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/site/bits";
import { errorMessage, inr } from "@/lib/format";
import { useCreditBalance, useTradableListings } from "@/lib/my-data";

export type OfferTerms = { offered: string[]; requested: string[]; cash: number; credits: number };

type Props = {
  listingId: string;
  listingTitle: string;
  buyerId: string;
  sellerId: string;
  viewerId: string;
  acceptsCredits: boolean;
  feePercent: number;
  feeSplit: number;
  charging: boolean;
  parentOfferId?: string;
  initial?: OfferTerms;
  onDone: () => void;
};

function ItemPicker({ legend, empty, items, selected, onToggle }: {
  legend: string;
  empty: string;
  items: { id: string; title: string; suggested_value: number }[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{legend}</legend>
      {items.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : null}
      <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
        {items.map((item) => (
          <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2.5 hover:border-primary/40">
            <Checkbox checked={selected.includes(item.id)} onCheckedChange={() => onToggle(item.id)} />
            <span className="min-w-0 flex-1 truncate">{item.title}</span>
            <span className="shrink-0 text-sm text-muted-foreground">{inr(item.suggested_value)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function toggle(list: string[], set: (next: string[]) => void) {
  return (id: string) => set(list.includes(id) ? list.filter((value) => value !== id) : [...list, id]);
}

/** Builds a new offer, or a counteroffer when `parentOfferId` is set. Cash is stored as "buyer pays seller". */
export function OfferForm(props: Props) {
  const { listingId, buyerId, sellerId, viewerId, initial } = props;
  const viewerIsBuyer = viewerId === buyerId;
  const queryClient = useQueryClient();
  const buyerItems = useTradableListings(buyerId);
  const sellerItems = useTradableListings(sellerId, listingId);
  const balance = useCreditBalance(buyerId === viewerId ? viewerId : null);

  const [offered, setOffered] = useState<string[]>(initial?.offered ?? []);
  const [requested, setRequested] = useState<string[]>(initial?.requested ?? []);
  const initialCash = initial?.cash ?? 0;
  const [direction, setDirection] = useState<"buyer" | "seller">(initialCash < 0 ? "seller" : "buyer");
  const [cash, setCash] = useState(initialCash === 0 ? "" : String(Math.abs(initialCash)));
  const [credits, setCredits] = useState(initial?.credits ? String(initial.credits) : "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);


  const cashNumber = Math.max(0, Number(cash) || 0);
  const creditsNumber = Math.max(0, Math.floor(Number(credits) || 0));
  const signedCash = direction === "buyer" ? cashNumber : -cashNumber;
  const feeTotal = (cashNumber * props.feePercent) / 100;
  const feeEach = (feeTotal * props.feeSplit) / 100;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc("create_offer", {
      _listing: listingId,
      _offered: offered,
      _requested: requested,
      _cash: signedCash,
      _credits: creditsNumber,
      _message: message,
      ...(props.parentOfferId ? { _parent: props.parentOfferId } : {}),
    });
    setBusy(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success(props.parentOfferId ? "Counteroffer sent." : "Offer sent. The owner has been notified.");
    await queryClient.invalidateQueries({ queryKey: ["offers"] });
    props.onDone();
  };

  const buyerLabel = viewerIsBuyer ? "Your items to offer" : "Items from the other member";
  const sellerLabel = viewerIsBuyer ? "Also request from this owner" : "Other items of yours to include";
  const buyerPays = viewerIsBuyer ? "I add cash" : "They add cash";
  const sellerPays = viewerIsBuyer ? "I ask for cash" : "I add cash";

  return (
    <form onSubmit={submit} className="space-y-5">
      <p className="text-muted-foreground">
        For <span className="font-semibold text-foreground">{props.listingTitle}</span>. Combine items, cash and credits in any way the owner accepts.
      </p>
      <ItemPicker
        legend={buyerLabel}
        empty={viewerIsBuyer ? "You have no live listings to offer yet. List an asset first to exchange it." : "They have no other live listings."}
        items={buyerItems.data ?? []}
        selected={offered}
        onToggle={toggle(offered, setOffered)}
      />
      <ItemPicker
        legend={sellerLabel}
        empty={viewerIsBuyer ? "This owner has no other live listings." : "You have no other live listings."}
        items={sellerItems.data ?? []}
        selected={requested}
        onToggle={toggle(requested, setRequested)}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cash">
          <Select value={direction} onValueChange={(value) => setDirection(value === "seller" ? "seller" : "buyer")}>
            <SelectTrigger aria-label="Who adds cash"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="buyer">{buyerPays}</SelectItem>
              <SelectItem value="seller">{sellerPays}</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Amount (₹)">
          <Input inputMode="numeric" value={cash} onChange={(event) => setCash(event.target.value.replace(/[^\d.]/g, ""))} placeholder="0" />
        </Field>
      </div>
      {props.acceptsCredits ? (
        <Field
          label="Trade Credits"
          hint={viewerIsBuyer ? `You have ${balance.data ?? 0} credits. Credits are not cash and move only when the trade completes.` : "Credits the other member would pay. Credits are not cash."}
        >
          <Input inputMode="numeric" value={credits} onChange={(event) => setCredits(event.target.value.replace(/\D/g, ""))} placeholder="0" />
        </Field>
      ) : null}
      <Field label="Message (optional)">
        <Textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} rows={3} placeholder="Condition, handover, anything the other person should know." />
      </Field>
      <div className="rounded-2xl border border-border bg-foreground/[0.03] p-4 text-sm">
        <p className="font-semibold">Fees before you confirm</p>
        <p className="mt-1 text-muted-foreground">
          Transaction fee: {props.feePercent}% of the agreed cash value, shared {props.feeSplit}/{100 - props.feeSplit} between both parties
          {cashNumber > 0 ? ` — ${inr(feeEach)} each on this offer` : ""}.{" "}
          {props.charging ? "" : "Fees are not being charged at the moment, so nothing is due."}
        </p>
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? "Sending…" : props.parentOfferId ? "Send counteroffer" : "Send offer"}
      </Button>
    </form>
  );
}
