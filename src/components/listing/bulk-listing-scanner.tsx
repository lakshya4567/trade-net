import { useState, type ChangeEvent } from "react";
import { Check, ImagePlus, LoaderCircle, ScanSearch, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { scanBulkListingPhoto } from "@/lib/bulk-listing-ai.functions";

type Category = { name: string };
type DetectedItem = {
  title: string;
  description: string;
  category: string | null;
  brand?: string | null;
  model?: string | null;
  box: { x: number; y: number; width: number; height: number };
  missingDetails: string[];
};
export type BulkScanItem = {
  file: File;
  preview: string;
  title: string;
  description: string;
  category: string | null;
  brand: string | null;
  model: string | null;
  missingDetails: string[];
};
type Props = { categories: Category[]; onConfirm: (items: BulkScanItem[]) => void };

const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const isPhotoType = (type: string): type is (typeof TYPES)[number] => TYPES.some((allowed) => allowed === type);
const prepareScanImage = async (file: File): Promise<{ imageBase64: string; mimeType: "image/jpeg" }> => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) { bitmap.close(); throw new Error("Could not prepare this photo. Please try another image."); }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not compress this photo.")), "image/jpeg", 0.82));
  if (blob.size > 3 * 1024 * 1024) throw new Error("This photo is still too large after compression. Try a smaller image.");
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read compressed photo.")));
    reader.addEventListener("error", () => reject(new Error("Could not read compressed photo.")));
    reader.readAsDataURL(blob);
  });
  return { imageBase64: dataUrl.slice(dataUrl.indexOf(",") + 1), mimeType: "image/jpeg" };
};
const cropItem = async (source: File, item: DetectedItem, index: number): Promise<File> => {
  const bitmap = await createImageBitmap(source);
  const padX = item.box.width * 0.07;
  const padY = item.box.height * 0.07;
  const left = Math.max(0, (item.box.x - padX) * bitmap.width);
  const top = Math.max(0, (item.box.y - padY) * bitmap.height);
  const right = Math.min(bitmap.width, (item.box.x + item.box.width + padX) * bitmap.width);
  const bottom = Math.min(bitmap.height, (item.box.y + item.box.height + padY) * bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(right - left));
  canvas.height = Math.max(1, Math.round(bottom - top));
  const context = canvas.getContext("2d");
  if (!context) { bitmap.close(); throw new Error("Could not prepare a product crop."); }
  context.drawImage(bitmap, left, top, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not create a product crop.")), "image/jpeg", 0.92));
  return new File([blob], `tradenet-item-${index + 1}.jpg`, { type: "image/jpeg" });
};

export function BulkListingScanner({ categories, onConfirm }: Props) {
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<BulkScanItem[]>([]);
  const [selected, setSelected] = useState<boolean[]>([]);
  const [sourcePreview, setSourcePreview] = useState<string | null>(null);

  const analyse = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!isPhotoType(file.type) || file.size > 5 * 1024 * 1024) {
      toast.error("Choose one JPEG, PNG or WebP group photo up to 5 MB.");
      return;
    }
    setBusy(true);
    setItems([]);
    setSelected([]);
    try {
      const scanImage = await prepareScanImage(file);
      const result = await scanBulkListingPhoto({
        data: {
          ...scanImage,
          categories: categories.map((category) => category.name),
        },
      });
      if (!result.items.length) {
        toast.info("No clearly separable listing items were detected. Try a photo with more space between products.");
        return;
      }
      const prepared = await Promise.all(result.items.map(async (item: DetectedItem, index: number) => ({
        file: await cropItem(file, item, index),
        preview: "",
        title: item.title,
        description: item.description,
        category: item.category ?? null,
        brand: item.brand ?? null,
        model: item.model ?? null,
        missingDetails: item.missingDetails,
      })));
      const withPreviews = prepared.map((item) => ({ ...item, preview: URL.createObjectURL(item.file) }));
      setItems(withPreviews);
      setSelected(prepared.map(() => true));
      setSourcePreview(URL.createObjectURL(file));
      toast.success(`Detected ${prepared.length} separate item(s). Review each crop before confirming.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not scan this photo.");
    } finally {
      setBusy(false);
    }
  };

  const count = selected.filter(Boolean).length;
  return (
    <section className="rounded-2xl border border-primary/30 bg-primary/[0.06] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><ScanSearch className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">AI Group Photo Scanner</p>
          <p className="mt-1 text-sm text-muted-foreground">Upload one photo containing several items. AI detects each product and creates a separate crop for its listing.</p>
          <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-primary/40 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-primary/10">
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
            {busy ? "Scanning one photo…" : "Upload one group photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={analyse} />
          </label>
          <p className="mt-2 text-xs text-muted-foreground">One photo · Up to 12 detected items · Each crop is reviewed before it enters your bulk queue.</p>
        </div>
      </div>
      {sourcePreview && items.length > 0 && (
        <div className="mt-4 rounded-xl border border-border bg-background/60 p-3">
          <p className="text-sm font-semibold">Detected items · {count} selected</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {items.map((item, index) => (
              <label key={item.file.name} className="flex cursor-pointer gap-3 rounded-xl border border-border bg-background p-3">
                <img src={item.preview} alt="" className="size-20 shrink-0 rounded-lg bg-muted object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <input type="checkbox" checked={selected[index] ?? false} onChange={(event) => setSelected((current) => current.map((value, i) => i === index ? event.target.checked : value))} className="accent-primary" />
                    <span className="truncate text-sm font-semibold">{item.title}</span>
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">{item.category ?? "Category needs review"}</span>
                  {item.missingDetails.length > 0 && <span className="mt-1 block text-xs text-amber-600">Review: {item.missingDetails.join(" · ")}</span>}
                </span>
                <button type="button" aria-label={`Remove ${item.title}`} className="self-start text-muted-foreground hover:text-foreground" onClick={(event) => { event.preventDefault(); setItems((current) => current.filter((_, i) => i !== index)); setSelected((current) => current.filter((_, i) => i !== index)); }}><X className="size-4" /></button>
              </label>
            ))}
          </div>
          <Button type="button" className="mt-4 w-full" disabled={count === 0} onClick={() => { onConfirm(items.filter((_, index) => selected[index])); setItems([]); setSelected([]); setSourcePreview(null); }}>
            <Check className="mr-2 size-4" /> Confirm {count} item{count === 1 ? "" : "s"} for bulk listing
          </Button>
        </div>
      )}
    </section>
  );
}
