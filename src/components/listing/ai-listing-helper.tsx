import { useState, type ChangeEvent } from "react";
import { Sparkles, ImagePlus, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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

type Props = {
  categories: Category[];
  onApply: (file: File, suggestion: Suggestion) => void;
};

export function AiListingHelper({ categories, onApply }: Props) {
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");

  const analyse = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPEG, PNG or WebP photo.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("The photo must be 5 MB or smaller.");
      return;
    }

    setBusy(true);
    setFileName(file.name);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read photo."));
        reader.onerror = () => reject(new Error("Could not read photo."));
        reader.readAsDataURL(file);
      });
      const imageBase64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      const suggestion = await suggestListingDetails({
        data: { imageBase64, mimeType: file.type as "image/jpeg" | "image/png" | "image/webp", categories: categories.map((category) => category.name) },
      });
      onApply(file, suggestion);
      toast.success("AI suggestions added. Review every field before publishing.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not analyse this photo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-primary/30 bg-primary/[0.06] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><Sparkles className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Create this listing with AI</p>
          <p className="mt-1 text-sm text-muted-foreground">Add one clear product photo. AI can suggest a title, description, category and visible brand/model details.</p>
          <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-primary/40 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-primary/10">
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
            {busy ? "Analysing photo…" : "Choose photo and analyse"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={analyse} />
          </label>
          {fileName ? <p className="mt-2 text-xs text-muted-foreground">Selected: {fileName}</p> : null}
          <p className="mt-3 text-xs text-muted-foreground">AI suggestions are not verified. Check details and add the item's actual condition and value yourself.</p>
        </div>
      </div>
    </div>
  );
}
