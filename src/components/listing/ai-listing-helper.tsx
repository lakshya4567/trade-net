import { useState, type ChangeEvent } from "react";
import { ImagePlus, LoaderCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { suggestListingDetails } from "@/lib/listing-ai.functions";

type Category = { name: string };
type Suggestion = {
  title: string;
  description: string;
  category: string | null;
  brand: string | null;
  model: string | null;
  missingDetails: string[];
};
type Props = { categories: Category[]; onApply: (file: File, suggestion: Suggestion) => void };

const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const isPhotoType = (type: string): type is (typeof TYPES)[number] => TYPES.some((allowed) => allowed === type);
const readImage = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.addEventListener("load", () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read photo.")));
  reader.addEventListener("error", () => reject(new Error("Could not read photo.")));
  reader.readAsDataURL(file);
});

export function AiListingHelper({ categories, onApply }: Props) {
  const [busy, setBusy] = useState(false);

  const analyse = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!isPhotoType(file.type) || file.size > 5 * 1024 * 1024) {
      toast.error("Use one JPEG, PNG or WebP photo up to 5 MB.");
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await readImage(file);
      const suggestion = await suggestListingDetails({
        data: {
          imageBase64: dataUrl.slice(dataUrl.indexOf(",") + 1),
          mimeType: file.type,
          categories: categories.map((category) => category.name),
        },
      });
      onApply(file, suggestion);
      toast.success("AI suggestions added. Review all details before publishing.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not analyse the photo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-foreground/[0.025] p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><Sparkles className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">AI single-item helper</p>
          <p className="mt-1 text-sm text-muted-foreground">For one product, scan its photo to suggest a title, category, brand and description.</p>
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold transition-colors hover:border-primary hover:bg-primary/5">
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
            {busy ? "Analysing…" : "Scan one product"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={analyse} />
          </label>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">AI cannot verify condition, authenticity, accessories or value. Confirm those details yourself.</p>
    </div>
  );
}
