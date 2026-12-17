'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

import { Link } from '@/components/site-link';
import { useSearchParams } from 'next/navigation';
import { SearchField } from '@/components/field-guide/search-field';

import { availabilityLabels, availabilityHelp, itemAvailability, availabilityFromUrl } from '@/lib/item-availability';
import { loadItemIndex, type IndexedItem } from '@/lib/client-index';
import {
  CLASSIFICATION_DESCRIPTIONS,
  SUBGROUPS,
  classificationLabel,
  classificationName,
  itemDisplayName,
  itemSubgroup,
  subgroupLabel,
  subgroupsPresent,
} from '@/lib/item-classifications';
import { ResultIcon } from './result-icon';
import { TYPE_ART } from './type-art';
import { GameImage } from '@/components/game-image';
import { itemImageUrl } from '@/lib/image-urls';
import { useRememberedCount } from '@/lib/use-remembered-count';
import { formatNumber } from '@/utils';
import { SectionHeading } from '@/components/section-heading';

/** The mice browser's cap too: past this, rows render on request. */
const ROW_LIMIT = 400;

function useDebouncedValue<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

const emptyActionClasses =
  'rounded-full bg-white px-3 py-1 text-sm font-medium text-pink-700 ring-1 ring-zinc-200 hover:ring-pink-300 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:bg-zinc-900 dark:text-pink-300 dark:ring-zinc-700';

const pillBase =
  'shrink-0 rounded-full px-3 py-1 text-sm font-medium transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500';

function filtersFromUrl(params: URLSearchParams, classificationOrder: string[]) {
  const type = params.get('type');
  return {
    active: type && classificationOrder.includes(type) ? type : null,
    query: params.get('q') ?? '',
    availability: availabilityFromUrl(params.get('availability')),
    tradableOnly: params.get('tradable') === '1',
    tag: params.get('tag') ?? null,
    sub: params.get('sub') ?? null,
  };
}

interface ItemsBrowserProps {
  /** Per-type totals, so the default view renders without the item list. */
  counts: Record<string, number>;
  classificationOrder: string[];
}

/**
 * The browser with its filters read off the address. Reading the address stops prerendering at the nearest
 * Suspense boundary, so the page gives that boundary a plain ItemsBrowser as its fallback: that's what lands in
 * the HTML, and this takes over once the page is running.
 */
export function ItemsBrowserFromUrl(props: ItemsBrowserProps) {
  const searchParams = useSearchParams();
  return <ItemsBrowser {...props} search={searchParams.toString()} syncUrl />;
}

export function ItemsBrowser({
  counts,
  classificationOrder,
  search = '',
  syncUrl = false,
}: ItemsBrowserProps & {
  /** The address's query string. Empty for the prerendered view, which has no filters. */
  search?: string;
  /** Off for the prerendered view, which mustn't rewrite an address it couldn't read. */
  syncUrl?: boolean;
}) {
  // The item list itself is code-split and only fetched once the visitor
  // actually filters — the landing view is just the type cards, and the chunk is
  // shared with search, so it's often already cached.
  const [items, setItems] = useState<IndexedItem[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  // The URL is the source of truth for the view, so a filtered page is linkable.
  const initial = filtersFromUrl(new URLSearchParams(search), classificationOrder);

  const [query, setQuery] = useState(initial.query);
  const [active, setActive] = useState<string | null>(initial.active);
  const [availability, setAvailability] = useState(initial.availability);
  const [tradableOnly, setTradableOnly] = useState(initial.tradableOnly);
  // Set only by following a tag link from an item page; cleared from here.
  const [tag, setTag] = useState<string | null>(initial.tag);
  // A sub-group of the chosen type, for the types the game splits up.
  const [sub, setSub] = useState<string | null>(initial.sub);
  const subgroups = active ? SUBGROUPS[active] : undefined;
  const chooseType = (key: string | null) => {
    setActive(key);
    setSub(null);
  };

  // Reflect the active filters back into the URL so the view stays shareable.
  // replaceState feeds back into useSearchParams, so remember what we wrote to
  // tell our own edits apart from a real navigation.
  // Writes are deferred so typing doesn't call replaceState on every keystroke.
  const searchRef = useRef<HTMLInputElement>(null);
  const written = useRef(search);
  useEffect(() => {
    if (!syncUrl) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      if (active) params.set('type', active);
      else params.delete('type');
      if (query.trim()) params.set('q', query.trim());
      else params.delete('q');
      if (availability) params.set('availability', availability);
      else params.delete('availability');
      if (tradableOnly) params.set('tradable', '1');
      else params.delete('tradable');
      if (tag) params.set('tag', tag);
      else params.delete('tag');
      if (sub) params.set('sub', sub);
      else params.delete('sub');
      const next = params.toString();
      written.current = next;
      window.history.replaceState(null, '', next ? `?${next}` : window.location.pathname);
    }, 200);
    return () => clearTimeout(timer);
  }, [active, query, tradableOnly, availability, tag, sub, syncUrl]);

  // A soft navigation (the sidebar's Items link, a /items?type= card) changes the
  // URL out from under us; adopt it so the browser doesn't stay stuck on the
  // filter the visitor navigated away from.
  useEffect(() => {
    if (search === written.current) return;
    const next = filtersFromUrl(new URLSearchParams(search), classificationOrder);
    setActive(next.active);
    setQuery(next.query);
    setTradableOnly(next.tradableOnly);
    setAvailability(next.availability);
    setTag(next.tag);
    setSub(next.sub);
  }, [search, classificationOrder]);

  // Filtering 4,000+ items on every keystroke is wasted work; wait for a pause.
  const debouncedQuery = useDebouncedValue(query, 150);

  // Like the mice page: the default view is a grid of type cards, and the full
  // item list (with icons) only renders once a filter is active.
  const filtering = Boolean(debouncedQuery.trim()) || active !== null || tradableOnly || !!availability || tag !== null;

  // Nothing is filterable until the list arrives, so only pay for it when the
  // visitor filters. Kicking the load off on mount would defeat the point.
  useEffect(() => {
    if (!filtering || items || loadFailed) return;
    let alive = true;
    loadItemIndex()
      .then((loaded) => alive && setItems(loaded))
      .catch(() => alive && setLoadFailed(true));
    return () => {
      alive = false;
    };
  }, [filtering, items, loadFailed]);

  // Lowercase and sort once per load, not once per filter change.
  const sortedItems = useMemo(
    () =>
      items
        ?.map((item) => ({ item, lowerName: itemDisplayName(item).toLowerCase() }))
        .sort((a, b) => a.item.name.localeCompare(b.item.name)) ?? [],
    [items],
  );

  // Sections are types, or a split type's sub-groups once that type is chosen.
  const { grouped, subCounts } = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const map = new Map<string, IndexedItem[]>();
    const perSub: Record<string, number> = {};
    for (const { item, lowerName } of sortedItems) {
      if (active && item.classification !== active) continue;
      if (tradableOnly && !item.tradable) continue;
      if (availability && !itemAvailability(item.id).includes(availability)) continue;
      if (tag && !item.tags?.includes(tag)) continue;
      if (q && !lowerName.includes(q)) continue;
      const group = subgroups ? (itemSubgroup(item) ?? '') : item.classification;
      if (subgroups) perSub[group] = (perSub[group] ?? 0) + 1;
      if (sub && group !== sub) continue;
      const list = map.get(group) ?? [];
      list.push(item);
      map.set(group, list);
    }
    const order = active && subgroups ? subgroupsPresent(active, map.keys()) : classificationOrder;
    return {
      grouped: order.filter((key) => map.has(key)).map((key) => [key, map.get(key)!] as const),
      subCounts: perSub,
    };
  }, [sortedItems, debouncedQuery, active, subgroups, sub, tradableOnly, availability, tag, classificationOrder]);
  const sectionName = (key: string) => (active && subgroups ? subgroupLabel(active, key) : classificationName(key));

  const total = grouped.reduce((sum, [, list]) => sum + list.length, 0);

  // What each type chip would show if picked: every filter except the type itself.
  const chipCounts = useMemo(() => {
    if (!items) return counts;
    const q = debouncedQuery.trim().toLowerCase();
    const out: Record<string, number> = {};
    for (const { item, lowerName } of sortedItems) {
      if (tradableOnly && !item.tradable) continue;
      if (availability && !itemAvailability(item.id).includes(availability)) continue;
      if (tag && !item.tags?.includes(tag)) continue;
      if (q && !lowerName.includes(q)) continue;
      out[item.classification] = (out[item.classification] ?? 0) + 1;
    }
    return out;
  }, [items, counts, sortedItems, debouncedQuery, tradableOnly, availability, tag]);

  // Broad filters (a whole type, tradable only) can match thousands of items, so
  // render the first ROW_LIMIT until asked. Changing the filters re-caps it. The count is kept across a visit to
  // an item's page and Back, so "Show all" doesn't have to be pressed again to return to the same item.
  const filterKey = [debouncedQuery.trim(), active, sub, tradableOnly, availability, tag].join('|');
  const [limit, setLimit] = useRememberedCount(
    syncUrl ? `items|${filterKey}` : null,
    ROW_LIMIT,
    !filtering || items !== null || loadFailed,
  );
  const [lastFilterKey, setLastFilterKey] = useState(filterKey);
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey);
    setLimit(ROW_LIMIT);
  }
  const visible = useMemo(() => {
    let budget = limit;
    const out = [];
    for (const [key, list] of grouped) {
      if (budget <= 0) break;
      const shown = list.slice(0, budget);
      budget -= shown.length;
      out.push([key, list, shown] as const);
    }
    return out;
  }, [grouped, limit]);

  // Types with a description get a card; the rest are rare enough for a line of links.
  const mainTypes = classificationOrder.filter((key) => CLASSIFICATION_DESCRIPTIONS[key]);
  const otherTypes = classificationOrder.filter((key) => !CLASSIFICATION_DESCRIPTIONS[key]);

  return (
    <div>
      <SearchField
        ref={searchRef}
        type="text"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search items by name…"
        aria-label="Search items by name"
      >
        {/* Always there, so a screen reader hears the count change as the filters do. */}
        <span role="status" className="shrink-0 text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
          {filtering && items && `${formatNumber(total)} ${total === 1 ? 'item' : 'items'}`}
        </span>
      </SearchField>

      {/* Type chips narrow a search; with no filter on, the type cards below do that job instead.
          Availability and tradability can be combined with any type. */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <label className="flex flex-wrap items-center gap-2 font-semibold">
          Availability
          <select
            className="rounded-lg border border-current/25 bg-(--paper) px-3 py-2 font-normal text-(--ink)"
            value={availability}
            onChange={(e) => setAvailability(availabilityFromUrl(e.target.value))}
          >
            <option value="">All items</option>
            {Object.entries(availabilityLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex shrink-0 cursor-pointer items-center gap-2 py-1 text-sm text-zinc-600 dark:text-zinc-300">
          <input
            type="checkbox"
            checked={tradableOnly}
            onChange={(event) => setTradableOnly(event.target.checked)}
            className="size-4 rounded border-zinc-300 text-pink-600 focus:ring-pink-500 dark:border-zinc-600"
          />
          Tradable only
        </label>
        {availability && <span className="text-(--muted)">{availabilityHelp[availability]}</span>}
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        <div
          role="group"
          aria-label="Item type"
          className="order-last flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:order-first"
        >
          {filtering && (
            <>
              <button
                type="button"
                aria-pressed={active === null}
                onClick={() => chooseType(null)}
                className={`${pillBase} ${
                  active === null
                    ? 'bg-pink-600 text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                }`}
              >
                All
              </button>
              {classificationOrder
                .filter((key) => active === key || (chipCounts[key] ?? 0) > 0)
                .map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active === key}
                    onClick={() => chooseType(active === key ? null : key)}
                    className={`${pillBase} ${
                      active === key
                        ? 'bg-pink-600 text-white'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                    }`}
                  >
                    {classificationName(key)}
                    <span className="ml-1.5 text-xs font-normal tabular-nums">
                      {formatNumber(chipCounts[key] ?? 0)}
                    </span>
                  </button>
                ))}
            </>
          )}
        </div>
      </div>

      {active === 'adventure' && (
        <Link className="mt-4 inline-block source-link" href="/items/type/adventure">
          Browse adventures by rank
        </Link>
      )}
      {filtering && active && subgroups && items && (
        <div
          className="mt-3 flex flex-wrap items-center gap-2 border-l-2 border-pink-200 pl-3 dark:border-pink-900"
          aria-label={`${classificationName(active)} groups`}
          role="group"
        >
          {[null, ...subgroupsPresent(active, Object.keys(subCounts))].map((key) => (
            <button
              key={key ?? 'all'}
              type="button"
              onClick={() => setSub(key)}
              aria-pressed={sub === key}
              className={`${pillBase} ${
                sub === key
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
              }`}
            >
              {key ? subgroupLabel(active, key) : `All ${classificationLabel(active).toLowerCase()}`}
              <span className="ml-1.5 text-xs font-normal tabular-nums">
                {formatNumber(key ? (subCounts[key] ?? 0) : Object.values(subCounts).reduce((a, b) => a + b, 0))}
              </span>
            </button>
          ))}
        </div>
      )}

      {tag && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setTag(null)}
            className="inline-flex items-center gap-1.5 rounded-md bg-pink-600 px-2 py-1 text-xs font-medium text-white transition hover:bg-pink-700"
          >
            Tagged "{tag.replaceAll('_', ' ')}"<span aria-hidden="true">×</span>
            <span className="sr-only">Clear tag filter</span>
          </button>
        </div>
      )}

      {!filtering ? (
        <div className="mt-8">
          <SectionHeading>Browse by type</SectionHeading>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mainTypes.map((key) => (
              <Link
                key={key}
                href={`/items/type/${key}`}
                className="group flex flex-col rounded-2xl bg-white p-4 text-left shadow-xs ring-1 ring-zinc-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-pink-300 motion-reduce:transform-none dark:bg-zinc-900 dark:ring-zinc-800 dark:hover:ring-pink-800"
              >
                <span className="flex items-start gap-3">
                  {TYPE_ART[key] && (
                    <GameImage
                      src={itemImageUrl(TYPE_ART[key])}
                      className="size-11 shrink-0 rounded-xl bg-zinc-50 object-contain p-1 ring-1 ring-zinc-100 dark:bg-zinc-800 dark:ring-zinc-700"
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex w-full items-baseline justify-between gap-2">
                      <span className="font-semibold tracking-tight text-zinc-900 transition-colors group-hover:text-pink-700 dark:text-white dark:group-hover:text-pink-300">
                        {classificationName(key)}
                      </span>
                      <span className="shrink-0 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                        {formatNumber(counts[key] ?? 0)}
                      </span>
                    </span>
                    <span className="mt-1 line-clamp-2 block text-sm text-pretty text-zinc-500 dark:text-zinc-400">
                      {CLASSIFICATION_DESCRIPTIONS[key]}
                    </span>
                  </span>
                </span>
              </Link>
            ))}
          </div>
          {otherTypes.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Other types</h3>
              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                {otherTypes.map((key) => (
                  <li key={key}>
                    <Link
                      href={`/items/type/${key}`}
                      className="text-zinc-700 hover:text-pink-700 hover:underline dark:text-zinc-300 dark:hover:text-pink-300"
                    >
                      {classificationName(key)}
                    </Link>
                    <span className="ml-1.5 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                      {formatNumber(counts[key] ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : loadFailed ? (
        <p className="mt-10 text-sm text-zinc-500 dark:text-zinc-400">
          Couldn't load the item list. Reload the page to try again.
        </p>
      ) : !items ? (
        <div className="mt-8 space-y-2">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-9 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
          ))}
        </div>
      ) : total === 0 ? (
        <div className="mt-10 text-sm text-zinc-600 dark:text-zinc-400">
          <p>
            No items match
            {debouncedQuery.trim() ? ` "${debouncedQuery.trim()}"` : ' these filters'}
            {active ? ` among ${classificationLabel(active).toLowerCase()}` : ''}.
          </p>
          <p className="mt-3 flex flex-wrap gap-2">
            {/* The search may match items of another type; offer the way there first. */}
            {active && Object.entries(chipCounts).some(([key, count]) => key !== active && count > 0) && (
              <button
                type="button"
                onClick={() => {
                  chooseType(null);
                  searchRef.current?.focus();
                }}
                className={emptyActionClasses}
              >
                Search every type
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                chooseType(null);
                setQuery('');
                setTradableOnly(false);
                setAvailability('');
                setTag(null);
                // This button leaves with the empty result; the search field is where to go next.
                searchRef.current?.focus();
              }}
              className={emptyActionClasses}
            >
              Clear filters
            </button>
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {visible.map(([key, list, shown]) => (
            <section key={key}>
              <h2 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white">
                {sectionName(key)}
                <span className="ml-2 text-xs font-normal text-zinc-500 tabular-nums dark:text-zinc-400">
                  {formatNumber(list.length)}
                </span>
              </h2>
              <ul className="mt-3 columns-2 gap-x-6 sm:columns-3 lg:columns-4">
                {shown.map((item) => {
                  const slug = item.type.replaceAll('_', '-');
                  return (
                    <li key={item.id} className="break-inside-avoid">
                      <Link
                        href={`/items/${slug}`}
                        className="flex items-center gap-2 py-1 text-sm text-zinc-600 transition hover:text-pink-700 dark:text-zinc-400 dark:hover:text-pink-300"
                      >
                        <ResultIcon slug={slug} />
                        <span className="line-clamp-2" title={itemDisplayName(item)}>
                          {itemDisplayName(item)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {total > limit && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Showing the first {formatNumber(limit)} of {formatNumber(total)}.{' '}
              <button
                type="button"
                onClick={() => setLimit(total)}
                className="font-medium text-pink-700 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
              >
                Show all
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
