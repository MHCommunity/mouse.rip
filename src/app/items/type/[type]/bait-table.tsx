'use client';

import React, { useId, useState, useSyncExternalStore } from 'react';

import { SearchField } from '@/components/field-guide/search-field';
import { ScrollTable } from '@/components/scroll-table';
import { Link } from '@/components/site-link';
import { NativeSelect } from '@/components/ui/native-select';
import { itemImageUrl } from '@/lib/image-urls';
import {
  baitViewFromQuery,
  baitViewToQuery,
  filterBait,
  matchingLocations,
  nextSort,
  sortBait,
  type BaitRow,
  type BaitShow,
  type BaitSortKey,
  type BaitView,
} from '@/lib/item-table';
import { replaceQuery } from '@/lib/replace-query';
import { formatCount, formatNumber } from '@/utils';

import { None, Price } from './cells';
import { SortHeader } from './sort-header';

const noSubscribe = () => () => {};
const readSearch = () => window.location.search;
const noSearch = () => '';

export function BaitTable({ rows }: { rows: BaitRow[] }) {
  // Prerendered with the plain table; a shared link's view applies once the page is running (see GearTable).
  const search = useSyncExternalStore(noSubscribe, readSearch, noSearch);
  const [edited, setEdited] = useState<BaitView | null>(null);
  const view = edited ?? baitViewFromQuery(search);
  const id = useId();

  const shown = sortBait(filterBait(rows, view.query, view.show), view.sort);
  const filtered = view.query.trim() !== '' || view.show !== 'all';

  const update = (next: Partial<BaitView>) => {
    const merged = { ...view, ...next };
    setEdited(merged);
    replaceQuery(baitViewToQuery(merged, window.location.search));
  };
  const onSort = (key: BaitSortKey) => update({ sort: nextSort(view.sort, key) });

  return (
    <div className="mt-6">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-end">
        <SearchField
          type="search"
          aria-label="Search bait or location"
          placeholder="Search bait or location"
          value={view.query}
          onChange={(event) => update({ query: event.target.value })}
        />
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Show
          <NativeSelect value={view.show} onChange={(event) => update({ show: event.target.value as BaitShow })}>
            <option value="all">All bait</option>
            <option value="shop">Sold in a shop</option>
            <option value="recipe">Crafted</option>
            <option value="potion">Made with a potion</option>
            {view.show === 'craft' && <option value="craft">Crafted or made with a potion</option>}
            <option value="tradable">Tradable</option>
          </NativeSelect>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-600 dark:text-zinc-400">
        <p role="status" id={`${id}-count`}>
          {filtered
            ? `${formatNumber(shown.length)} of ${formatNumber(rows.length)} bait`
            : `${formatNumber(rows.length)} bait`}
        </p>
        {filtered && (
          <button
            type="button"
            onClick={() => update({ query: '', show: 'all' })}
            className="min-h-9 px-1 font-medium text-(--plum) underline underline-offset-2"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="@container mt-2">
        <ScrollTable
          label="Bait, prices, and where it's used"
          rows={shown.length}
          className="bg-white shadow-xs ring-1 ring-zinc-200 scroll-shadows @min-[19rem]:scroll-ps-[9.5rem] @min-[26rem]:scroll-ps-[12.5rem] dark:bg-zinc-900 dark:ring-zinc-800"
        >
          <table className="w-full text-sm" aria-describedby={`${id}-count`}>
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              <tr>
                <SortHeader
                  column="name"
                  label="Bait"
                  align="left"
                  sort={view.sort}
                  onSort={onSort}
                  className="left-0 z-10 bg-zinc-50 @min-[19rem]:sticky dark:bg-zinc-900"
                />
                <SortHeader column="locations" label="Used in" align="left" sort={view.sort} onSort={onSort} />
                <SortHeader column="price" label="Shop price" sort={view.sort} onSort={onSort} />
                <SortHeader column="recipe" label="Recipe" align="left" sort={view.sort} onSort={onSort} />
                <SortHeader column="tradable" label="Tradable" align="left" sort={view.sort} onSort={onSort} />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {shown.map((row) => (
                <tr key={row.slug}>
                  <th
                    scope="row"
                    className="left-0 bg-white px-3 py-2 text-left align-top font-medium @min-[19rem]:sticky dark:bg-zinc-900"
                  >
                    <Link
                      href={`/items/${row.slug}`}
                      className="flex w-32 items-center gap-2 row-link @min-[26rem]:w-44"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={itemImageUrl(row.slug)} alt="" loading="lazy" className="size-6 shrink-0 rounded" />
                      <span className="wrap-anywhere">{row.name}</span>
                    </Link>
                  </th>
                  <td className="px-3 py-2 align-top">
                    <Locations row={row} query={view.query} />
                  </td>
                  <td className="min-w-32 px-3 py-2 text-right align-top tabular-nums">
                    <Price text={row.priceText} shop={row.shop} />
                  </td>
                  <td className="px-3 py-2 align-top">
                    <Recipes row={row} />
                  </td>
                  <td className="px-3 py-2 align-top whitespace-nowrap">{row.tradable ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
              No bait matches these filters.
            </p>
          )}
        </ScrollTable>
      </div>
    </div>
  );
}

function Recipes({ row }: { row: BaitRow }) {
  if (!row.recipes.length)
    return row.potion ? (
      <Link className="link-quiet" href={`/items/${row.slug}#obtain`}>
        Potion
      </Link>
    ) : (
      <None />
    );
  return (
    <span className="block min-w-28">
      <Link className="inline-block min-h-6 source-link" href={'/reference/crafting?item=' + row.recipes[0].type}>
        Craft
      </Link>
      {(row.recipes.length > 1 || row.potion) && (
        <Link className="cell-sub py-1" href={'/items/' + row.slug + '#obtain'}>
          All sources
        </Link>
      )}
    </span>
  );
}

function Locations({ row, query }: { row: BaitRow; query: string }) {
  if (!row.locations.length) return <None label="No hunting records" />;
  const links = (list: BaitRow['locations']) =>
    list.map((location, index) => (
      <React.Fragment key={location.href}>
        {index > 0 && ', '}
        <Link className="link-quiet" href={location.href} title={`Catch rates with ${row.name} in ${location.name}`}>
          {location.name}
        </Link>
      </React.Fragment>
    ));
  if (row.locations.length === 1) return links(row.locations);
  const matches = matchingLocations(row, query);
  const rest = row.locations.filter((location) => !matches.includes(location));
  return (
    <div className="max-w-96 min-w-32">
      {links(matches)}
      {rest.length > 0 && (
        <details>
          <summary className="cursor-pointer font-medium text-(--plum)">
            {formatCount(rest.length, matches.length ? 'more location' : 'location')}
          </summary>
          <span className="mt-1 block">{links(rest)}</span>
        </details>
      )}
    </div>
  );
}
