import { createServerFn } from "@tanstack/react-start";
import { env } from "node:process";
import { z } from "zod";

const scanInput = z.object({
  imageBase64: z.string().min(1).max(7_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  categories: z.array(z.string().max(80)).max(100),
});

const itemSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(1200).default(""),
  category: z.string().nullable().optional(),
  brand: z.string().nullable().optional(),
  model: z.string().nullable().optional(),
  box: z.object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().gt(0).max(1),
    height: z.number().gt(0).max(1),
  }),
  missingDetails: z.array(z.string().max(120)).max(6).default([]),
});

const outputSchema = z.object({ items: z.array(itemSchema).max(12) });
const geminiResponseSchema = z.object({
  candidates: z.array(z.object({
    content: z.object({ parts: z.array(z.object({ text: z.string().optional() })).optional() }).optional(),
  })).optional(),
});

export const scanBulkListingPhoto = createServerFn({ method: "POST" })
  .inputValidator((data) => scanInput.parse(data))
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
              { text: `Inspect this ONE group photo and find distinct, individually listable products or assets visible in it. Return JSON only: {"items":[...]}. Detect up to 12 clear items; do not split one product into its components or count the same item twice. Ignore background furniture and incidental objects unless they are clearly intended as products.

Each item must contain title, description, category, brand, model, box, and missingDetails. Use only these categories: ${data.categories.join(", ")}. Use null for uncertain category/brand/model. Do not guess condition, authenticity, accessories, functionality, age or value. State any uncertainty in missingDetails. Description should explain the product, not the photo.

The box is a tight normalized bounding rectangle around the item in the ORIGINAL image: x and y are the top-left coordinates, width and height are dimensions, all from 0 to 1. Keep the full item inside the rectangle, avoid including neighbouring products, and leave a small margin. Do not return an item if it cannot be isolated with a reasonably accurate box. If no suitable products are visible, return {"items":[]}.` },
              { inline_data: { mime_type: data.mimeType, data: data.imageBase64 } },
            ],
          }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
        }),
      },
    );

    if (!response.ok) {
      const detail = await response.text();
      console.error("Gemini bulk scan failed:", response.status, detail.slice(0, 500));
      if (response.status === 400) throw new Error("The scan request was rejected. Try a clearer JPEG, PNG or WebP photo.");
      if (response.status === 401 || response.status === 403) throw new Error("The Gemini API key is not authorised. Check GEMINI_API_KEY in Vercel.");
      if (response.status === 404) throw new Error("The configured Gemini model was not found. Check the model name in the server settings.");
      if (response.status === 429) throw new Error("Gemini's request quota is currently exhausted. Please try again later.");
      if (response.status >= 500) throw new Error("Google's AI service is temporarily unavailable. Please try again shortly.");
      throw new Error("The AI scan request failed. Check the server logs for its error details.");
    }

    const rawPayload: unknown = await response.json();
    const payload = geminiResponseSchema.safeParse(rawPayload);
    if (!payload.success) throw new Error("AI returned an unexpected response. Please try again.");
    const responseText = payload.data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
    if (!responseText) throw new Error("AI returned no detected items. Try a clearer group photo.");

    let raw: unknown;
    try {
      raw = JSON.parse(responseText.replace(/^\x60{3}(?:json)?\s*/i, "").replace(/\s*\x60{3}$/, ""));
    } catch {
      throw new Error("AI returned an unreadable scan. Please try again.");
    }

    const parsed = outputSchema.safeParse(raw);
    if (!parsed.success) {
      console.error("Gemini bulk scan returned invalid item data:", parsed.error.flatten());
      throw new Error("AI returned incomplete item boundaries. Try a clearer photo with more space between items.");
    }

    return {
      items: parsed.data.items.map((item) => ({
        ...item,
        category: data.categories.find((category) => category.toLowerCase() === item.category?.toLowerCase()) ?? null,
        brand: item.brand?.trim().slice(0, 80) || null,
        model: item.model?.trim().slice(0, 80) || null,
        missingDetails: item.missingDetails.map((detail) => detail.trim()).filter(Boolean),
      })),
    };
  });
