import type { QuoteOverride } from "../lib/types";

/**
 * Returns true when the custom Home quote override should replace the daily quote.
 * Optional startsAt/endsAt are ISO timestamps; a missing bound is open-ended.
 */
export function isQuoteOverrideActive(
  override: Pick<QuoteOverride, "startsAt" | "endsAt"> | null | undefined,
  now: Date | number = Date.now(),
): boolean {
  if (!override) return false;
  const t = typeof now === "number" ? now : now.getTime();
  if (override.startsAt) {
    const start = new Date(override.startsAt).getTime();
    if (Number.isNaN(start) || start > t) return false;
  }
  if (override.endsAt) {
    const end = new Date(override.endsAt).getTime();
    if (Number.isNaN(end) || end <= t) return false;
  }
  return true;
}
