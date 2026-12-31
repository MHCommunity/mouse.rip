'use client';

import { replaceQuery } from '@/lib/replace-query';

import { HEADLINE_PANEL } from '@/components/panel';
import { buttonVariants } from '@/components/ui/button';
import { LoadFailed } from '@/components/load-failed';
import { useClientIndex } from '@/lib/use-client-index';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { Link } from '@/components/site-link';
import { useSearchParams } from 'next/navigation';
import { itemAliases } from '@/lib/item-abbreviations';
import { compareCheeseOrder } from '@/lib/cheese-order';
import { compactSearchText, hasSearchWords, searchWords } from '@/lib/normalize-search-text';
import { ItemFilters } from '@/components/field-guide/item-filters';
import { SearchField } from '@/components/field-guide/search-field';
import { loadItemIndex, type IndexedItem } from '@/lib/client-index';
import {
  CLASSIFICATION_DESCRIPTIONS,
  OTHER_SUBGROUP,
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
import { useResultFocus } from '@/lib/use-result-focus';
import { useRememberedCount } from '@/lib/use-remembered-count';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { formatNumber } from '@/utils';
import { SectionHeading } from '@/components/section-heading';
import { checkboxClasses } from '@/components/ui/checkbox-classes';

/** The mice browser's cap too: past this, rows render on request. */
const ROW_LIMIT = 400;

const emptyActionClasses =
  'rounded-full bg-white px-3 py-1 text-sm font-medium text-pink-700 ring-1 ring-zinc-200 hover:ring-pink-300 dark:bg-zinc-900 dark:text-pink-300 dark:ring-zinc-700';

function filtersFromUrl(params: URLSearchParams, classificationOrder: string[]) {
  const type = params.get('type');
  const active = type && classificationOrder.includes(type) ? type : null;
  const groups = active ? SUBGROUPS[active] : undefined;
  const sub = params.get('sub');
  return {
    active,
    query: params.get('q') ?? '',
    tradableOnly: params.get('tradable') === '1',
    tag: params.get('tag') || null,
    // A stale subgroup has no chip to clear and would silently hide every result.
    sub: groups && (sub === OTHER_SUBGROUP || groups.some((group) => group.id === sub)) ? sub : null,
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
  // The URL is the source of truth for the view, so a filtered page is linkable.
  const initial = filtersFromUrl(new URLSearchParams(search), classificationOrder);

  const [query, setQuery] = useState(initial.query);
  const [active, setActive] = useState<string | null>(initial.active);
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
  // Save filters before opening a result, so a quick visit and Back restores the same list.
  const searchRef = useRef<HTMLInputElement>(null);
  const written = useRef(search);
  useEffect(() => {
    if (!syncUrl) return;
    const params = new URLSearchParams(window.location.search);
    if (active) params.set('type', active);
    else params.delete('type');
    if (query.trim()) params.set('q', query.trim());
    else params.delete('q');
    params.delete('availability');
    if (tradableOnly) params.set('tradable', '1');
    else params.delete('tradable');
    if (tag) params.set('tag', tag);
    else params.delete('tag');
    if (sub) params.set('sub', sub);
    else params.delete('sub');
    written.current = params.toString();
    replaceQuery(written.current);
  }, [active, query, tradableOnly, tag, sub, syncUrl]);

  // Client-side navigation can change the URL filters without remounting this component.
  useEffect(() => {
    if (search === written.current) return;
    const next = filtersFromUrl(new URLSearchParams(search), classificationOrder);
    setActive(next.active);
    setQuery(next.query);
    setTradableOnly(next.tradableOnly);
    setTag(next.tag);
    setSub(next.sub);
  }, [search, classificationOrder]);

  // Filtering 4,000+ items on every keystroke is wasted work; wait for a pause.
  const pausedQuery = useDebouncedValue(query, 150);
  const debouncedQuery = query ? pausedQuery : '';

  // Like the mice page: the default view is a grid of type cards, and the full
  // item list (with icons) only renders once a filter is active.
  const filtering = Boolean(debouncedQuery.trim()) || active !== null || tradableOnly || tag !== null;

  // Nothing is filterable until the list arrives, so only pay for it when the
  // visitor filters. Kicking the load off on mount would defeat the point.
  const { data: items, failed: loadFailed, retry } = useClientIndex(loadItemIndex, filtering);

  // Normalize and sort once per load, not once per filter change.
  const sortedItems = useMemo(
    () =>
      items
        ?.map((item) => ({
          item,
          searchName: compactSearchText(itemDisplayName(item)),
          aliases: itemAliases(item.type, item.name),
        }))
        .sort((a, b) => a.item.name.localeCompare(b.item.name)) ?? [],
    [items],
  );

  // The list and type counts must agree, including searches for symbols like "+".
  const exact = compactSearchText(debouncedQuery);
  const matchingItems = useMemo(() => {
    const raw = debouncedQuery.trim();
    const words = searchWords(raw);
    return sortedItems.filter(({ item, searchName, aliases }) => {
      if (tradableOnly && !item.tradable) return false;
      if (tag && !item.tags?.includes(tag)) return false;
      return (
        !raw ||
        aliases.includes(exact) ||
        (words.length ? hasSearchWords(searchName, words) : itemDisplayName(item).includes(raw))
      );
    });
  }, [sortedItems, debouncedQuery, exact, tradableOnly, tag]);

  // Sections are types, or a split type's sub-groups once that type is chosen.
  const { grouped, subCounts } = useMemo(() => {
    const map = new Map<string, IndexedItem[]>();
    const perSub: Record<string, number> = {};
    const priority = new Map<IndexedItem, number>();
    for (const { item, searchName, aliases } of matchingItems) {
      if (active && item.classification !== active) continue;
      const group = subgroups ? (itemSubgroup(item) ?? '') : item.classification;
      if (subgroups) perSub[group] = (perSub[group] ?? 0) + 1;
      if (sub && group !== sub) continue;
      const list = map.get(group) ?? [];
      if (exact && searchName === exact) priority.set(item, 2);
      else if (aliases.includes(exact)) priority.set(item, 1);
      list.push(item);
      map.set(group, list);
    }
    map.get('bait')?.sort((a, b) => compareCheeseOrder(a.name, b.name));
    const order = active && subgroups ? subgroupsPresent(active, map.keys()) : classificationOrder;
    const grouped = order.filter((key) => map.has(key)).map((key) => [key, map.get(key)!] as const);
    if (priority.size) {
      const first = (a: IndexedItem, b: IndexedItem) => (priority.get(b) ?? 0) - (priority.get(a) ?? 0);
      for (const [, items] of grouped) items.sort(first);
      grouped.sort((a, b) => first(a[1][0], b[1][0]));
    }
    return {
      grouped,
      subCounts: perSub,
    };
  }, [matchingItems, exact, active, subgroups, sub, classificationOrder]);
  const sectionName = (key: string) => (active && subgroups ? subgroupLabel(active, key) : classificationName(key));

  const total = grouped.reduce((sum, [, list]) => sum + list.length, 0);

  // What each type chip would show if picked: every filter except the type itself.
  const chipCounts = useMemo(() => {
    if (!items) return counts;
    const out: Record<string, number> = {};
    for (const { item } of matchingItems) {
      out[item.classification] = (out[item.classification] ?? 0) + 1;
    }
    return out;
  }, [items, counts, matchingItems]);

  // Broad filters can match thousands of items. Remember the expanded count for Back,
  // but start each new filter at ROW_LIMIT.
  const filterKey = [debouncedQuery.trim(), active, sub, tradableOnly, tag].join('|');
  const [limit, setLimit] = useRememberedCount(
    syncUrl ? `items|${filterKey}` : null,
    ROW_LIMIT,
    !filtering || items !== null,
  );
  const { listRef, focusNext } = useResultFocus<HTMLDivElement>(limit);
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
        placeholder="Search items by name"
        aria-label="Search items by name"
      >
        {/* Always there, so a screen reader hears the count change as the filters do. */}
        <span role="status" className="shrink-0 text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
          {filtering && items && `${formatNumber(total)} of ${formatNumber(items.length)} items`}
        </span>
      </SearchField>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <label className="flex min-h-9 shrink-0 cursor-pointer items-center gap-2 py-1 text-sm text-zinc-600 dark:text-zinc-300">
          <input
            type="checkbox"
            checked={tradableOnly}
            onChange={(event) => setTradableOnly(event.target.checked)}
            className={checkboxClasses}
          />
          Tradable only
        </label>
        {filtering && (
          <button
            type="button"
            onClick={() => {
              chooseType(null);
              setQuery('');
              setTradableOnly(false);
              setTag(null);
              searchRef.current?.focus();
            }}
            className="min-h-9 px-1 text-sm font-medium text-(--plum) underline underline-offset-2"
          >
            Clear filters
          </button>
        )}
      </div>
      {filtering && (
        <div className="mt-4">
          <ItemFilters
            order={classificationOrder}
            counts={chipCounts}
            active={active}
            onType={chooseType}
            subCounts={subgroups && items ? subCounts : undefined}
            sub={sub}
            onSub={setSub}
          />
        </div>
      )}

      {active === 'adventure' && (
        <Link className="mt-4 inline-block source-link" href="/items/type/adventure">
          Browse adventures by rank
        </Link>
      )}
      {tag && (
        <div className="mt-3">
          <button type="button" onClick={() => setTag(null)} className={buttonVariants({ variant: 'outline' })}>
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
                className={`group flex flex-col p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md hover:ring-pink-300 motion-reduce:transform-none dark:hover:ring-pink-800 ${HEADLINE_PANEL}`}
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
                    {['crafting_item', 'convertible', 'collectible', 'stat', 'map_piece'].includes(key) && (
                      <span className="mt-1 line-clamp-2 block text-sm text-pretty text-zinc-500 dark:text-zinc-400">
                        {CLASSIFICATION_DESCRIPTIONS[key]}
                      </span>
                    )}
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
        <LoadFailed
          retry={() => {
            retry();
            searchRef.current?.focus();
          }}
          className="mt-10 text-sm text-zinc-600 dark:text-zinc-400"
        >
          Couldn't load the item list.
        </LoadFailed>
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

          {/* The search may match items of another type; offer the way there first. */}
          {active && Object.entries(chipCounts).some(([key, count]) => key !== active && count > 0) && (
            <button
              type="button"
              onClick={() => {
                chooseType(null);
                searchRef.current?.focus();
              }}
              className={emptyActionClasses + ' mt-3'}
            >
              Search every type
            </button>
          )}
        </div>
      ) : (
        <div ref={listRef} className="mt-8 space-y-10">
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
                onClick={(event) => {
                  if (event.detail === 0) focusNext();
                  setLimit(total);
                }}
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
