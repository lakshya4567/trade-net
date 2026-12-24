import { createServerFn } from "@tanstack/react-start";
import { env } from "node:process";
import { z } from "zod";
import { fetchCategories, fetchListings } from "./market.server";

const inputSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  history: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().max(1200),
  })).max(12).default([]),
});

const intentSchema = z.object({
  q: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  condition: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  min: z.number().nonnegative().nullable().optional(),
  max: z.number().nonnegative().nullable().optional(),
  method: z.enum(["exchange", "exchange_cash", "cash", "credits"]).nullable().optional(),
  kind: z.enum(["standard", "auction"]).nullable().optional(),
  sort: z.enum(["newest", "value_asc", "value_desc", "ending"]).nullable().optional(),
});

async function askGemini(apiKey: string, prompt: string): Promise<string> {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2 },
      }),
    },
  );
  if (!response.ok) {
    const detail = await response.text();
    console.error("TradeNet marketplace assistant Gemini error:", response.status, detail.slice(0, 400));
    throw new Error("The AI assistant is temporarily unavailable. Please try again.");
  }
  const payload = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim() ?? "";
}

export const askMarketplaceAssistant = createServerFn({ method: "POST" })
  .inputValidator((data) => inputSchema.parse(data))
  .handler(async ({ data }) => {
    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Marketplace AI is not configured. Add GEMINI_API_KEY to the server environment.");

    const categories = await fetchCategories();
    const categoryNames = categories.map((item) => ({ name: item.name, slug: item.slug }));
    const history = data.history.map((item) => `${item.role}: ${item.content}`).join("\n");
    const intentText = await askGemini(apiKey, `You are the search-intent parser for TradeNet, an Indian marketplace. Convert the user's latest message into filters for the existing listings database. Understand natural language, including budgets in INR, item types, location, condition, auction preference, and accepted trading methods. Use only category slugs from the supplied category list. Do not invent a category. If a filter is not requested, use null. Keep q concise and useful for title/brand/description matching; use null if no keyword is clear. Return ONLY valid JSON with keys q, category, condition, city, min, max, method, kind, sort. condition must be one of: new, like_new, good, fair, needs_repair. method must be exchange, exchange_cash, cash, credits, or null. kind must be standard, auction, or null. sort must be newest, value_asc, value_desc, ending, or null. If the user asks about a previous result or asks a general question, use the recent conversation to infer a relevant search if possible; otherwise return all filters null.\nCategories: ${JSON.stringify(categoryNames)}\nRecent conversation:\n${history}\nLatest user message: ${data.message}`);
    const jsonText = intentText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    let raw: unknown;
    try { raw = JSON.parse(jsonText); } catch { throw new Error("I couldn't understand that search. Please try describing the item you need."); }
    const parsed = intentSchema.safeParse(raw);
    if (!parsed.success) throw new Error("I couldn't prepare that search. Please try rephrasing it.");

    const intent = parsed.data;
    const category = intent.category
      ? categories.find((item) => item.slug === intent.category || item.name.toLowerCase() === intent.category?.toLowerCase())
      : undefined;
    const result = await fetchListings({
      q: intent.q ?? undefined,
      category: category?.slug,
      condition: intent.condition ?? undefined,
      city: intent.city ?? undefined,
      min: intent.min ?? undefined,
      max: intent.max ?? undefined,
      method: intent.method ?? undefined,
      kind: intent.kind ?? undefined,
      sort: intent.sort ?? "newest",
      page: 1,
    });

    const listingContext = result.items.slice(0, 8).map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      brand: item.brand,
      condition: item.condition,
      suggested_value: item.suggested_value,
      auction_start_value: item.auction_start_value,
      kind: item.kind,
      city: item.city,
      state: item.state,
      accepts_cash: item.accepts_cash,
      accepts_exchange: item.accepts_exchange,
      accepts_exchange_cash: item.accepts_exchange_cash,
      accepts_credits: item.accepts_credits,
      is_demo: item.is_demo,
    }));
    const reply = await askGemini(apiKey, `You are TradeNet's friendly shopping assistant. Answer the user's latest message using ONLY the real listing data supplied below. Be concise, helpful, and natural. If there are no results, say so honestly and suggest relaxing one filter. Do not invent stock, sellers, prices, specifications, condition details, delivery promises, or policies. Distinguish seller-suggested values from confirmed prices. Explain that listing condition and features are seller-provided. Mention that demonstration listings are samples and cannot be traded. Do not claim to have personally verified an item. Do not output markdown tables.\nRecent conversation:\n${history}\nUser: ${data.message}\nMatching TradeNet listings (${result.total} total; first page only):\n${JSON.stringify(listingContext)}`);
    return {
      reply: reply || (result.total ? `I found ${result.total} matching listings. Take a look at the options below.` : "I couldn't find a matching listing yet. Try changing your budget, category, or keywords."),
      listings: result.items.slice(0, 8),
      total: result.total,
    };
  });
