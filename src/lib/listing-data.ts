import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/integrations/supabase/types";

export type ListingRow = Tables<"listings">;
export type ImageRef = { path: string | null; url: string | null; sort_order: number };
export type ListingWithImages = ListingRow & { images: string[] };

export const LISTING_SELECT = "*, listing_images(path, url, sort_order)";
export const PAGE_SIZE = 12;
const SIGNED_URL_SECONDS = 60 * 60 * 24;
const normalizeImageUrl = (url: string) =>
  url.replace("https://trade-tango-marketplace.lovable.app", "https://tradenet-app.lovable.app")
    .replace("http://trade-tango-marketplace.lovable.app", "https://tradenet-app.lovable.app");

/** Turns stored photo references into URLs a browser can load, keeping the photo order. */
export async function resolveImages<T extends { listing_images: ImageRef[]; is_demo: boolean }>(
  client: SupabaseClient<Database>,
  rows: T[],
  rewrite: (url: string) => string = (url) => url,
): Promise<(T & { images: string[] })[]> {
  const paths = rows.flatMap((row) => row.listing_images.flatMap((image) => (image.path ? [image.path] : [])));
  const signed = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await client.storage.from("listing-images").createSignedUrls(paths, SIGNED_URL_SECONDS);
    for (const entry of data ?? []) {
      if (entry.path && entry.signedUrl) signed.set(entry.path, rewrite(normalizeImageUrl(entry.signedUrl)));
    }
  }
  return rows.map((row) => {
    const images = row.listing_images
      .toSorted((a, b) => a.sort_order - b.sort_order)
      .flatMap((image) => {
        // Demo listings use the TradeNet Lovable asset host. Real listings use
        // files stored in this project's Supabase Storage bucket only.
        if (row.is_demo && image.url) return [rewrite(normalizeImageUrl(image.url))];
        const url = image.path ? signed.get(image.path) : undefined;
        return url ? [url] : [];
      });
    return { ...row, images };
  });
}

export async function avatarUrl(
  client: SupabaseClient<Database>,
  path: string | null,
  rewrite: (url: string) => string = (url) => url,
): Promise<string | null> {
  if (!path) return null;
  const { data } = await client.storage.from("avatars").createSignedUrl(path, SIGNED_URL_SECONDS);
  return data?.signedUrl ? rewrite(data.signedUrl) : null;
}

export type ListingFilters = {
  q?: string | undefined;
  category?: string | undefined;
  condition?: string | undefined;
  method?: string | undefined;
  kind?: string | undefined;
  city?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  sort?: string | undefined;
  page?: number | undefined;
};
