'use client';

import React, { useEffect, useState } from 'react';

import { Link } from '@/components/site-link';

import type { ConvertibleRow } from '@/types';
import { formatGold, formatNumber } from '@/utils';
import { itemImageUrl } from '@/lib/image-urls';
import { SectionHeading } from '@/components/section-heading';
import { SourceLink } from '@/components/source-link';

import { formatPriceDate, isCurrentPrice } from './market-price';

interface MarkethuntListRow {
  item_info: { item_id: number };
  // null for items Markethunt tracks but has no market data for (~10% of rows).
  latest_market_data: { price: number; date?: string } | null;
}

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
      .then((res) => (res.ok ? (res.json() as Promise<MarkethuntListRow[]>) : Promise.reject()))
      .then((rows) => {
        if (!Array.isArray(rows)) throw new Error('Unexpected Markethunt response');
        return new Map(
          rows.flatMap((row) => {
            const latest = row?.latest_market_data;
            return latest && typeof latest.price === 'number' && typeof row.item_info?.item_id === 'number'
              ? [[row.item_info.item_id, { price: latest.price, date: latest.date }] as [number, LatestPrice]]
              : [];
          }),
        );
      })
      .catch((error) => {
        // Don't cache the failure — the next page should be able to retry.
        pricesPromise = null;
        throw error;
      });
  }
  return pricesPromise;
}

/**
 * The latest marketplace price for each item id, fetched once from Markethunt.
 *
 * Stays null unless the fetch actually succeeds: with no market data, the only
 * rewards we could price are the intrinsic ones, and totalling those alone would
 * state a confident "worth ~X gold" that is off by orders of magnitude.
 */
function useMarketPrices(): Map<number, LatestPrice> | null {
  const [prices, setPrices] = useState<Map<number, LatestPrice> | null>(null);

  useEffect(() => {
    let active = true;
    loadMarketPrices()
      .then((loaded) => active && setPrices(loaded))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return prices;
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

function formatQuantity(min: number, max: number): string {
  if (!min && !max) return '';
  if (min === max) return formatNumber(min);
  return `${formatNumber(min)}–${formatNumber(max)}`;
}

/**
 * The reward table. Rows are baked in at build time, so they render on the
 * server and land in the HTML; only the gold values need Markethunt, and they
 * fill in after hydration.
 */
export function ConvertibleContents({ itemId, rows }: { itemId: number; rows: ConvertibleRow[] }) {
  const prices = useMarketPrices();

  const valued = rows.map((row) => ({ row, value: rowValue(row, prices) }));
  const expectedValue = valued.reduce((sum, { value }) => sum + (value ?? 0), 0);
  const pricedCount = valued.filter(({ value }) => value != null).length;
  const showValues = prices !== null && pricedCount > 0;
  const own = prices?.get(itemId);
  // Read once the prices are in: they arrive in the browser, so there's no server render to match.
  const [now] = useState(() => Date.now());
  const ownIsCurrent = own?.date ? isCurrentPrice(own.date, now) : true;

  return (
    <section>
      <SectionHeading>What&rsquo;s inside</SectionHeading>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        From <SourceLink source="mhct" />.
      </p>

      <div className="mt-4 overflow-x-auto rounded-2xl ring-1 ring-zinc-200 dark:ring-zinc-800">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-xs text-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-2 font-medium">Reward</th>
              <th className="px-4 py-2 text-right font-medium">Quantity</th>
              <th className="px-4 py-2 text-right font-medium">Chance</th>
              {showValues && <th className="hidden px-4 py-2 text-right font-medium sm:table-cell">Avg. value</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {valued.map(({ row, value }, index) => (
              <tr key={`${row.name}-${index}`}>
                <td className="px-4 py-2 text-zinc-800 dark:text-zinc-200">
                  {row.slug ? (
                    <Link
                      href={`/items/${row.slug}`}
                      className="inline-flex items-center gap-2 transition hover:text-blue-700 dark:hover:text-blue-300"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={itemImageUrl(row.slug)}
                        alt=""
                        loading="lazy"
                        className="size-6 shrink-0 rounded"
                        onError={(event) => {
                          event.currentTarget.style.visibility = 'hidden';
                        }}
                      />
                      {row.name}
                    </Link>
                  ) : (
                    row.name
                  )}
                </td>
                <td className="px-4 py-2 text-right tabular-nums text-zinc-600 dark:text-zinc-300">
                  {formatQuantity(row.min, row.max)}
                </td>
                <td className="px-4 py-2 text-right font-medium tabular-nums text-zinc-900 dark:text-white">
                  {Number(row.chance) > 0 ? `${row.chance}%` : '—'}
                </td>
                {showValues && (
                  <td className="hidden px-4 py-2 text-right tabular-nums text-zinc-500 sm:table-cell dark:text-zinc-400">
                    {value != null ? `${formatGold(value)} gold` : '—'}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showValues && expectedValue > 0 && (
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300">
          Opening one is worth{' '}
          <strong className="font-semibold tabular-nums text-zinc-900 dark:text-white">
            ~{formatGold(expectedValue)} gold
          </strong>{' '}
          on average
          {own != null &&
            (ownIsCurrent ? (
              <>
                , and it currently sells for <span className="tabular-nums">{formatGold(own.price)} gold</span> on the
                Marketplace
              </>
            ) : (
              <>
                , and it last sold for <span className="tabular-nums">{formatGold(own.price)} gold</span> on the
                Marketplace, on {formatPriceDate(own.date!)}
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
