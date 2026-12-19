import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { CONDITIONS } from "./format";
import { LISTING_SELECT, PAGE_SIZE, avatarUrl, resolveImages, type ListingFilters } from "./listing-data";

/** Signed-out reads only: everything it returns is already public under the access rules. */
function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("The backend is not configured");
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

/** Photo links must point at the address the browser can reach, not the server-side one. */
function browserUrl(url: string): string {
  // Lovable-hosted demo assets may be stored as root-relative paths in the database.
  // Keep those requests on the Lovable asset host when TradeNet is deployed elsewhere.
  if (url.startsWith("/__l5e/assets-v1/")) return `https://trade-tango-marketplace.lovable.app${url}`;
  const server = process.env["SUPABASE_URL"]?.replace(/\/+$/, "");
  const browser = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").replace(/\/+$/, "");
  if (server && browser && server !== browser && url.startsWith(server)) return browser + url.slice(server.length);
  return url;
}

export async function fetchCategories() {
  const { data, error } = await publicClient()
    .from("categories")
    .select("id, parent_id, name, slug, sort_order, listing_fee")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchSettings() {
  const { data, error } = await publicClient().from("platform_settings").select("key, value, description").order("key");
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchListings(filters: ListingFilters) {
  const client = publicClient();
  let query = client
    .from("listings")
    .select(LISTING_SELECT, { count: "exact" })
    .eq("status", "active")
    .gt("expires_at", new Date().toISOString());

  const text = filters.q?.replace(/[,()%*\\"]/g, " ").trim();
  if (text) query = query.or(`title.ilike.%${text}%,brand.ilike.%${text}%,description.ilike.%${text}%`);
  if (filters.category) {
    const { data: category } = await client.from("categories").select("id").eq("slug", filters.category).maybeSingle();
    if (!category) return { items: [], total: 0, pageSize: PAGE_SIZE };
    query = query.or(`category_id.eq.${category.id},subcategory_id.eq.${category.id}`);
  }
  const condition = CONDITIONS.find((value) => value === filters.condition);
  if (condition) query = query.eq("condition", condition);
  if (filters.method === "exchange") query = query.eq("accepts_exchange", true).eq("kind", "standard");
  if (filters.method === "exchange_cash") query = query.eq("accepts_exchange_cash", true).eq("kind", "standard");
  if (filters.method === "cash") query = query.eq("accepts_cash", true).eq("kind", "standard");
  if (filters.method === "credits") query = query.eq("accepts_credits", true).eq("kind", "standard");
  if (filters.kind === "auction") query = query.eq("kind", "auction");
  if (filters.kind === "standard") query = query.eq("kind", "standard");
  const city = filters.city?.replace(/[,()%*\\"]/g, " ").trim();
  if (city) query = query.or(`city.ilike.%${city}%,state.ilike.%${city}%`);
  if (filters.min !== undefined) query = query.gte("suggested_value", filters.min);
  if (filters.max !== undefined) query = query.lte("suggested_value", filters.max);

  if (filters.sort === "value_asc") query = query.order("suggested_value", { ascending: true });
  else if (filters.sort === "value_desc") query = query.order("suggested_value", { ascending: false });
  else if (filters.sort === "ending") query = query.order("expires_at", { ascending: true });
  else query = query.order("created_at", { ascending: false });

  const page = Math.max(1, filters.page ?? 1);
  const { data, error, count } = await query.order("id").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  const items = await resolveImages(client, data, browserUrl);
  return { items, total: count ?? items.length, pageSize: PAGE_SIZE };
}

export async function fetchListingDetail(id: string) {
  const client = publicClient();
  const { data: row, error } = await client.from("listings").select(LISTING_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) return null;
  const [listing] = await resolveImages(client, [row], browserUrl);
  if (!listing) return null;

  const categoryIds = [listing.category_id, listing.subcategory_id].flatMap((value) => (value ? [value] : []));
  const [categories, owner, bids] = await Promise.all([
    categoryIds.length
      ? client.from("categories").select("id, name, slug").in("id", categoryIds)
      : Promise.resolve({ data: [] }),
    listing.owner_id
      ? client
          .from("profiles")
          .select("id, display_name, account_type, city, state, is_verified, rating_avg, rating_count, completed_trades, created_at")
          .eq("id", listing.owner_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    listing.kind === "auction"
      ? client
          .from("bids")
          .select("id, bidder_id, cash_amount, items_value, total_value, status, message, created_at")
          .eq("listing_id", id)
          .order("created_at", { ascending: false })
          .limit(200)
      : Promise.resolve({ data: [] }),
  ]);

  const bidRows = bids.data ?? [];
  const bidderIds = [...new Set(bidRows.map((bid) => bid.bidder_id))];
  const bidIds = bidRows.map((bid) => bid.id);
  const [bidders, bidItems] = await Promise.all([
    bidderIds.length ? client.from("profiles").select("id, display_name").in("id", bidderIds) : Promise.resolve({ data: [] }),
    bidIds.length ? client.from("bid_items").select("bid_id, listing_id").in("bid_id", bidIds) : Promise.resolve({ data: [] }),
  ]);
  const itemIds = [...new Set((bidItems.data ?? []).map((item) => item.listing_id))];
  const itemTitles = itemIds.length ? await client.from("listings").select("id, title").in("id", itemIds) : { data: [] };
  const titleById = new Map((itemTitles.data ?? []).map((item) => [item.id, item.title]));
  const nameById = new Map((bidders.data ?? []).map((bidder) => [bidder.id, bidder.display_name]));

  const categoryById = new Map((categories.data ?? []).map((category) => [category.id, category]));
  return {
    listing,
    owner: owner.data,
    category: listing.category_id ? (categoryById.get(listing.category_id) ?? null) : null,
    subcategory: listing.subcategory_id ? (categoryById.get(listing.subcategory_id) ?? null) : null,
    bids: bidRows.map((bid) => ({
      ...bid,
      bidder_name: nameById.get(bid.bidder_id) ?? "TradeNet member",
      items: (bidItems.data ?? [])
        .filter((item) => item.bid_id === bid.id)
        .map((item) => ({ id: item.listing_id, title: titleById.get(item.listing_id) ?? "Listed item" })),
    })),
  };
}

export async function fetchPublicProfile(id: string) {
  const client = publicClient();
  const { data: profile, error } = await client.from("profiles").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!profile) return null;
  const [business, reviews, listings, avatar] = await Promise.all([
    client.from("businesses").select("name, business_type, website, description, is_verified").eq("owner_id", id).maybeSingle(),
    client
      .from("reviews")
      .select("id, rating, comment, created_at, reviewer_id")
      .eq("reviewee_id", id)
      .order("created_at", { ascending: false })
      .limit(30),
    client
      .from("listings")
      .select(LISTING_SELECT)
      .eq("owner_id", id)
      .eq("status", "active")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(24),
    avatarUrl(client, profile.avatar_path, browserUrl),
  ]);
  const reviewerIds = [...new Set((reviews.data ?? []).map((review) => review.reviewer_id))];
  const reviewers = reviewerIds.length
    ? await client.from("profiles").select("id, display_name").in("id", reviewerIds)
    : { data: [] };
  const nameById = new Map((reviewers.data ?? []).map((reviewer) => [reviewer.id, reviewer.display_name]));
  return {
    profile,
    avatar,
    business: business.data,
    reviews: (reviews.data ?? []).map((review) => ({
      ...review,
      reviewer_name: nameById.get(review.reviewer_id) ?? "TradeNet member",
    })),
    listings: await resolveImages(client, listings.data ?? [], browserUrl),
  };
}
