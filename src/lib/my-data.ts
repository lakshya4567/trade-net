import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LISTING_SELECT, resolveImages } from "./listing-data";

/** A member's live standard listings: the items they can put into an offer or a bid. */
export function useTradableListings(ownerId: string | null | undefined, excludeId?: string) {
  return useQuery({
    queryKey: ["tradable-listings", ownerId],
    enabled: Boolean(ownerId),
    queryFn: async () => {
      if (!ownerId) return [];
      const { data, error } = await supabase
        .from("listings")
        .select("id, title, suggested_value, quantity")
        .eq("owner_id", ownerId)
        .eq("status", "active")
        .eq("kind", "standard")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      return data;
    },
    select: (rows) => rows.filter((row) => row.id !== excludeId),
  });
}

export function useNames(ids: string[]) {
  const unique = [...new Set(ids)].toSorted();
  return useQuery({
    queryKey: ["names", unique],
    enabled: unique.length > 0,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, display_name").in("id", unique);
      if (error) throw new Error(error.message);
      return Object.fromEntries(data.map((row) => [row.id, row.display_name]));
    },
  });
}

export function nameOf(names: Record<string, string> | undefined, id: string | null | undefined): string {
  return (id && names?.[id]) || "TradeNet member";
}

export async function fetchListingsByIds(ids: string[]) {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("listings").select(LISTING_SELECT).in("id", ids);
  if (error) throw new Error(error.message);
  return resolveImages(supabase, data);
}

export async function fetchOwnListings(ownerId: string) {
  const { data, error } = await supabase
    .from("listings")
    .select(LISTING_SELECT)
    .eq("owner_id", ownerId)
    .neq("status", "removed")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return resolveImages(supabase, data);
}

export function useCreditBalance(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["credit-balance", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return 0;
      const { data } = await supabase.from("credit_accounts").select("balance").eq("user_id", userId).maybeSingle();
      return data?.balance ?? 0;
    },
  });
}
