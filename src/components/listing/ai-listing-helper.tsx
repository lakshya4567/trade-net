import { useState, type ChangeEvent } from "react";
import { Sparkles, ImagePlus, LoaderCircle, Layers3, X, Check } from "lucide-react";
import { toast } from "sonner";
import { suggestListingDetails } from "@/lib/listing-ai.functions";
import { Button } from "@/components/ui/button";

type Category = { name: string };
type Suggestion = {
  title: string;
  description: string;
  category: string | null;
  brand: string | null;
  model: string | null;
  missingDetails: string[];
};
type Props = {
  categories: Category[];
  onApply: (file: File, suggestion: Suggestion) => void;
};

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const readImage = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read photo."));
  reader.onerror = () => reject(new Error("Could not read photo."));
  reader.readAsDataURL(file);
});

export function AiListingHelper({ categories, onApply }: Props) {
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [queue, setQueue] = useState<{ file: File; suggestion: Suggestion; selected: boolean }[]>([]);

  const analyse = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    const invalid = files.find((file) => !TYPES.includes(file.type) || file.size > 5 * 1024 * 1024);
    if (invalid) { toast.error("Use JPEG, PNG or WebP photos up to 5 MB each."); return; }
    if (files.length > 8) { toast.error("Choose up to 8 photos at a time."); return; }
    setBusy(true);
    try {
      const results: { file: File; suggestion: Suggestion; selected: boolean }[] = [];
      for (const file of files) {
        const dataUrl = await readImage(file);
        const suggestion = await suggestListingDetails({
          data: {
            imageBase64: dataUrl.slice(dataUrl.indexOf(",") + 1),
            mimeType: file.type as "image/jpeg" | "image/png" | "image/webp",
            categories: categories.map((category) => category.name),
          },
        });
        results.push({ file, suggestion, selected: true });
        if (mode === "single") break;
      }
      if (mode === "single") {
        onApply(results[0].file, results[0].suggestion);
        toast.success("AI suggestions added. Review all details before publishing.");
      } else {
        setQueue((current) => [...current, ...results]);
        toast.success(`Analysed ${results.length} photo(s). Review the suggestions below.`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not analyse the photos.");
    } finally {
      setBusy(false);
    }
  };

  const selectedCount = queue.filter((item) => item.selected).length;
  return (
    <div className="rounded-2xl border border-primary/30 bg-primary/[0.06] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><Sparkles className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">TradeNet AI Scan</p>
          <p className="mt-1 text-sm text-muted-foreground">Identify items and get listing suggestions from product photos.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant={mode === "single" ? "default" : "outline"} onClick={() => { setMode("single"); setQueue([]); }}>Single scan</Button>
            <Button type="button" size="sm" variant={mode === "bulk" ? "default" : "outline"} onClick={() => { setMode("bulk"); setQueue([]); }}><Layers3 className="mr-1 size-4" /> Bulk scan</Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {mode === "single" ? "Scan one product photo to fill this listing." : "Upload up to 8 separate product photos. Each photo becomes an independently reviewable listing suggestion. For a group photo, crop it into individual product photos first for more reliable results."}
          </p>
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-primary/40 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-primary/10">
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
            {busy ? "Analysing…" : mode === "single" ? "Choose photo and scan" : "Choose multiple photos"}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple={mode === "bulk"} className="sr-only" disabled={busy} onChange={analyse} />
          </label>
          {queue.length > 0 && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Review queue · {selectedCount} selected</p>
                <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setQueue([])}>Clear queue</button>
              </div>
              {queue.map((item, index) => (
                <div key={item.file.name + index} className="flex items-start gap-3 rounded-xl border border-border bg-background/70 p-3">
                  <input aria-label={`Select ${item.suggestion.title}`} type="checkbox" checked={item.selected} onChange={(event) => setQueue((current) => current.map((entry, i) => i === index ? { ...entry, selected: event.target.checked } : entry))} className="mt-1 size-4 accent-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{item.suggestion.title}</p>
                    <p className="text-xs text-muted-foreground">{item.suggestion.category ?? "Category needs review"} · {item.file.name}</p>
                    {item.suggestion.missingDetails.length > 0 && <p className="mt-1 text-xs text-amber-600">Needs review: {item.suggestion.missingDetails.join(" · ")}</p>}
                  </div>
                  <button type="button" aria-label="Remove suggestion" onClick={() => setQueue((current) => current.filter((_, i) => i !== index))}><X className="size-4" /></button>
                </div>
              ))}
              <Button type="button" className="w-full" disabled={selectedCount === 0} onClick={() => {
                const chosen = queue.filter((item) => item.selected);
                if (chosen.length !== 1) { toast.info("Apply one suggestion at a time in this listing form. Bulk queue publishing is the next step."); return; }
                onApply(chosen[0].file, chosen[0].suggestion);
                setQueue((current) => current.filter((item) => item !== chosen[0]));
              }}><Check className="mr-2 size-4" /> Apply selected suggestion</Button>
              <p className="text-xs text-muted-foreground">Each suggestion must be checked. This first scan stage applies one item to the current form at a time; it does not publish listings automatically.</p>
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">AI suggestions are not verified. Confirm the product, condition, quantity and value yourself.</p>
        </div>
      </div>
    </div>
  );
}
