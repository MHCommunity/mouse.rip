/**
 * Markethunt's latest price for every tradable item, for the cost and profit tools. Prices change daily and come
 * straight from Markethunt in the browser, so the pages work out their numbers there.
 */

import { isCurrentPrice, isPrice } from './market-history';

export interface MarketSnapshot {
  /** Gold, by item id. Only items tradable now, with a price from the last two weeks. */
  prices: Map<number, number>;
  /** The newest trading day in the list. */
  date?: string;
}

/**
 * Gold (431) is worth one gold a piece. Markethunt doesn't list it, but loot tables do.
 */
const INTRINSIC_PRICES: [number, number][] = [[431, 1]];

/** Markethunt's /items list as prices. Stale prices are left out: an item no one has traded in weeks has no price. */
export function readMarketSnapshot(rows: unknown, now: number): MarketSnapshot {
  if (!Array.isArray(rows)) throw new Error('Unexpected Markethunt response');
  const prices = new Map<number, number>(INTRINSIC_PRICES);
  let date: string | undefined;
  for (const row of rows) {
    const id = row?.item_info?.item_id;
    const latest = row?.latest_market_data;
    if (!Number.isSafeInteger(id) || row?.item_info?.currently_tradeable === false) continue;
    if (!isPrice(latest?.price) || typeof latest?.date !== 'string' || !isCurrentPrice(latest.date, now)) continue;
    prices.set(id, latest.price);
    if (!date || latest.date > date) date = latest.date;
  }
  if (prices.size <= INTRINSIC_PRICES.length) throw new Error('Missing Markethunt prices');
  return { prices, date };
}

let snapshot: Promise<MarketSnapshot> | null = null;

/** One request for the whole visit; a failure isn't kept, so the next caller can try again. */
export function loadMarketSnapshot(): Promise<MarketSnapshot> {
  snapshot ??= fetch('https://api.markethunt.win/items', { signal: AbortSignal.timeout(15_000) })
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
    .then((rows) => readMarketSnapshot(rows, Date.now()))
    .catch((error: unknown) => {
      snapshot = null;
      throw error;
    });
  return snapshot;
}
