import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImagePlus, X } from "lucide-react";
import { AiListingHelper } from "@/components/listing/ai-listing-helper";
import { BulkListingScanner, type BulkScanItem } from "@/components/listing/bulk-listing-scanner";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/site/bits";
import { CONDITIONS, CONDITION_LABEL, METHODS, errorMessage, inr, type MethodKey } from "@/lib/format";
import { categoriesQuery, settingFlag, settingNumber, settingsQuery } from "@/lib/queries";
import type { Enums, Tables } from "@/integrations/supabase/types";

const MAX_PHOTOS = 8;
const MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const NONE = "none";

export type ExistingImage = { id: string; path: string | null; url: string };

type Props = {
  userId: string;
  existing?: Tables<"listings">;
  existingImages?: ExistingImage[];
  onSaved: (id: string) => void;
};

function durations(settings: { key: string; value: unknown }[]): number[] {
  const raw = settings.find((setting) => setting.key === "auction_durations")?.value;
  const list = Array.isArray(raw) ? raw.filter((value): value is number => typeof value === "number") : [];
  return list.length ? list : [1, 3, 5, 7];
}

export function ListingForm({ userId, existing, existingImages = [], onSaved }: Props) {
  const { data: categories = [] } = useQuery(categoriesQuery);
  const { data: settings = [] } = useQuery(settingsQuery);
  const editing = existing !== undefined;

  const [kind, setKind] = useState<Enums<"listing_kind">>(existing?.kind ?? "standard");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [categoryId, setCategoryId] = useState(existing?.category_id ?? NONE);
  const [subcategoryId, setSubcategoryId] = useState(existing?.subcategory_id ?? NONE);
  const [brand, setBrand] = useState(existing?.brand ?? "");
  const [model, setModel] = useState(existing?.model ?? "");
  const [condition, setCondition] = useState<Enums<"item_condition">>(existing?.condition ?? "good");
  const [quantity, setQuantity] = useState(String(existing?.quantity ?? 1));
  const [value, setValue] = useState(existing ? String(existing.suggested_value) : "");
  const [city, setCity] = useState(existing?.city ?? "");
  const [state, setState] = useState(existing?.state ?? "");
  const [methods, setMethods] = useState<Record<MethodKey, boolean>>({
    exchange: existing?.accepts_exchange ?? true,
    exchange_cash: existing?.accepts_exchange_cash ?? true,
    cash: existing?.accepts_cash ?? true,
    credits: existing?.accepts_credits ?? false,
  });
  const [preferred, setPreferred] = useState(existing?.preferred_items ?? "");
  const [cashAdjustment, setCashAdjustment] = useState(existing?.cash_adjustment ?? "either");
  const [days, setDays] = useState("30");
  const [startValue, setStartValue] = useState(existing?.auction_start_value ? String(existing.auction_start_value) : "");
  const [auctionDays, setAuctionDays] = useState("7");
  const [kept, setKept] = useState(existingImages);
  const [files, setFiles] = useState<{ file: File; preview: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [bulkItems, setBulkItems] = useState<(BulkScanItem & { categoryId: string; suggestedValue: string; condition: Enums<"item_condition"> })[]>([]);

  const parents = categories.filter((category) => category.parent_id === null);
  const children = categories.filter((category) => category.parent_id === categoryId);
  const category = categories.find((entry) => entry.id === categoryId);
  const maxDays = settingNumber(settings, "max_listing_days", 60);
  const dayChoices = [7, 15, 30, 45, 60].filter((choice) => choice <= maxDays);
  const charging = settingFlag(settings, "charging_enabled");

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const room = MAX_PHOTOS - kept.length - files.length;
    const accepted: { file: File; preview: string }[] = [];
    for (const file of Array.from(list)) {
      if (!PHOTO_TYPES.includes(file.type)) { toast.error(`${file.name} is not a JPEG, PNG or WebP image.`); continue; }
      if (file.size > MAX_BYTES) { toast.error(`${file.name} is larger than 5 MB.`); continue; }
      if (accepted.length >= room) { toast.error(`A listing can have up to ${MAX_PHOTOS} photos.`); break; }
      accepted.push({ file, preview: URL.createObjectURL(file) });
    }
    setFiles((current) => [...current, ...accepted]);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const auction = kind === "auction";
    if (!auction && !Object.values(methods).some(Boolean)) { toast.error("Choose at least one trading method."); return; }
    if (bulkItems.length > 0 && (editing || auction)) { toast.error("Bulk scan is available for new standard listings only."); return; }
    if (bulkItems.some((item) => item.title.trim().length < 3)) { toast.error("Every bulk item needs a title of at least 3 characters."); return; }
    if (bulkItems.some((item) => item.categoryId === NONE)) { toast.error("Choose a category for every bulk item."); return; }
    if (bulkItems.some((item) => !Number.isFinite(Number(item.suggestedValue)) || Number(item.suggestedValue) <= 0)) { toast.error("Enter a suggested value greater than ₹0 for every bulk item."); return; }
    setBusy(true);
    try {
      const shared = {
        title: title.trim(),
        description: description.trim(),
        category_id: categoryId === NONE ? null : categoryId,
        subcategory_id: subcategoryId === NONE ? null : subcategoryId,
        brand: brand.trim() || null,
        model: model.trim() || null,
        condition,
        quantity: Math.max(1, Math.floor(Number(quantity) || 1)),
        suggested_value: Math.max(0, Number(auction ? startValue : value) || 0),
        city: city.trim() || null,
        state: state.trim() || null,
        accepts_exchange: methods.exchange,
        accepts_exchange_cash: methods.exchange_cash,
        accepts_cash: methods.cash,
        accepts_credits: methods.credits,
        preferred_items: preferred.trim() || null,
        cash_adjustment: cashAdjustment,
      };
      if (!existing && bulkItems.length > 0) {
        const ends = new Date(Date.now() + Number(days) * 86400000).toISOString();
        const rows = bulkItems.map((item) => ({
          ...shared,
          title: item.title.trim(),
          description: item.description.trim(),
          category_id: item.categoryId === NONE ? null : item.categoryId,
          subcategory_id: null,
          brand: item.brand?.trim() || null,
          model: item.model?.trim() || null,
          quantity: 1,
          condition: item.condition,
          suggested_value: Number(item.suggestedValue),
          owner_id: userId,
          kind: "standard" as const,
          expires_at: ends,
        }));
        const { data: created, error: createError } = await supabase.from("listings").insert(rows).select("id");
        if (createError) throw createError;
        const uploaded: { listing_id: string; path: string; sort_order: number }[] = [];
        try {
          if (created.length !== bulkItems.length) throw new Error("Not all bulk listings were created. Please try again.");
          for (const [index, item] of bulkItems.entries()) {
            const createdListing = created[index];
            if (!createdListing) throw new Error("A bulk listing could not be matched to its image.");
            const path = `${userId}/${crypto.randomUUID()}.jpg`;
            const { error } = await supabase.storage.from("listing-images").upload(path, item.file, { contentType: "image/jpeg" });
            if (error) throw error;
            uploaded.push({ listing_id: createdListing.id, path, sort_order: 0 });
          }
          const { error } = await supabase.from("listing_images").insert(uploaded);
          if (error) throw error;
        } catch (error) {
          const paths = uploaded.map((entry) => entry.path);
          if (paths.length) await supabase.storage.from("listing-images").remove(paths);
          await supabase.from("listings").delete().in("id", created.map((entry) => entry.id));
          throw error;
        }
        toast.success(`${created.length} separate listings published.`);
        const firstCreated = created[0];
        if (!firstCreated) throw new Error("Your bulk listings were saved, but no listing ID was returned.");
        onSaved(firstCreated.id);
        return;
      }
      let listingId: string;
      if (existing) {
        const { error } = await supabase
          .from("listings")
          .update({ ...shared, ...(auction ? { auction_start_value: Math.max(0, Number(startValue) || 0) } : {}) })
          .eq("id", existing.id);
        if (error) throw error;
        listingId = existing.id;
        const removed = existingImages.filter((image) => !kept.some((entry) => entry.id === image.id));
        if (removed.length) {
          const { error: removeError } = await supabase.from("listing_images").delete().in("id", removed.map((image) => image.id));
          if (removeError) throw removeError;
          const paths = removed.flatMap((image) => (image.path ? [image.path] : []));
          if (paths.length) await supabase.storage.from("listing-images").remove(paths);
        }
      } else {
        const ends = new Date(Date.now() + Number(auction ? auctionDays : days) * 86400000).toISOString();
        const { data, error } = await supabase
          .from("listings")
          .insert({
            ...shared,
            owner_id: userId,
            kind,
            expires_at: ends,
            ...(auction ? { auction_ends_at: ends, auction_start_value: Math.max(0, Number(startValue) || 0) } : {}),
          })
          .select("id")
          .single();
        if (error) throw error;
        listingId = data.id;
      }
      const uploaded: { listing_id: string; path: string; sort_order: number }[] = [];
      for (const [index, entry] of files.entries()) {
        const extension = entry.file.type === "image/png" ? "png" : entry.file.type === "image/webp" ? "webp" : "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${extension}`;
        const { error } = await supabase.storage.from("listing-images").upload(path, entry.file, { contentType: entry.file.type });
        if (error) throw error;
        uploaded.push({ listing_id: listingId, path, sort_order: kept.length + index });
      }
      if (uploaded.length) {
        const { error } = await supabase.from("listing_images").insert(uploaded);
        if (error) throw error;
      }
      toast.success(existing ? "Listing updated." : "Your listing is live.");
      onSaved(listingId);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-8">
      {!editing ? (
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-3 text-lg font-semibold">Listing type</legend>
          {([["standard", "Standard listing", "Receive offers of items, cash or credits and negotiate."], ["auction", "Auction", "Members compete with cash, items or both. You choose the winner."]] as const).map(([option, label, blurb]) => (
            <label key={option} className={`cursor-pointer rounded-2xl border p-5 transition-colors ${kind === option ? "border-primary bg-primary/10" : "border-border hover:border-primary/40"}`}>
              <input type="radio" name="kind" value={option} checked={kind === option} onChange={() => { if (option === "auction" && bulkItems.length > 0) { toast.info("Clear the bulk listing queue before switching to an auction."); return; } setKind(option); }} className="sr-only" />
              <span className="block font-semibold">{label}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{blurb}</span>
            </label>
          ))}
        </fieldset>
      ) : null}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Photos</h2>
        <div className="flex flex-wrap gap-3">
          {kept.map((image) => (
            <div key={image.id} className="relative size-28 overflow-hidden rounded-2xl border border-border">
              <img src={image.url} alt="" className="size-full object-cover" />
              <button type="button" aria-label="Remove photo" onClick={() => setKept((list) => list.filter((entry) => entry.id !== image.id))} className="absolute right-1 top-1 rounded-full bg-background/80 p-1">
                <X className="size-4" />
              </button>
            </div>
          ))}
          {files.map((entry) => (
            <div key={entry.preview} className="relative size-28 overflow-hidden rounded-2xl border border-border">
              <img src={entry.preview} alt="" className="size-full object-cover" />
              <button type="button" aria-label="Remove photo" onClick={() => setFiles((list) => list.filter((item) => item.preview !== entry.preview))} className="absolute right-1 top-1 rounded-full bg-background/80 p-1">
                <X className="size-4" />
              </button>
            </div>
          ))}
          {kept.length + files.length < MAX_PHOTOS ? (
            <label className="flex size-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-input text-sm text-muted-foreground hover:border-primary hover:text-primary">
              <ImagePlus className="size-6" aria-hidden="true" />
              Add photos
              <input type="file" accept={PHOTO_TYPES.join(",")} multiple className="sr-only" onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
            </label>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">Up to {MAX_PHOTOS} photos, JPEG, PNG or WebP, 5 MB each. The first photo is the cover.</p>
        {!editing ? (
          {kind === "standard" && <BulkListingScanner
            categories={parents}
            onConfirm={(items) => {
              setBulkItems((current) => [...current, ...items.map((item) => ({
                ...item,
                categoryId: parents.find((entry) => entry.name.toLowerCase() === item.category?.toLowerCase())?.id ?? NONE,
                suggestedValue: "",
                condition,
              }))]);
              toast.success(`${items.length} item(s) added to your bulk listing queue.`);
            }}
          />
        ) : null}
        {!editing && kept.length + files.length < MAX_PHOTOS ? (
          <AiListingHelper
            categories={parents}
            onApply={(file, suggestion) => {
              setFiles((current) => [...current, { file, preview: URL.createObjectURL(file) }]);
              setTitle(suggestion.title);
              setDescription(suggestion.description);
              if (suggestion.brand) setBrand(suggestion.brand);
              if (suggestion.model) setModel(suggestion.model);
              const match = parents.find((entry) => entry.name.toLowerCase() === suggestion.category?.toLowerCase());
              if (match) {
                setCategoryId(match.id);
                setSubcategoryId(NONE);
              }
              if (suggestion.missingDetails.length) {
                toast.info(`Please confirm: ${suggestion.missingDetails.join(" · ")}`);
              }
            }}
          />
        ) : null}
      </section>

      {bulkItems.length > 0 && (
        <section className="space-y-4 rounded-2xl border border-primary/30 bg-primary/[0.04] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="font-semibold">Bulk listing workspace</h2><p className="text-sm text-muted-foreground">{bulkItems.length} separate item(s) ready for review. Each will become its own listing.</p></div>
            <Button type="button" size="sm" variant="outline" onClick={() => setBulkItems([])}>Clear all</Button>
          </div>
          <div className="space-y-3">
            {bulkItems.map((item, index) => (
              <div key={item.preview} className="grid gap-3 rounded-xl border border-border bg-background/70 p-3 sm:grid-cols-[104px_1fr_auto]">
                <img src={item.preview} alt="" className="h-24 w-full rounded-lg bg-muted object-contain sm:w-24" />
                <div className="min-w-0 space-y-2">
                  <Input aria-label={`Item ${index + 1} title`} value={item.title} onChange={(event) => setBulkItems((current) => current.map((entry, i) => i === index ? { ...entry, title: event.target.value } : entry))} maxLength={120} />
                  <Textarea aria-label={`Item ${index + 1} description`} value={item.description} onChange={(event) => setBulkItems((current) => current.map((entry, i) => i === index ? { ...entry, description: event.target.value } : entry))} rows={2} maxLength={1200} />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input aria-label={`Item ${index + 1} brand`} placeholder="Brand (optional)" value={item.brand ?? ""} onChange={(event) => setBulkItems((current) => current.map((entry, i) => i === index ? { ...entry, brand: event.target.value } : entry))} />
                    <Input aria-label={`Item ${index + 1} model`} placeholder="Model (optional)" value={item.model ?? ""} onChange={(event) => setBulkItems((current) => current.map((entry, i) => i === index ? { ...entry, model: event.target.value } : entry))} />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input aria-label={`Item ${index + 1} suggested value in rupees`} inputMode="numeric" placeholder="Suggested value (₹)" value={item.suggestedValue} onChange={(event) => setBulkItems((current) => current.map((entry, i) => i === index ? { ...entry, suggestedValue: event.target.value.replace(/[^\d.]/g, "") } : entry))} />
                    <Select value={item.condition} onValueChange={(next) => setBulkItems((current) => current.map((entry, i) => i === index ? { ...entry, condition: CONDITIONS.find((value) => value === next) ?? "good" } : entry))}>
                      <SelectTrigger aria-label={`Item ${index + 1} condition`}><SelectValue /></SelectTrigger>
                      <SelectContent>{CONDITIONS.map((entry) => <SelectItem key={entry} value={entry}>{CONDITION_LABEL[entry]}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <Select value={item.categoryId} onValueChange={(next) => setBulkItems((current) => current.map((entry, i) => i === index ? { ...entry, categoryId: next } : entry))}>
                    <SelectTrigger aria-label={`Item ${index + 1} category`}><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value={NONE}>Choose category</SelectItem>{parents.map((entry) => <SelectItem key={entry.id} value={entry.id}>{entry.name}</SelectItem>)}</SelectContent>
                  </Select>
                  {item.missingDetails.length > 0 && <p className="text-xs text-amber-600">Please verify: {item.missingDetails.join(" · ")}</p>}
                </div>
                <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${item.title}`} onClick={() => setBulkItems((current) => current.filter((_, i) => i !== index))}><X className="size-4" /></Button>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Each item gets its own listing and cropped cover photo. Set the shared condition, value, location and trading methods below. Review every crop and category before publishing.</p>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Details</h2>
        {bulkItems.length === 0 && (
          <>
        <Field label="Title">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} required={bulkItems.length === 0} minLength={3} maxLength={120} placeholder="Sony A7 III with 35mm lens" />
        </Field>
        <Field label="Description">
          <Textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={5} maxLength={5000} placeholder="Condition, age, what is included, any faults." />
        </Field>
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {bulkItems.length === 0 && (
            <>
          <Field label="Category">
            <Select value={categoryId} onValueChange={(next) => { setCategoryId(next); setSubcategoryId(NONE); }}>
              <SelectTrigger aria-label="Category"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Choose a category</SelectItem>
                {parents.map((entry) => <SelectItem key={entry.id} value={entry.id}>{entry.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Subcategory">
            <Select value={subcategoryId} onValueChange={setSubcategoryId} disabled={children.length === 0}>
              <SelectTrigger aria-label="Subcategory"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>{children.length ? "Any" : "None available"}</SelectItem>
                {children.map((entry) => <SelectItem key={entry.id} value={entry.id}>{entry.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Brand"><Input value={brand} onChange={(event) => setBrand(event.target.value)} maxLength={80} /></Field>
          <Field label="Model"><Input value={model} onChange={(event) => setModel(event.target.value)} maxLength={80} /></Field>
            </>
          )}

          {bulkItems.length === 0 && (
          <Field label="Condition">
            <Select value={condition} onValueChange={(next) => setCondition(CONDITIONS.find((entry) => entry === next) ?? "good")}>
              <SelectTrigger aria-label="Condition"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CONDITIONS.map((entry) => <SelectItem key={entry} value={entry}>{CONDITION_LABEL[entry]}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          )}
          {bulkItems.length === 0 && (
          <Field label="Quantity" hint="Use more than 1 for a bulk lot traded together.">
            <Input inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value.replace(/\D/g, ""))} required />
          </Field>
          )}
          <Field label="City"><Input value={city} onChange={(event) => setCity(event.target.value)} maxLength={80} /></Field>
          <Field label="State"><Input value={state} onChange={(event) => setState(event.target.value)} maxLength={80} /></Field>
        </div>
      </section>

      {kind === "standard" ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Value and trading methods</h2>
          {bulkItems.length === 0 && (
          <Field label="Your suggested value (₹)" hint="Your own opinion of what it is worth. It is shown as the owner's suggested value, not as a verified price.">
            <Input inputMode="numeric" value={value} onChange={(event) => setValue(event.target.value.replace(/[^\d.]/g, ""))} required placeholder="0" />
          </Field>
          )}
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Trading methods you accept</legend>
            {METHODS.map((method) => (
              <label key={method.key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-4 py-3 hover:border-primary/40">
                <Checkbox aria-label={method.label} checked={methods[method.key]} onCheckedChange={(checked) => setMethods((current) => ({ ...current, [method.key]: checked === true }))} className="mt-1" />
                <span>
                  <span className="block font-medium">{method.label}</span>
                  <span className="block text-sm text-muted-foreground">{method.blurb}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <Field label="What would you like in exchange? (optional)">
            <Input value={preferred} onChange={(event) => setPreferred(event.target.value)} maxLength={200} placeholder="A recent laptop or a drone" />
          </Field>
          <Field label="Cash adjustment preference">
            <Select value={cashAdjustment} onValueChange={setCashAdjustment}>
              <SelectTrigger aria-label="Cash adjustment preference"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="either">Open to adding or receiving cash</SelectItem>
                <SelectItem value="will_add">I can add cash on top</SelectItem>
                <SelectItem value="wants_cash">I expect cash on top</SelectItem>
                <SelectItem value="none">No cash adjustment</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {!editing ? (
            <Field label="Listing duration" hint={`Listings expire and can be renewed. The longest duration is ${maxDays} days.`}>
              <Select value={days} onValueChange={setDays}>
                <SelectTrigger aria-label="Listing duration"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {dayChoices.map((choice) => <SelectItem key={choice} value={String(choice)}>{choice} days</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          ) : null}
        </section>
      ) : (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Auction terms</h2>
          <Field label="Starting value (₹)" hint="Bids must total at least this much.">
            <Input inputMode="numeric" value={startValue} onChange={(event) => setStartValue(event.target.value.replace(/[^\d.]/g, ""))} required placeholder="0" />
          </Field>
          {!editing ? (
            <Field label="Auction length" hint="An auction cannot be extended once it starts. You can end it early.">
              <Select value={auctionDays} onValueChange={setAuctionDays}>
                <SelectTrigger aria-label="Auction length"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {durations(settings).map((choice) => <SelectItem key={choice} value={String(choice)}>{choice} {choice === 1 ? "day" : "days"}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          ) : null}
        </section>
      )}

      <div className="rounded-2xl border border-border bg-foreground/[0.03] p-5">
        <p className="font-semibold">Fees before you confirm</p>
        <p className="mt-1 text-muted-foreground">
          Listing fee{category ? ` for ${category.name}` : ""}: <span className="font-semibold text-foreground">{inr(category?.listing_fee ?? 0)}</span>.{" "}
          {charging ? "" : "Fees are not being charged at the moment, so nothing is due."}
        </p>
      </div>

      <Button type="submit" size="xl" disabled={busy}>
        {busy ? "Saving…" : bulkItems.length > 0 ? `Publish ${bulkItems.length} separate listings` : editing ? "Save changes" : kind === "auction" ? "Start auction" : "Publish listing"}
      </Button>
    </form>
  );
}
