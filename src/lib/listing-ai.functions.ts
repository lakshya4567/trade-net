import { createServerFn } from "@tanstack/react-start";
import { env } from "node:process";
import { z } from "zod";

const listingSuggestionSchema = z.object({
  imageBase64: z.string().min(1).max(7_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  categories: z.array(z.string().max(80)).max(100),
});

const suggestionOutputSchema = z.object({
  title: z.string().max(120),
  description: z.string().max(1200),
  category: z.string().max(80).nullable(),
  brand: z.string().max(80).nullable(),
  model: z.string().max(80).nullable(),
  missingDetails: z.array(z.string().max(120)).max(6),
});

export const suggestListingDetails = createServerFn({ method: "POST" })
  .inputValidator((data) => listingSuggestionSchema.parse(data))
  .handler(async ({ data }) => {
    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("AI listing help is not configured yet. Add GEMINI_API_KEY to the server environment.");

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: `Help create a truthful marketplace listing from this product photo.
Return only JSON with keys: title, description, category, brand, model, missingDetails.
Use a category only from this exact list: ${data.categories.join(", ")}.
Do not guess brand, model, condition, age, defects, accessories, authenticity, or market value.
If a detail cannot be confidently read from the image, return null for brand/model/category as appropriate and add a short question to missingDetails.
The description must only describe visible, reasonably certain details and must not claim the item is tested or working.
Keep title concise and description useful. Do not include a price.` },
              { inline_data: { mime_type: data.mimeType, data: data.imageBase64 } },
            ],
          }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
        }),
      },
    );

    if (!response.ok) {
      const detail = await response.text();
      console.error("Gemini listing suggestion failed:", response.status, detail.slice(0, 500));
      throw new Error("AI could not analyse this photo right now. Please try again.");
    }

    const payload = await response.json() as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("");
    if (!text) throw new Error("AI returned an empty suggestion. Please try another photo.");

    const parsed = suggestionOutputSchema.safeParse(JSON.parse(text));
    if (!parsed.success) throw new Error("AI returned an incomplete suggestion. Please try again.");
    return parsed.data;
  });
