'use client';

import { replaceQuery } from '@/lib/replace-query';

import { PowerFilter } from '@/components/field-guide/power-filter';
import { useSearchParams } from 'next/navigation';
import { LoadFailed } from '@/components/load-failed';
import { useClientIndex } from '@/lib/use-client-index';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { MinluckLegend } from '@/components/color-scale-badge';
import { MouseFilterFields, type FilterGroup, type PlaceFilters } from '@/components/mouse-filter-fields';
import { useResultFocus } from '@/lib/use-result-focus';
import { resultLimit, useRememberedCount } from '@/lib/use-remembered-count';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { formatNumber } from '@/utils';
import { SearchField } from '@/components/field-guide/search-field';

import { compactSearchParts, hasSearchWords, searchWords } from '@/lib/normalize-search-text';
import { loadMouseIndex } from '@/lib/client-index';
import {
  NO_FILTERS,
  exactMouseFirst,
  filtersFromParams,
  hasPlaceOrGroupFilter,
  knownFilters,
  mouseFilter,
  writeFilterParams,
  type MousePlace,
  type MouseRegion,
} from '@/lib/mice-filters';
import { POWER_TYPES, miceForPower, powerTypeLabel } from '@/lib/power-types';

import { MinluckPowerRow, POWER_COLUMN } from './minluck-power-row';

/** Rows rendered at first and per "Show more"; the full list is over 1,300 mice. */
const PAGE_SIZE = 100;

/** What the filters can offer, worked out on the server. */
export interface MinluckOptions {
  places: MousePlace[];
  regions: MouseRegion[];
  groups: FilterGroup[];
}

export function MinLucksFromUrl(options: MinluckOptions) {
  const searchParams = useSearchParams();
  const param = searchParams.get('power');
  return (
    <MinLucks
      {...options}
      initialQuery={searchParams.get('q') ?? ''}
      initialPower={param && (POWER_TYPES as readonly string[]).includes(param) ? param : null}
      initialPlace={knownFilters(filtersFromParams(searchParams, options.places, options.regions), options.groups)}
      syncUrl
    />
  );
}

export function MinLucks({
  places,
  regions,
  groups,
  initialQuery = '',
  initialPower = null,
  initialPlace = NO_FILTERS,
  syncUrl,
}: MinluckOptions & {
  initialQuery?: string;
  initialPower?: string | null;
  initialPlace?: PlaceFilters;
  /** Off for the prerendered fallback, which mustn't rewrite a link it couldn't read. */
  syncUrl: boolean;
}) {
  const { data: mice, failed: loadFailed, retry } = useClientIndex(loadMouseIndex);
  const [filter, setFilter] = useState(initialQuery);
  const [power, setPower] = useState<string | null>(initialPower);
  const [place, setPlace] = useState<PlaceFilters>(initialPlace);
  const placeKey = [place.location, place.region, place.group, place.subgroup].join('|');
  // Kept across a visit to a mouse's page and Back, so the list is still long enough to return to the same row.
  const [limit, setLimit] = useRememberedCount(
    syncUrl ? `minlucks|${filter.trim().toLowerCase()}|${power ?? ''}|${placeKey}` : null,
    PAGE_SIZE,
    mice !== null,
  );
  const inputRef = useRef<HTMLInputElement>(null);

  // The page opens at the top (skip link first, screen readers at the heading),
  // so the filter isn't focused on load; Escape still steps out of it.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const debouncedFilter = useDebouncedValue(filter, 200);

  // A new filter starts from the top of its results again.
  const filterKey = `${filter.trim().toLowerCase()}|${power}|${placeKey}`;
  const [lastFilterKey, setLastFilterKey] = useState(filterKey);
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey);
    setLimit(PAGE_SIZE);
  }

  // Keep the URL shareable without adding history entries per keystroke.
  useEffect(() => {
    if (!syncUrl) return;
    const params = new URLSearchParams();
    if (filter.trim()) params.set('q', filter.trim());
    if (power) params.set('power', power);
    writeFilterParams(params, place);
    replaceQuery(params);
  }, [filter, power, place, syncUrl]);

  const searchable = useMemo(
    () =>
      mice?.map((mouse) => ({
        mouse,
        text: compactSearchParts([mouse.name, mouse.abbreviated_name, mouse.group, mouse.subgroup]),
      })) ?? [],
    [mice],
  );
  const filteredMice = useMemo(() => {
    const words = searchWords(debouncedFilter);
    const inPlace = mouseFilter({ ...place, weakTo: null }, places);
    const matching = searchable
      .filter(({ mouse, text }) => inPlace(mouse) && hasSearchWords(text, words))
      .map(({ mouse }) => mouse);
    const sorted = miceForPower(matching, power);
    return power ? sorted : exactMouseFirst(sorted, debouncedFilter);
  }, [searchable, debouncedFilter, power, place, places]);
  const shown = resultLimit(filteredMice.length, limit);
  const next = resultLimit(filteredMice.length, shown + PAGE_SIZE);
  const { listRef, focusNext } = useResultFocus<HTMLUListElement>(shown);

  return (
    <div>
      <div className="space-y-4">
        <SearchField
          id="minluck-search"
          type="search"
          placeholder="Search mice or groups"
          ref={inputRef}
          onChange={(e) => setFilter(e.target.value)}
          value={filter}
          aria-label="Search mice or groups"
        />

        <PowerFilter label="Show minlucks for one power type" allLabel="All types" value={power} onChange={setPower} />

        <MouseFilterFields value={place} onChange={setPlace} places={places} regions={regions} groups={groups} />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <MinluckLegend />
          {mice && (
            <p className="text-sm text-zinc-600 tabular-nums dark:text-zinc-400" aria-live="polite">
              {formatNumber(filteredMice.length)} {filteredMice.length === 1 ? 'mouse' : 'mice'}
            </p>
          )}
        </div>
      </div>

      {/* Tall enough for the footer to start off screen, so the list arriving doesn't push it down. */}
      <div className="@container/luck mt-4 min-h-svh wrap-anywhere">
        {loadFailed ? (
          <LoadFailed
            retry={() => {
              retry();
              inputRef.current?.focus();
            }}
            className="text-sm text-zinc-600 dark:text-zinc-400"
          >
            Couldn't load the mouse list.
          </LoadFailed>
        ) : !mice ? (
          <div className="space-y-2" aria-busy="true">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="h-16 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
            ))}
          </div>
        ) : filteredMice.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            No mice match
            {debouncedFilter.trim() && <> "{debouncedFilter.trim()}"</>}
            {power && <> with {powerTypeLabel(power)} minluck</>}
            {hasPlaceOrGroupFilter(place) && <> with these filters</>}.{' '}
            <button
              type="button"
              className="font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 dark:text-pink-300"
              onClick={() => {
                setFilter('');
                setPower(null);
                setPlace({ ...NO_FILTERS });
                inputRef.current?.focus();
              }}
            >
              Clear filters
            </button>
          </p>
        ) : (
          <>
            {/* Column headings for sighted readers. Each row names its power for a screen reader. */}
            <div
              aria-hidden="true"
              className="flex gap-3 border-b border-zinc-200 pb-1.5 text-xs font-medium text-zinc-600 @max-[31rem]/luck:hidden dark:border-zinc-800 dark:text-zinc-400"
            >
              <span className="flex-1 pl-15">Mouse</span>
              <span className={POWER_COLUMN}>Power</span>
              <span className="text-right">Minluck</span>
            </div>
            <ul ref={listRef}>
              {filteredMice.slice(0, shown).map((mouse) => (
                <MinluckPowerRow key={mouse.id} mouse={mouse} power={power} />
              ))}
            </ul>
            {filteredMice.length > shown && (
              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-zinc-600 tabular-nums dark:text-zinc-400">
                <button
                  type="button"
                  onClick={() => {
                    focusNext();
                    setLimit(next);
                  }}
                  className="min-h-9 rounded-md bg-zinc-100 px-3 font-medium text-zinc-800 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  Show {next - shown} more
                </button>
                <span>
                  Showing {formatNumber(shown)} of {formatNumber(filteredMice.length)}
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
