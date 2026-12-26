'use client';

import React, { useState } from 'react';

import { Link } from '@/components/site-link';

import type { ConvertibleRow } from '@/types';
import { formatChance, formatQuantity } from '@/lib/reward-values';
import { formatGold } from '@/utils';
import { GameImage } from '@/components/game-image';
import { itemImageUrl } from '@/lib/image-urls';
import { SectionHeading } from '@/components/section-heading';
import { ScrollTable } from '@/components/scroll-table';

import { formatPriceDate, isCurrentPrice, isPrice, readPriceDate } from '@/lib/market-history';
import { LoadFailed } from '@/components/load-failed';
import { useClientIndex } from '@/lib/use-client-index';

/** An item's latest Markethunt price and the day it's from. */
interface LatestPrice {
  price: number;
  date?: string;
}

/**
 * Rewards that aren't tradable on Markethunt but still have a known gold value.
 * Gold (431) is worth exactly 1 gold a unit; Points (644) has no gold value, so
 * it stays unpriced rather than being counted as zero.
 */
const INTRINSIC_PRICES: Record<number, number> = { 431: 1 };

// The list covers every item, so share one request across convertible pages for
// the whole session instead of refetching it on each navigation.
let pricesPromise: Promise<Map<number, LatestPrice>> | null = null;

function loadMarketPrices(): Promise<Map<number, LatestPrice>> {
  if (!pricesPromise) {
    pricesPromise = fetch('https://api.markethunt.win/items', { signal: AbortSignal.timeout(15_000) })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((rows) => {
        if (!Array.isArray(rows)) throw new Error('Unexpected Markethunt response');
        const prices = new Map<number, LatestPrice>();
        const now = Date.now();
        for (const row of rows) {
          const id = row?.item_info?.item_id;
          const latest = row?.latest_market_data;
          if (!Number.isSafeInteger(id) || !isPrice(latest?.price)) continue;
          const date = readPriceDate(latest.date, now);
          if (latest.date != null && !date) continue;
          prices.set(id, { price: latest.price, date });
        }
        if (!prices.size) throw new Error('Missing Markethunt prices');
        return prices;
      })
      .catch((error) => {
        // Don't cache the failure — the next page should be able to retry.
        pricesPromise = null;
        throw error;
      });
  }
  return pricesPromise;
}

/** Expected gold from one row: drop chance × average quantity × latest price. */
function rowValue(row: ConvertibleRow, prices: Map<number, LatestPrice> | null): number | null {
  const price = INTRINSIC_PRICES[row.id] ?? prices?.get(row.id)?.price;
  if (price == null) return null;
  const averageQuantity = ((row.min ?? row.max ?? 0) + (row.max ?? row.min ?? 0)) / 2;
  const chance = Number(row.chance) / 100;
  if (!averageQuantity || !chance) return null;
  return price * averageQuantity * chance;
}

/**
 * The reward table. Rows are baked in at build time, so they render on the
 * server and land in the HTML; only the gold values need Markethunt, and they
 * fill in after hydration.
 */
export function ConvertibleContents({ itemId, rows }: { itemId: number; rows: ConvertibleRow[] }) {
  const { data: prices, failed, retry } = useClientIndex(loadMarketPrices);

  const valued = rows.map((row) => ({ row, value: rowValue(row, prices) }));
  const expectedValue = valued.reduce((sum, { value }) => sum + (value ?? 0), 0);
  const pricedCount = valued.filter(({ value }) => value != null).length;
  const showValues = prices !== null && pricedCount > 0;
  const own = prices?.get(itemId);
  // Read once the prices are in: they arrive in the browser, so there's no server render to match.
  const [now] = useState(() => Date.now());
  const ownIsCurrent = own?.date && isCurrentPrice(own.date, now);

  return (
    <section>
      <SectionHeading id="contents">What's inside</SectionHeading>

      {/* A crate can hold hundreds of rewards. The frame scrolls, so the page stays short and the pictures
          further down the table load only when someone scrolls to them. */}
      <div className="mt-4">
        <ScrollTable label="What's inside" rows={rows.length} className="ring-1 ring-zinc-200 dark:ring-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  Reward
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Quantity
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Chance
                </th>
                {showValues && (
                  <th scope="col" className="hidden px-4 py-2 text-right font-medium sm:table-cell">
                    Avg. value
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {valued.map(({ row, value }, index) => (
                <tr key={`${row.name}-${index}`}>
                  <td className="px-4 py-2 text-zinc-800 dark:text-zinc-200">
                    {row.slug ? (
                      <Link href={`/items/${row.slug}`} className="inline-flex items-center gap-2 row-link">
                        <GameImage src={itemImageUrl(row.slug)} className="size-6 shrink-0 rounded" />
                        {row.name}
                      </Link>
                    ) : (
                      row.name
                    )}
                  </td>
                  <td className="px-4 py-2 text-right text-zinc-600 tabular-nums dark:text-zinc-300">
                    {formatQuantity(row.min, row.max)}
                  </td>
                  <td className="px-4 py-2 text-right font-medium text-zinc-900 tabular-nums dark:text-white">
                    {formatChance(row.chance) || '—'}
                  </td>
                  {showValues && (
                    <td className="hidden px-4 py-2 text-right text-zinc-500 tabular-nums sm:table-cell dark:text-zinc-400">
                      {value != null ? `${formatGold(value)} gold` : '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollTable>
      </div>

      {failed && (
        <LoadFailed className="mt-3 text-sm text-(--muted)" retry={retry}>
          Couldn’t load reward prices from Markethunt.
        </LoadFailed>
      )}
      {showValues && expectedValue > 0 && (
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300">
          {pricedCount === valued.length ? 'Opening one is worth ' : 'The priced rewards are worth '}
          <strong className="font-semibold text-zinc-900 tabular-nums dark:text-white">
            ~{formatGold(expectedValue)} gold
          </strong>{' '}
          on average
          {own != null &&
            (ownIsCurrent ? (
              <>
                . This item currently sells for <span className="tabular-nums">{formatGold(own.price)} gold</span> on
                the Marketplace
              </>
            ) : (
              <>
                . This item’s last Marketplace sale was{' '}
                <span className="tabular-nums">{formatGold(own.price)} gold</span>
                {own.date && ` on ${formatPriceDate(own.date)}`}
              </>
            ))}
          .{' '}
          <span className="text-zinc-500 dark:text-zinc-400">
            Covers {pricedCount} of {valued.length} {valued.length === 1 ? 'reward' : 'rewards'}, at the latest price
            Markethunt has for each.
          </span>
        </p>
      )}
    </section>
  );
}
