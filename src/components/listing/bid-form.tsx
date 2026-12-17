import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/site/bits";
import { errorMessage, inr } from "@/lib/format";
import { useTradableListings } from "@/lib/my-data";

type Props = {
  listingId: string;
  viewerId: string;
  startValue: number;
  myCurrentTotal: number | null;
  penaltyPercent: number;
  onDone: () => void;
};

export function BidForm({ listingId, viewerId, startValue, myCurrentTotal, penaltyPercent, onDone }: Props) {
  const items = useTradableListings(viewerId);
  const [cash, setCash] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);

  const cashNumber = Math.max(0, Number(cash) || 0);
  const itemsValue = (items.data ?? [])
    .filter((item) => selected.includes(item.id))
    .reduce((sum, item) => sum + item.suggested_value, 0);
  const total = cashNumber + itemsValue;
  const minimum = myCurrentTotal !== null ? myCurrentTotal : startValue;
  const tooLow = myCurrentTotal !== null ? total <= myCurrentTotal : total < startValue || total <= 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.rpc("place_bid", {
      _listing: listingId,
      _cash: cashNumber,
      _items: selected,
      _items_value: itemsValue,
      _message: message,
    });
    setBusy(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success(myCurrentTotal !== null ? "Your bid was improved." : "Your bid was placed.");
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Cash (₹)">
        <Input inputMode="numeric" value={cash} onChange={(event) => setCash(event.target.value.replace(/[^\d.]/g, ""))} placeholder="0" />
      </Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Your items to include</legend>
        {(items.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">You have no live listings. List an asset to bid with it.</p>
        ) : null}
        <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
          {(items.data ?? []).map((item) => (
            <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2.5 hover:border-primary/40">
              <Checkbox
                checked={selected.includes(item.id)}
                onCheckedChange={() => setSelected((list) => (list.includes(item.id) ? list.filter((value) => value !== item.id) : [...list, item.id]))}
              />
              <span className="min-w-0 flex-1 truncate">{item.title}</span>
              <span className="shrink-0 text-sm text-muted-foreground">{inr(item.suggested_value)}</span>
            </label>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">Items count at the suggested value on your own listings. The seller judges their worth for themselves.</p>
      </fieldset>
      <Field label="Note to the seller (optional)">
        <Textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1000} rows={2} />
      </Field>
      <div className="rounded-2xl border border-border bg-foreground/[0.03] p-4">
        <p className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">Your bid</span>
          <span className="font-display text-2xl font-bold text-primary">{inr(total)}</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {myCurrentTotal !== null ? `Must be higher than your current bid of ${inr(minimum)}.` : `Must be at least the starting value of ${inr(minimum)}.`}
        </p>
      </div>
      <label className="flex cursor-pointer items-start gap-3 text-sm text-muted-foreground">
        <Checkbox checked={agreed} onCheckedChange={(value) => setAgreed(value === true)} className="mt-0.5" />
        <span>
          I understand a bid cannot be withdrawn or reduced, only improved, and that a winning bidder who does not complete the
          trade may face a penalty of at least {penaltyPercent}% of the agreed value, subject to review and appeal.
        </span>
      </label>
      <Button type="submit" size="lg" className="w-full" disabled={busy || tooLow || !agreed}>
        {busy ? "Placing…" : myCurrentTotal !== null ? "Improve my bid" : "Place bid"}
      </Button>
    </form>
  );
}
