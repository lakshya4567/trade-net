import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchCategories, fetchListingDetail, fetchListings, fetchPublicProfile, fetchSettings } from "./market.server";

const filtersSchema = z.object({
  q: z.string().max(100).optional(),
  category: z.string().max(80).optional(),
  condition: z.string().max(20).optional(),
  method: z.string().max(20).optional(),
  kind: z.string().max(20).optional(),
  city: z.string().max(80).optional(),
  min: z.number().min(0).optional(),
  max: z.number().min(0).optional(),
  sort: z.string().max(20).optional(),
  page: z.number().int().min(1).max(1000).optional(),
});
const idSchema = z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) });

export const getCategories = createServerFn({ method: "GET" }).handler(async () => fetchCategories());

export const getSettings = createServerFn({ method: "GET" }).handler(async () => fetchSettings());

export const searchListings = createServerFn({ method: "GET" })
  .inputValidator((data) => filtersSchema.parse(data))
  .handler(async ({ data }) => fetchListings(data));

export const getListingDetail = createServerFn({ method: "GET" })
  .inputValidator((data) => idSchema.parse(data))
  .handler(async ({ data }) => fetchListingDetail(data.id));

export const getPublicProfile = createServerFn({ method: "GET" })
  .inputValidator((data) => idSchema.parse(data))
  .handler(async ({ data }) => fetchPublicProfile(data.id));
