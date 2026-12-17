/**
 * The transaction fee on a trade's agreed cash value, and what each party pays.
 * `splitPercent` is the share each party pays (50 means an equal split).
 */
export function tradeFee(agreedValue: number, feePercent: number, splitPercent: number): { total: number; each: number } {
  const total = Math.round(Math.max(0, agreedValue) * Math.max(0, feePercent)) / 100;
  const each = Math.round(total * splitPercent) / 100;
  return { total, each };
}

/** The lowest penalty for a winning bidder who defaults, from the configured minimum percentage. */
export function minimumDefaultPenalty(winningBidValue: number, minPercent: number): number {
  return Math.round(Math.max(0, winningBidValue) * Math.max(0, minPercent)) / 100;
}
