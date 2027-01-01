'use client';

import React, { useId, useMemo, useState, useSyncExternalStore } from 'react';

import { useNarrowScreen } from '@/lib/use-narrow-screen';
import { AdjustmentsHorizontalIcon } from '@heroicons/react/20/solid';
import { powerTypeLabel } from '@/lib/power-types';
import { ViewSwitch } from './view-switch';
import { SearchField } from '@/components/field-guide/search-field';
import { PowerTypeName } from '@/components/power-type';
import { ScrollTable } from '@/components/scroll-table';
import { Link } from '@/components/site-link';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { itemImageUrl } from '@/lib/image-urls';
import {
  NO_GEAR_FILTERS,
  defaultGearSort,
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
  costs: boolean;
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

function draftFrom({ filters, sort, costs = false }: GearView): Draft {
  return {
    ...filters,
    costs,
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
  return { filters, sort: draft.sort, costs: draft.costs };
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
  const narrow = useNarrowScreen();
  const [expanded, setExpanded] = useState<boolean>();
  const hasExtraFilters = Boolean(
    draft.minPower || draft.maxPower || draft.minLuck || draft.rank || draft.edition !== 'all',
  );
  const showFilters = expanded ?? hasExtraFilters;
  const powerTypes = useMemo(() => [...new Set(rows.map((row) => row.powerType).filter(Boolean))].sort(), [rows]);
  const table = React.useRef<HTMLTableElement>(null);
  const onSort = (key: GearSortKey) => {
    update({ sort: nextSort(draft.sort, key) });
    if (!narrow) return;
    // After reordering, keep the sorted column in view even when enlarged text unpins the name.
    requestAnimationFrame(() => {
      const frame = table.current?.parentElement;
      const sorted = table.current?.querySelector<HTMLElement>('th[aria-sort]');
      if (!frame || !sorted) return;
      const name = table.current?.tHead?.rows[0]?.cells[0];
      frame.scrollLeft = name && getComputedStyle(name).position === 'sticky' ? 0 : sorted.offsetLeft;
    });
  };

  const [one, many] = NOUNS[kind];
  const weapons = kind === 'weapon';
  const ranked = kind !== 'trinket';
  const columns: {
    key: Exclude<GearSortKey, 'name'>;
    label: string;
    left?: boolean;
    className?: string;
    cell: (row: GearRow) => React.ReactNode;
  }[] = [
    {
      key: 'powerType',
      label: 'Power type',
      left: true,
      cell: (row) => (row.powerType ? <PowerTypeName type={row.powerType} /> : <None />),
    },
    { key: 'power', label: 'Power', cell: (row) => (row.power ? formatNumber(row.power) : <None />) },
    { key: 'bonus', label: 'Power bonus', cell: (row) => (row.bonus ? row.bonus + '%' : <None />) },
    { key: 'luck', label: 'Luck', cell: (row) => (row.luck ? formatNumber(row.luck) : <None />) },
    { key: 'attraction', label: 'Attraction bonus', cell: (row) => (row.attraction ? row.attraction + '%' : <None />) },
    { key: 'freshness', label: 'Cheese effect', left: true, cell: (row) => <CheeseEffect freshness={row.freshness} /> },
    {
      key: 'rank',
      label: 'Rank',
      left: true,
      cell: (row) => (row.rank ? (rankName.get(row.rank) ?? <None />) : <None />),
    },
    {
      key: 'source',
      label: 'Where to get it',
      left: true,
      className: 'px-3 py-2',
      cell: (row) => <Sources row={row} />,
    },
    {
      key: 'price',
      label: 'Shop price',
      className: 'min-w-36 px-3 py-2 text-right tabular-nums',
      cell: (row) => <Price text={row.priceText} shop={row.shop} />,
    },
  ];
  // Keep the sorted stat alongside prices so a hunter can check costs without losing the comparison.
  const visibleColumns = columns.filter(({ key }) => {
    if (key === 'source' || key === 'price') return draft.costs;
    if (draft.costs) return key === draft.sort.key;
    return (weapons || key !== 'powerType') && (ranked || key !== 'rank');
  });
  if (narrow) {
    const first = draft.costs && view.sort.key !== 'source' ? 'price' : view.sort.key;
    visibleColumns.sort((a, b) => Number(b.key === first) - Number(a.key === first));
  }
  const filtered = isFiltered(view.filters);
  const { minPower, maxPower } = view.filters;
  const reversed = minPower !== null && maxPower !== null && maxPower < minPower;
  const invalid = (text: string) => text.trim() !== '' && parseCount(text) === null;

  return (
    <div className="mt-6">
      <div className="@container space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <SearchField
            className="grow basis-60"
            type="search"
            aria-label={`Search ${many} by name`}
            placeholder={`Search ${many} by name`}
            value={draft.query}
            onChange={(event) => update({ query: event.target.value })}
          />
          {weapons && (
            <NativeSelect
              aria-label="Power type"
              value={draft.powerType}
              onChange={(event) => update({ powerType: event.target.value })}
            >
              <option value="">All power types</option>
              {powerTypes.map((type) => (
                <option key={type} value={type}>
                  {powerTypeLabel(type)}
                </option>
              ))}
            </NativeSelect>
          )}
          <button
            type="button"
            aria-expanded={showFilters}
            onClick={() => setExpanded(!showFilters)}
            className="inline-flex min-h-11 items-center gap-2 rounded-(--radius-control) border border-input bg-(--field) px-3 text-sm font-medium hover:border-(--plum) aria-expanded:bg-(--blush)"
          >
            <AdjustmentsHorizontalIcon className="size-5" aria-hidden="true" />
            {showFilters ? 'Hide filters' : hasExtraFilters ? 'Filters applied' : 'Filters'}
          </button>
        </div>
        {showFilters && (
          <div className="grid gap-3 @min-[17rem]:grid-cols-2 @min-[36rem]:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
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
        )}
        {showFilters && (invalid(draft.minPower) || invalid(draft.maxPower) || invalid(draft.minLuck)) && (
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
            onClick={() => update({ ...draftFrom({ filters: NO_GEAR_FILTERS, sort: draft.sort, costs: draft.costs }) })}
            className="min-h-9 px-1 font-medium text-(--plum) underline underline-offset-2"
          >
            Clear filters
          </button>
        )}
        <ViewSwitch
          label="Equipment view"
          options={['Stats', 'Cost & source']}
          second={draft.costs}
          onChange={(costs) => {
            const byCost = draft.sort.key === 'source' || draft.sort.key === 'price';
            update({ costs, sort: !costs && byCost ? defaultGearSort(kind) : draft.sort });
            if (table.current?.parentElement) table.current.parentElement.scrollLeft = 0;
          }}
        />
      </div>

      <div className="@container mt-2">
        <ScrollTable
          label={`${many.charAt(0).toUpperCase() + many.slice(1)} and their ${draft.costs ? 'costs and sources' : 'stats'}`}
          rows={shown.length}
          className="bg-white shadow-xs ring-1 ring-zinc-200 scroll-shadows @min-[19rem]:scroll-ps-[9.5rem] @min-[26rem]:scroll-ps-[12.5rem] dark:bg-zinc-900 dark:ring-zinc-800"
        >
          <table ref={table} className="w-full text-sm" aria-describedby={`${id}-count`}>
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              <tr>
                <SortHeader
                  column="name"
                  label="Name"
                  align="left"
                  sort={view.sort}
                  onSort={onSort}
                  className="left-0 z-10 bg-zinc-50 @min-[19rem]:sticky dark:bg-zinc-900"
                />
                {visibleColumns.map((column) => (
                  <SortHeader
                    key={column.key}
                    column={column.key}
                    label={column.label}
                    align={column.left ? 'left' : 'right'}
                    sort={view.sort}
                    onSort={onSort}
                  />
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {shown.map((row) => (
                <tr key={row.slug}>
                  <th
                    scope="row"
                    className="left-0 bg-white px-3 py-2 text-left font-medium @min-[19rem]:sticky dark:bg-zinc-900"
                  >
                    <Link
                      href={`/items/${row.slug}`}
                      className="flex w-32 items-center gap-2 row-link @min-[26rem]:w-44 @min-[60rem]:w-56"
                    >
                      {/* A plain image: a component in every row is a lot for the browser to start up. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={itemImageUrl(row.slug)}
                        alt=""
                        loading="lazy"
                        className="size-7 shrink-0 object-contain sm:size-9"
                      />
                      <span className="wrap-anywhere">
                        {row.name}
                        {row.limited && <span className="cell-sub">Limited edition</span>}
                      </span>
                    </Link>
                  </th>
                  {visibleColumns.map((column) => (
                    <td
                      key={column.key}
                      className={column.className ?? (column.left ? 'px-3 py-2 whitespace-nowrap' : cellClasses)}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && (
            <p role="alert" className="px-3 py-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
              {reversed ? 'Maximum power is below minimum power.' : `No ${many} match these filters.`}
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
    </span>
  );
}
