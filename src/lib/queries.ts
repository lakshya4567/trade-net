import { queryOptions } from "@tanstack/react-query";
import type { ListingFilters } from "./listing-data";
import { getCategories, getListingDetail, getPublicProfile, getSettings, searchListings } from "./market.functions";

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: () => getCategories(),
  staleTime: 10 * 60 * 1000,
});

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: () => getSettings(),
  staleTime: 60 * 1000,
});

export const listingsQuery = (filters: ListingFilters) =>
  queryOptions({
    queryKey: ["listings", filters],
    queryFn: () => searchListings({ data: filters }),
    staleTime: 30 * 1000,
  });

export const listingQuery = (id: string) =>
  queryOptions({
    queryKey: ["listing", id],
    queryFn: () => getListingDetail({ data: { id } }),
    staleTime: 15 * 1000,
  });

export const profileQuery = (id: string) =>
  queryOptions({
    queryKey: ["profile", id],
    queryFn: () => getPublicProfile({ data: { id } }),
    staleTime: 30 * 1000,
  });

export type Category = Awaited<ReturnType<typeof getCategories>>[number];
export type Setting = Awaited<ReturnType<typeof getSettings>>[number];
export type ListingDetail = NonNullable<Awaited<ReturnType<typeof getListingDetail>>>;

/** Reads a number setting, falling back when it is missing or not a number. */
export function settingNumber(settings: Setting[], key: string, fallback: number): number {
  const value = settings.find((setting) => setting.key === key)?.value;
  return typeof value === "number" ? value : fallback;
}

export function settingFlag(settings: Setting[], key: string): boolean {
  return settings.find((setting) => setting.key === key)?.value === true;
}
