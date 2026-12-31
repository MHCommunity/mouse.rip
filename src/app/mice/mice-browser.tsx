'use client';

import { replaceQuery } from '@/lib/replace-query';

import { HEADLINE_PANEL } from '@/components/panel';
import { useNarrowScreen } from '@/lib/use-narrow-screen';
import { PowerFilter } from '@/components/field-guide/power-filter';
import { LoadFailed } from '@/components/load-failed';
import { useClientIndex } from '@/lib/use-client-index';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { Link } from '@/components/site-link';
import { useSearchParams } from 'next/navigation';
import { compactSearchText, hasSearchWords, searchWords } from '@/lib/normalize-search-text';
import { SearchField } from '@/components/field-guide/search-field';

import { loadMouseIndex } from '@/lib/client-index';
import {
  MOUSE_SORTS,
  NO_FILTERS,
  filtersFromParams,
  hasPlaceOrGroupFilter,
  isMouseSort,
  knownFilters,
  mouseFilter,
  mouseStat,
  sortMice,
  writeFilterParams,
  type MousePlace,
  type MouseRegion,
  type MouseSort,
} from '@/lib/mice-filters';
import { POWER_TYPES, powerTypeLabel } from '@/lib/power-types';
import { MouseFilterFields, SelectField, type FilterGroup, type PlaceFilters } from '@/components/mouse-filter-fields';
import { mouseGroupImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { GameImage } from '@/components/game-image';
import { SectionHeading } from '@/components/section-heading';
import { useResultFocus } from '@/lib/use-result-focus';
import { useRememberedCount } from '@/lib/use-remembered-count';
import { formatNumber } from '@/utils';

// A broad filter can match hundreds of mice, so this many render until the rest are asked for.
const ROW_LIMIT = 400;

export interface SlimGroup {
  slug: string;
  name: string;
  count: number;
  description?: string;
  /** In name order; empty when the group has none. */
  subgroups: string[];
}

/** What the filters can offer, worked out on the server. */
export interface BrowserOptions {
  groups: SlimGroup[];
  places: MousePlace[];
  regions: MouseRegion[];
  /** The events (Event Mice subgroups), in name order. */
  events: string[];
}

function filtersFromUrl(params: URLSearchParams, { groups, places, regions, events }: BrowserOptions) {
  const weakTo = params.get('weakto');
  const sort = params.get('sort');
  const place = knownFilters(filtersFromParams(params, places, regions), groups, events);
  return {
    power: weakTo && (POWER_TYPES as readonly string[]).includes(weakTo) ? weakTo : null,
    query: params.get('q') ?? '',
    place,
    sort: isMouseSort(sort) ? sort : 'name',
  };
}

/**
 * The browser with its filters read off the address. Reading the address stops prerendering at the nearest
 * Suspense boundary, so the page gives that boundary a plain MiceBrowser as its fallback: that's what lands in the
 * HTML, and this takes over once the page is running.
 */
export function MiceBrowserFromUrl(options: BrowserOptions) {
  const searchParams = useSearchParams();
  return <MiceBrowser {...options} search={searchParams.toString()} syncUrl />;
}

export function MiceBrowser({
  search = '',
  syncUrl = false,
  ...options
}: BrowserOptions & {
  /** The address's query string. Empty for the prerendered view, which has no filters. */
  search?: string;
  /** Off for the prerendered view, which mustn't rewrite an address it couldn't read. */
  syncUrl?: boolean;
}) {
  // The URL is the source of truth for the view, so a filtered page is linkable.
  const { groups, places, regions, events } = options;
  const initial = filtersFromUrl(new URLSearchParams(search), options);

  const [query, setQuery] = useState(initial.query);
  const [activePower, setActivePower] = useState<string | null>(initial.power);
  const [place, setPlace] = useState<PlaceFilters>(initial.place);
  const [sort, setSort] = useState<MouseSort>(initial.sort);
  const filterGroups = useMemo<FilterGroup[]>(
    () =>
      groups.map((group) => ({ name: group.name, image: mouseGroupImageUrl(group.slug), subgroups: group.subgroups })),
    [groups],
  );

  // Reflect the active filters back into the URL so the view stays shareable.
  // replaceState feeds back into useSearchParams, so remember what we wrote to
  // tell our own edits apart from a real navigation.
  const searchRef = useRef<HTMLInputElement>(null);
  const written = useRef(search);
  useEffect(() => {
    if (!syncUrl) return;
    const params = new URLSearchParams(window.location.search);
    if (activePower) params.set('weakto', activePower);
    else params.delete('weakto');
    if (query.trim()) params.set('q', query.trim());
    else params.delete('q');
    writeFilterParams(params, place);
    if (sort !== 'name') params.set('sort', sort);
    else params.delete('sort');
    written.current = params.toString();
    replaceQuery(written.current);
  }, [activePower, query, place, sort, syncUrl]);

  // Client-side navigation can change the URL filters without remounting this component.
  useEffect(() => {
    if (search === written.current) return;
    const next = filtersFromUrl(new URLSearchParams(search), options);
    setActivePower(next.power);
    setQuery(next.query);
    setPlace(next.place);
    setSort(next.sort);
    // The options come from the server and are the same on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const narrow = useNarrowScreen();
  const [expanded, setExpanded] = useState<boolean>();
  const showFilters = !narrow || (expanded ?? (hasPlaceOrGroupFilter(place) || sort !== 'name'));
  const filtering = query.trim().length > 0 || activePower !== null || hasPlaceOrGroupFilter(place) || sort !== 'name';

  const { data: mice, failed: loadFailed, retry } = useClientIndex(loadMouseIndex, filtering);

  const sortedMice = useMemo(
    () =>
      mice
        ?.map((mouse) => ({ mouse, name: compactSearchText(mouse.name) }))
        .sort((a, b) => a.mouse.name.localeCompare(b.mouse.name)) ?? [],
    [mice],
  );
  const results = useMemo(() => {
    if (!filtering) return [];
    const raw = query.trim();
    const words = searchWords(raw);
    const matches = mouseFilter({ ...place, weakTo: activePower }, places);
    const found = sortedMice
      .filter(({ mouse, name }) => {
        if (!matches(mouse)) return false;
        return words.length ? hasSearchWords(name, words) : mouse.name.includes(raw);
      })
      .map(({ mouse }) => mouse);
    return sort === 'name' ? found : sortMice(found, sort);
  }, [sortedMice, query, activePower, place, places, sort, filtering]);

  const clearFilters = () => {
    setQuery('');
    setActivePower(null);
    setPlace({ ...NO_FILTERS });
    setSort('name');
    searchRef.current?.focus();
  };

  // How many results are shown. Kept across a visit to a mouse's page and Back, so "Show all" doesn't have to be
  // pressed again to return to the same mouse. Changing the filter caps the list again.
  const filterKey = [
    query.trim().toLowerCase(),
    activePower ?? '',
    place.location,
    place.region,
    place.group,
    place.subgroup,
    place.event,
    sort,
  ].join('|');
  const [cap, setCap] = useRememberedCount(
    syncUrl ? `mice|${filterKey}` : null,
    ROW_LIMIT,
    !filtering || mice !== null,
  );
  const { listRef, focusNext } = useResultFocus<HTMLUListElement>(cap);
  const [lastFilterKey, setLastFilterKey] = useState(filterKey);
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey);
    setCap(ROW_LIMIT);
  }

  return (
    <div>
      <SearchField
        ref={searchRef}
        type="text"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search mice by name"
        aria-label="Search mice by name"
      >
        {/* Always there, so a screen reader hears the count change as the filters do. */}
        <span role="status" className="shrink-0 text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
          {filtering && mice && `${formatNumber(results.length)} of ${formatNumber(mice.length)} mice`}
        </span>
      </SearchField>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <PowerFilter value={activePower} onChange={setActivePower} />
        {filtering && (
          <button
            type="button"
            className="min-h-9 px-1 text-sm font-medium text-(--plum) underline underline-offset-2"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="mt-4">
        {narrow && (
          <button
            type="button"
            className="mb-2 min-h-10 text-sm font-medium text-(--plum)"
            aria-expanded={showFilters}
            onClick={() => setExpanded(!showFilters)}
          >
            {showFilters ? 'Hide filters' : 'Location, group, event and sort'}
          </button>
        )}
        {showFilters && (
          <MouseFilterFields
            value={place}
            onChange={setPlace}
            places={places}
            regions={regions}
            groups={filterGroups}
            events={events}
          >
            <SelectField
              label="Sort by"
              value={sort}
              onChange={(value) => setSort(isMouseSort(value) ? value : 'name')}
            >
              {MOUSE_SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.value === 'name' ? option.label : `${option.label}, highest first`}
                </option>
              ))}
            </SelectField>
          </MouseFilterFields>
        )}
      </div>

      {filtering ? (
        loadFailed ? (
          <LoadFailed
            retry={() => {
              retry();
              searchRef.current?.focus();
            }}
            className="mt-10 text-sm text-zinc-600 dark:text-zinc-400"
          >
            Couldn't load the mouse list.
          </LoadFailed>
        ) : !mice ? (
          <div className="mt-8 space-y-2">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="h-9 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <p className="mt-10 text-sm text-zinc-600 dark:text-zinc-400">
            No matches
            {query.trim() && <> for "{query.trim()}"</>}
            {activePower && <> among mice weak to {powerTypeLabel(activePower)}</>}
            {hasPlaceOrGroupFilter(place) && <> with these filters</>}.{' '}
            <button
              type="button"
              className="font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          </p>
        ) : (
          <>
            {activePower && (
              <p className="mt-6 text-sm text-zinc-600 dark:text-zinc-400">
                This filter skips mice like Glazy Mouse and Brown Mouse because every power type is equally effective
                against them.
              </p>
            )}
            <ul ref={listRef} className={activePower ? 'mt-4 flex flex-wrap gap-2' : 'mt-8 flex flex-wrap gap-2'}>
              {results.slice(0, cap).map((mouse) => {
                const slug = mouse.type.replaceAll('_', '-');
                const stat = sort === 'name' ? undefined : mouseStat(mouse, sort);
                return (
                  <li key={mouse.id}>
                    <Link
                      href={`/mice/${slug}`}
                      className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm text-zinc-700 shadow-xs ring-1 ring-zinc-200 transition hover:text-pink-700 hover:ring-pink-300 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800 dark:hover:text-pink-300 dark:hover:ring-pink-800"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={mouseImageUrl(slug)} alt="" loading="lazy" className="size-6 shrink-0" />
                      {mouse.name}
                      {stat !== undefined && (
                        <span className="text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                          {formatNumber(stat)}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
              {results.length > cap && (
                <li className="w-full pt-2 text-sm text-zinc-600 dark:text-zinc-400">
                  Showing the first {formatNumber(cap)} of {formatNumber(results.length)}.{' '}
                  <button
                    type="button"
                    onClick={(event) => {
                      if (event.detail === 0) focusNext();
                      setCap(results.length);
                    }}
                    className="font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
                  >
                    Show all {formatNumber(results.length)}
                  </button>
                </li>
              )}
            </ul>
          </>
        )
      ) : (
        <div className="mt-8">
          <SectionHeading>Browse by group</SectionHeading>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((group) => (
              <Link
                key={group.slug}
                href={`/groups/${group.slug}`}
                className={`group flex flex-col overflow-hidden transition-colors hover:ring-pink-300 dark:hover:ring-pink-800 ${HEADLINE_PANEL}`}
              >
                {/* The game's banner for the group: its mice, painted together. */}
                <GameImage
                  src={mouseGroupImageUrl(group.slug)}
                  width={600}
                  height={124}
                  className="aspect-[600/124] w-full border-b border-zinc-200 object-cover dark:border-zinc-800"
                />
                <span className="flex flex-1 flex-col px-4 pt-3 pb-4">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold tracking-tight text-zinc-900 transition-colors group-hover:text-pink-700 dark:text-white dark:group-hover:text-pink-300">
                      {group.name}
                    </span>
                    <span className="shrink-0 text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                      {group.count} {group.count === 1 ? 'mouse' : 'mice'}
                    </span>
                  </span>
                  {group.description && (
                    <span className="mt-1 line-clamp-2 text-sm text-pretty text-zinc-600 dark:text-zinc-400">
                      {group.description}
                    </span>
                  )}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
