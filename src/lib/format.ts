import type { Enums, Tables } from "@/integrations/supabase/types";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** All money on TradeNet is shown in Indian Rupees. */
export function inr(value: number | null | undefined): string {
  return rupees.format(value ?? 0);
}

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});
const dateTimeFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function shortDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

export function dateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}

/** "3d 4h left", "12m left" or "Ended". `now` is a millisecond timestamp. */
export function timeLeft(iso: string, now: number): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return "Ended";
  const minutes = Math.floor(ms / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes % 60}m left`;
  return `${Math.max(1, minutes)}m left`;
}

export const CONDITION_LABEL: Record<Enums<"item_condition">, string> = {
  new: "New",
  like_new: "Like new",
  good: "Good",
  fair: "Fair",
  for_parts: "For parts",
};
export const CONDITIONS: Enums<"item_condition">[] = ["new", "like_new", "good", "fair", "for_parts"];

export const STATUS_LABEL: Record<Enums<"listing_status">, string> = {
  draft: "Draft",
  active: "Live",
  paused: "Paused",
  reserved: "In a trade",
  traded: "Traded",
  expired: "Expired",
  removed: "Removed",
};

export const OFFER_STATUS_LABEL: Record<Enums<"offer_status">, string> = {
  pending: "Waiting for a reply",
  countered: "Countered",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export const TRADE_STATUS_LABEL: Record<Enums<"transaction_status">, string> = {
  awaiting_confirmation: "Awaiting confirmation",
  completed: "Completed",
  cancelled: "Cancelled",
  disputed: "In dispute",
};

export const CASH_ADJUSTMENT_LABEL: Record<string, string> = {
  either: "Open to adding or receiving cash",
  will_add: "Owner can add cash on top",
  wants_cash: "Owner expects cash on top",
  none: "No cash adjustment",
};

export type MethodKey = "exchange" | "exchange_cash" | "cash" | "credits";

export const METHODS: { key: MethodKey; label: string; short: string; blurb: string }[] = [
  { key: "exchange", label: "Item for item", short: "Exchange", blurb: "Swap one asset directly for another." },
  { key: "exchange_cash", label: "Item plus cash", short: "Exchange + cash", blurb: "Swap, with cash to balance the difference." },
  { key: "cash", label: "Cash", short: "Cash", blurb: "A conventional sale." },
  { key: "credits", label: "Trade Credits", short: "Credits", blurb: "Pay with platform credits under TradeNet's rules." },
];

type MethodFlags = Pick<
  Tables<"listings">,
  "accepts_exchange" | "accepts_exchange_cash" | "accepts_cash" | "accepts_credits" | "kind"
>;

export function acceptedMethods(listing: MethodFlags): MethodKey[] {
  if (listing.kind === "auction") return [];
  const out: MethodKey[] = [];
  if (listing.accepts_exchange) out.push("exchange");
  if (listing.accepts_exchange_cash) out.push("exchange_cash");
  if (listing.accepts_cash) out.push("cash");
  if (listing.accepts_credits) out.push("credits");
  return out;
}

export function isLive(listing: Pick<Tables<"listings">, "status" | "expires_at">, now: number): boolean {
  return listing.status === "active" && new Date(listing.expires_at).getTime() > now;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0).toUpperCase()).join("") || "T";
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}
