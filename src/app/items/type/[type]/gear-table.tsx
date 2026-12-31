'use client';

import React, { useId, useMemo, useState, useSyncExternalStore } from 'react';

import { PowerFilter } from '@/components/field-guide/power-filter';
import { SearchField } from '@/components/field-guide/search-field';
import { PowerTypeName } from '@/components/power-type';
import { ScrollTable } from '@/components/scroll-table';
import { Link } from '@/components/site-link';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { itemImageUrl } from '@/lib/image-urls';
import {
  NO_GEAR_FILTERS,
  filterGear,
  gearViewFromQuery,
  gearViewToQuery,
  isFiltered,
  nextSort,
  parseCount,
  sortGear,
  type Edition,
  type GearFilters,
  type GearKind,
  type GearRow,
  type GearSortKey,
  type GearView,
  type Sort,
} from '@/lib/item-table';
import { replaceQuery } from '@/lib/replace-query';
import { formatNumber } from '@/utils';

import { CheeseEffect, None, Price } from './cells';
import { SortHeader } from './sort-header';

export interface RankTitle {
  id: string;
  name: string;
  order: number;
}

/** What the filter fields hold: the number fields as typed, so a half-typed "1,0" isn't thrown away. */
interface Draft {
  query: string;
  powerType: string;
  minPower: string;
  maxPower: string;
  minLuck: string;
  rank: string;
  edition: Edition;
  sort: Sort<GearSortKey>;
}

const typed = (value: number | null) => (value === null ? '' : String(value));

function draftFrom({ filters, sort }: GearView): Draft {
  return {
    ...filters,
    minPower: typed(filters.minPower),
    maxPower: typed(filters.maxPower),
    minLuck: typed(filters.minLuck),
    sort,
  };
}

function viewFrom(draft: Draft): GearView {
  const filters: GearFilters = {
    query: draft.query,
    powerType: draft.powerType,
    minPower: parseCount(draft.minPower),
    maxPower: parseCount(draft.maxPower),
    minLuck: parseCount(draft.minLuck),
    rank: draft.rank,
    edition: draft.edition,
  };
  return { filters, sort: draft.sort };
}

const NOUNS: Record<GearKind, [string, string]> = {
  weapon: ['weapon', 'weapons'],
  base: ['base', 'bases'],
  trinket: ['charm', 'charms'],
};

const noSubscribe = () => () => {};
const readSearch = () => window.location.search;
const noSearch = () => '';

const cellClasses = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';

export function GearTable({ kind, rows, titles }: { kind: GearKind; rows: GearRow[]; titles: RankTitle[] }) {
  // The page is prerendered with the plain table, and a shared link's view applies once it's running. Read this way,
  // not with useSearchParams, so the browser keeps the prerendered rows rather than building them again.
  const search = useSyncExternalStore(noSubscribe, readSearch, noSearch);
  const titleIds = useMemo(() => titles.map((title) => title.id), [titles]);
  const [edited, setEdited] = useState<Draft | null>(null);
  const draft = edited ?? draftFrom(gearViewFromQuery(search, kind, titleIds));
  const view = viewFrom(draft);
  const id = useId();

  const rankOrder = useMemo(() => Object.fromEntries(titles.map((title) => [title.id, title.order])), [titles]);
  const rankName = useMemo(() => new Map(titles.map((title) => [title.order, title.name])), [titles]);
  const shown = sortGear(filterGear(rows, view.filters, rankOrder), view.sort);

  const update = (next: Partial<Draft>) => {
    const merged = { ...draft, ...next };
    setEdited(merged);
    replaceQuery(gearViewToQuery(viewFrom(merged), kind, window.location.search));
  };
  const onSort = (key: GearSortKey) => update({ sort: nextSort(draft.sort, key) });

  const [one, many] = NOUNS[kind];
  const weapons = kind === 'weapon';
  const ranked = kind !== 'trinket';
  const filtered = isFiltered(view.filters);
  const invalid = (text: string) => text.trim() !== '' && parseCount(text) === null;

  return (
    <div className="mt-6">
      <div className="space-y-3">
        <SearchField
          type="search"
          aria-label={`Search ${many} by name`}
          placeholder={`Search ${many} by name`}
          value={draft.query}
          onChange={(event) => update({ query: event.target.value })}
        />
        {weapons && (
          <PowerFilter
            label="Power type"
            allLabel="All power types"
            value={draft.powerType || null}
            onChange={(powerType) => update({ powerType: powerType ?? '' })}
          />
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
          <NumberField
            label="Power from"
            value={draft.minPower}
            invalid={invalid(draft.minPower)}
            onChange={(minPower) => update({ minPower })}
          />
          <NumberField
            label="Power up to"
            value={draft.maxPower}
            invalid={invalid(draft.maxPower)}
            onChange={(maxPower) => update({ maxPower })}
          />
          <NumberField
            label="Luck from"
            value={draft.minLuck}
            invalid={invalid(draft.minLuck)}
            onChange={(minLuck) => update({ minLuck })}
          />
          {ranked && (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Usable at rank
              <NativeSelect value={draft.rank} onChange={(event) => update({ rank: event.target.value })}>
                <option value="">Any rank</option>
                {titles.map((title) => (
                  <option key={title.id} value={title.id}>
                    {title.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Edition
            <NativeSelect
              value={draft.edition}
              onChange={(event) => update({ edition: event.target.value as Edition })}
            >
              <option value="all">Any edition</option>
              <option value="limited">Limited edition</option>
              <option value="regular">Not limited edition</option>
            </NativeSelect>
          </label>
        </div>
        {(invalid(draft.minPower) || invalid(draft.maxPower) || invalid(draft.minLuck)) && (
          <p role="alert" className="text-xs text-destructive">
            Whole numbers only.
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-600 dark:text-zinc-400">
        <p role="status" id={`${id}-count`}>
          {filtered
            ? `${formatNumber(shown.length)} of ${formatNumber(rows.length)} ${many}`
            : `${formatNumber(rows.length)} ${rows.length === 1 ? one : many}`}
        </p>
        {filtered && (
          <button
            type="button"
            onClick={() => update({ ...draftFrom({ filters: NO_GEAR_FILTERS, sort: draft.sort }) })}
            className="min-h-9 px-1 font-medium text-(--plum) underline underline-offset-2"
          >
            Clear the filters
          </button>
        )}
      </div>

      <div className="mt-2">
        <ScrollTable
          label={`${many.charAt(0).toUpperCase() + many.slice(1)} and their stats`}
          rows={shown.length}
          className="bg-white shadow-xs ring-1 ring-zinc-200 scroll-shadows dark:bg-zinc-900 dark:ring-zinc-800"
        >
          <table className="w-full text-sm" aria-describedby={`${id}-count`}>
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              <tr>
                <SortHeader
                  column="name"
                  label="Name"
                  align="left"
                  sort={view.sort}
                  onSort={onSort}
                  className="sticky left-0 z-10 bg-zinc-50 dark:bg-zinc-900"
                />
                {weapons && (
                  <SortHeader column="powerType" label="Power type" align="left" sort={view.sort} onSort={onSort} />
                )}
                <SortHeader column="power" label="Power" sort={view.sort} onSort={onSort} />
                <SortHeader column="bonus" label="Power bonus" sort={view.sort} onSort={onSort} />
                <SortHeader column="luck" label="Luck" sort={view.sort} onSort={onSort} />
                <SortHeader column="attraction" label="Attraction bonus" sort={view.sort} onSort={onSort} />
                <SortHeader column="freshness" label="Cheese effect" align="left" sort={view.sort} onSort={onSort} />
                {ranked && <SortHeader column="rank" label="Rank" align="left" sort={view.sort} onSort={onSort} />}
                <SortHeader column="source" label="Where to get it" align="left" sort={view.sort} onSort={onSort} />
                <SortHeader column="price" label="Shop price" sort={view.sort} onSort={onSort} />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {shown.map((row) => (
                <tr key={row.slug}>
                  <th scope="row" className="sticky left-0 bg-white px-3 py-2 text-left font-medium dark:bg-zinc-900">
                    <Link href={`/items/${row.slug}`} className="flex min-w-36 items-center gap-2 row-link">
                      {/* A plain image: a component in every row is a lot for the browser to start up. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={itemImageUrl(row.slug)} alt="" loading="lazy" className="size-6 shrink-0 rounded" />
                      <span>{row.name}</span>
                    </Link>
                  </th>
                  {weapons && (
                    <td className="px-3 py-2 whitespace-nowrap">
                      {row.powerType ? <PowerTypeName type={row.powerType} /> : <None />}
                    </td>
                  )}
                  <td className={cellClasses}>{row.power ? formatNumber(row.power) : <None />}</td>
                  <td className={cellClasses}>{row.bonus ? `${row.bonus}%` : <None />}</td>
                  <td className={cellClasses}>{row.luck ? formatNumber(row.luck) : <None />}</td>
                  <td className={cellClasses}>{row.attraction ? `${row.attraction}%` : <None />}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <CheeseEffect freshness={row.freshness} />
                  </td>
                  {ranked && (
                    <td className="px-3 py-2 whitespace-nowrap">
                      {row.rank ? (rankName.get(row.rank) ?? <None />) : <None />}
                    </td>
                  )}
                  <td className="px-3 py-2">
                    <Sources row={row} />
                  </td>
                  <td className="min-w-40 px-3 py-2 text-right tabular-nums">
                    <Price text={row.priceText} shop={row.shop} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
              No {many} match these filters.
            </p>
          )}
        </ScrollTable>
      </div>
    </div>
  );
}

function NumberField({
  label,
  value,
  invalid,
  onChange,
}: {
  label: string;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      {/* Text, not number: the game shows "2,600", and a number field throws a pasted comma away. */}
      <Input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="Any"
        aria-invalid={invalid || undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function Sources({ row }: { row: GearRow }) {
  const parts: React.ReactNode[] = [];
  for (const source of row.sources) {
    if (source === 'shop') parts.push('Shop');
    if (source === 'recipe')
      parts.push(
        row.recipe ? (
          <Link className="source-link" href={`/reference/crafting?item=${row.recipe}`}>
            Recipe
          </Link>
        ) : (
          'Recipe'
        ),
      );
    if (source === 'potion') parts.push('Potion');
    if (source === 'store') parts.push('MouseHunt Store');
    if (source === 'other')
      parts.push(
        <Link className="link-quiet" href={`/items/${row.slug}#obtain`}>
          Other sources
        </Link>,
      );
  }
  return (
    <span className="block min-w-28">
      {parts.map((part, index) => (
        <React.Fragment key={index}>
          {index > 0 && ', '}
          {part}
        </React.Fragment>
      ))}
      {row.limited && <span className="cell-sub">Limited edition</span>}
    </span>
  );
}
