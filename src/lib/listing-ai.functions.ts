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
              { text: `You are helping create a useful, accurate marketplace product listing. Identify the actual product, not just what the photo looks like.

Return only JSON with keys: title, description, category, brand, model, missingDetails.
Use a category only from this exact list: ${data.categories.join(", ")}.

IDENTIFICATION:
- First inspect the product for logos, labels, model numbers, distinctive design, ports, controls, and other identifying clues.
- Try to identify the manufacturer/brand and the exact or closest likely model using your product knowledge.
- If you recognise the product, use its known product name/model in the title and fill brand/model.
- If the exact model is uncertain, give the most specific reliable identification and clearly say what needs confirmation in missingDetails. Never invent a model number or claim certainty.
- If the brand cannot be reliably identified, return null for brand. If the model cannot be reliably identified, return null for model.

PRODUCT DETAILS:
- Write the description about the product itself: what it is, what it is designed to do, its main functions, notable features, and relevant specifications associated with the identified model when you know them reliably.
- Do not write an image caption or describe the photo, background, lighting, colours, camera angle, or object placement.
- Prefer useful buyer-facing product information over generic visual observations.
- Do not invent technical specifications. If a specification varies by version or cannot be confirmed, omit it or ask the seller to confirm it in missingDetails.
- Separate model-known product information from the specific item's unverified condition. Never claim this particular item is working, tested, genuine, complete, or defect-free unless the seller confirms it.
- Do not guess the item's age, condition, defects, included accessories, authenticity, or market value.
- Use a category only from the supplied list. If it cannot be determined, return null and ask for clarification.
- Keep the title concise and description informative. Do not include a price.` },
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
