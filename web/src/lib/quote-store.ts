import type { QuoteOverride } from "./types";
import { isQuoteOverrideActive } from "./quote";

/**
 * In-memory single Home quote override (MOCK). TODO(DB): persist to quote_override table.
 */
let override: QuoteOverride | null = null;

export function getQuoteOverride(): QuoteOverride | null {
  return override;
}

export function getActiveQuoteOverride(now: Date | number = Date.now()): QuoteOverride | null {
  return isQuoteOverrideActive(override, now) ? override : null;
}

export function setQuoteOverride(input: {
  text: string;
  attribution: string;
  startsAt?: string;
  endsAt?: string;
}): QuoteOverride {
  override = {
    text: input.text,
    attribution: input.attribution,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    updatedAt: new Date().toISOString(),
  };
  return override;
}

/** Clears the override; returns true when one existed. */
export function clearQuoteOverride(): boolean {
  const had = override !== null;
  override = null;
  return had;
}
