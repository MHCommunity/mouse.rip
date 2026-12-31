'use client';

import React from 'react';

import { GameImage } from '@/components/game-image';
import { ScrollTable } from '@/components/scroll-table';
import { Link } from '@/components/site-link';
import { loadMarketSnapshot } from '@/lib/economy-market';
import { itemImageUrl } from '@/lib/image-urls';
import { useClientIndex } from '@/lib/use-client-index';
import type { LocationLootRow } from '@/types';
import { formatGold, formatNumber, formatSb } from '@/utils';

const SUPER_BRIE_ID = 114;

function quantity(row: LocationLootRow): string {
  if (!row.min && !row.max) return '';
  return row.min === row.max ? `×${formatNumber(row.min)}` : `×${formatNumber(row.min)}–${formatNumber(row.max)}`;
}

/** Items a hunt: two significant figures, so a rare drop doesn't read as 0. */
function perHuntAmount(value: number): string {
  return value.toLocaleString('en-US', { maximumSignificantDigits: 2 });
}

function LootRow({
  row,
  perHunt,
  price,
  showValue,
}: {
  row: LocationLootRow;
  perHunt?: number;
  price?: number;
  showValue: boolean;
}) {
  return (
    <tr>
      <td className="px-3 py-2 sm:px-4">
        <Link href={`/items/${row.slug}`} className="inline-flex items-center gap-2 font-medium row-link">
          <GameImage src={itemImageUrl(row.slug)} width={24} height={24} className="size-6 shrink-0 rounded" />
          {row.name}
        </Link>
        <span className="mt-0.5 cell-sub">
          from{' '}
          <Link href={`/mice/${row.mouse_slug}`} className="link-quiet">
            {row.mouse_name}
          </Link>
        </span>
      </td>
      <td className="px-3 py-2 text-right align-top tabular-nums sm:px-4">
        <span className="font-medium text-zinc-900 dark:text-white">{row.rate}%</span>
        {quantity(row) && <span className="ml-1 whitespace-nowrap text-quiet">{quantity(row)}</span>}
        <span className="cell-sub whitespace-nowrap">
          {formatNumber(row.catches)} {row.catches === 1 ? 'catch' : 'catches'}
        </span>
      </td>
      {showValue && (
        <td className="px-3 py-2 text-right align-top tabular-nums sm:px-4">
          {perHunt && price ? (
            <>
              <span className="font-medium text-zinc-900 dark:text-white">{formatGold(perHunt * price)}</span>
              <span className="cell-sub whitespace-nowrap">{perHuntAmount(perHunt)} a hunt</span>
            </>
          ) : (
            <>
              <span aria-hidden="true" className="text-quiet">
                —
              </span>
              <span className="sr-only">{perHunt ? 'Not traded on the Marketplace' : 'No estimate'}</span>
            </>
          )}
        </td>
      )}
    </tr>
  );
}

/**
 * The loot table, with each item's Marketplace value a hunt once Markethunt's prices arrive. Without them (still
 * loading, or Markethunt can't be reached) it shows the drop rates alone.
 */
export function LootTable({
  rows,
  perHunt,
  reference,
}: {
  rows: LocationLootRow[];
  /** Items a hunt by item id, at the reference setup. */
  perHunt?: Record<number, number>;
  /** The setup the per-hunt figures assume, in words. */
  reference?: string;
}) {
  const { data: market } = useClientIndex(loadMarketSnapshot, Boolean(perHunt));
  const prices = market?.prices;
  const showValue = Boolean(perHunt && prices);
  const total = showValue
    ? rows.reduce((sum, row) => sum + (perHunt![row.id] ?? 0) * (prices!.get(row.id) ?? 0), 0)
    : 0;
  const sb = prices?.get(SUPER_BRIE_ID);
  return (
    <>
      <ScrollTable
        label="Loot found here"
        rows={rows.length}
        className="bg-white shadow-xs ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
      >
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                Item and best mouse
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium sm:px-4">
                Drop rate
              </th>
              {showValue && (
                <th scope="col" className="px-3 py-2 text-right font-medium sm:px-4">
                  Gold a hunt
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {rows.map((row) => (
              <LootRow
                key={row.id}
                row={row}
                perHunt={perHunt?.[row.id]}
                price={prices?.get(row.id)}
                showValue={showValue}
              />
            ))}
          </tbody>
        </table>
      </ScrollTable>
      {showValue && reference && (
        <p className="mt-2 max-w-prose text-sm text-zinc-600 dark:text-zinc-400">
          About {formatGold(total)} gold
          {sb ? ` (${formatSb(total / sb)} SUPER|brie+)` : ''} of loot a hunt with {reference}, at Markethunt prices, if
          you catch every mouse you attract. For your own trap, use{' '}
          <Link href="/profit-per-hunt" className="source-link">
            Profit per hunt
          </Link>
          .
        </p>
      )}
    </>
  );
}
