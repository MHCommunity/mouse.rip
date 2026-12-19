'use client';

import { HEADLINE_PANEL } from '@/components/panel';
import clsx from 'clsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

import { GameImage } from '@/components/game-image';
import { ItemPicker } from '@/components/item-picker';
import { SearchField } from '@/components/field-guide/search-field';
import { Link } from '@/components/site-link';
import { mouseImageUrl } from '@/lib/image-urls';
import { rankMice, unpackMice, type PackedMice, type RankBy } from '@/lib/rankings';
import { useRememberedCount } from '@/lib/use-remembered-count';
import { formatNumber } from '@/utils';

import { filterRanked, knownGroup } from './filter';

export type { RankedMouse } from '@/lib/rankings';

const COLUMNS: { key: RankBy; label: string }[] = [
  { key: 'points', label: 'Points' },
  { key: 'gold', label: 'Gold' },
  { key: 'wisdom', label: 'Wisdom' },
];

/** Rows rendered at a time. All 1,300 at once is a heavy page on a phone, and slow to re-sort. */
const PAGE_SIZE = 100;

type RankingsData = { mice: PackedMice; groupImages: Record<string, string> };

function isRankBy(value: string | null): value is RankBy {
  return value === 'points' || value === 'gold' || value === 'wisdom';
}

export function RankingsTableFromUrl(data: RankingsData) {
  const params = useSearchParams();
  const by = params.get('by');
  return (
    <RankingsTable
      {...data}
      initialBy={isRankBy(by) ? by : 'points'}
      initialGroup={params.get('group') ?? ''}
      initialQuery={params.get('q') ?? ''}
      focus={params.get('mouse')}
      syncUrl
    />
  );
}

export function RankingsTable({
  mice: packed,
  groupImages,
  initialBy,
  initialGroup,
  initialQuery = '',
  focus,
  syncUrl,
}: RankingsData & {
  initialBy: RankBy;
  initialGroup: string;
  /** The name filter from a shared link. */
  initialQuery?: string;
  /** The mouse a mouse page linked here for, to highlight and scroll to. */
  focus?: string | null;
  /** Off for the prerendered fallback, which mustn't rewrite a link it couldn't read. */
  syncUrl: boolean;
}) {
  const pathname = usePathname();
  const mice = useMemo(() => unpackMice(packed), [packed]);
  const [by, setBy] = useState<RankBy>(initialBy);
  // A link can name a group that isn't here (an old name, a typing mistake). That shows every group.
  const [group, setGroup] = useState(() => knownGroup(mice, initialGroup));
  const [query, setQuery] = useState(initialQuery);
  // Kept across a visit to a mouse's page and Back, so the list is still long enough to return to the same row.
  const [limit, setLimit] = useRememberedCount(
    syncUrl ? `rankings|${by}|${group}|${query.trim().toLowerCase()}` : null,
    PAGE_SIZE,
  );
  const moreRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // The name filter goes in the address like the sort and group, so a filtered list can be shared. Written after a
  // pause and without the router, so typing doesn't navigate on every keystroke.
  useEffect(() => {
    if (!syncUrl) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      if (query.trim()) params.set('q', query.trim());
      else params.delete('q');
      const next = params.toString();
      if (next === window.location.search.slice(1)) return;
      window.history.replaceState(null, '', `${next ? `?${next}` : window.location.pathname}${window.location.hash}`);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, syncUrl]);

  const groups = useMemo(
    () =>
      [...new Set(mice.map((mouse) => mouse.group))]
        .sort()
        .map((name) => ({ value: name, name, image: groupImages[name] })),
    [mice, groupImages],
  );

  // Ranks are over every mouse, so filtering by group keeps each mouse's overall rank.
  const ranked = useMemo(() => rankMice(mice, by), [mice, by]);

  const rows = useMemo(() => filterRanked(ranked, group, query), [ranked, group, query]);

  // Render far enough down to reach the mouse a mouse page linked here for, with some rows below it to centre it.
  const focusIndex = focus ? rows.findIndex(({ mouse }) => mouse.slug === focus) : -1;
  const shown = rows.slice(0, Math.max(limit, focusIndex + 1 + PAGE_SIZE / 4));
  const remaining = rows.length - shown.length;

  // Load the next page as the end of the list comes near. The observer is made again after each page, so a
  // tall screen that can still see the end keeps loading until it can't.
  useEffect(() => {
    const button = moreRef.current;
    if (!button || remaining === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setLimit(shown.length + PAGE_SIZE);
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(button);
    return () => observer.disconnect();
  }, [shown.length, remaining, setLimit]);

  // A mouse page links here with ?mouse=. Highlight that row, and bring it into view once the order is
  // right and the router has finished its own scrolling for the navigation.
  const highlight = focus ?? null;
  useEffect(() => {
    if (!focus) return;
    // Instant: the row can be tens of thousands of pixels down, too far to animate.
    const scroll = () => document.getElementById(focus)?.scrollIntoView({ block: 'center', behavior: 'instant' });
    // Again a moment later, in case the router's scroll lands after the first.
    const timers = [setTimeout(scroll, 50), setTimeout(scroll, 400)];
    return () => timers.forEach(clearTimeout);
  }, [focus, by, group]);

  const update = (nextBy: RankBy, nextGroup: string) => {
    setBy(nextBy);
    setGroup(nextGroup);
    setLimit(PAGE_SIZE);
    if (!syncUrl) return;
    const params = new URLSearchParams(window.location.search);
    params.set('by', nextBy);
    if (nextGroup) params.set('group', nextGroup);
    else params.delete('group');
    window.history.replaceState(null, '', `${pathname}?${params.toString()}${window.location.hash}`);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800" role="group" aria-label="Rank by">
          {COLUMNS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={by === key}
              onClick={() => update(key, group)}
              className={clsx(
                'rounded-md px-3 py-1 text-sm font-medium transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500',
                by === key
                  ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-950 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div ref={searchRef} className="w-full sm:w-56">
            <SearchField
              type="search"
              aria-label="Search mice by name"
              placeholder="Search mice by name"
              autoComplete="off"
              value={query}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                setQuery(event.target.value);
                setLimit(PAGE_SIZE);
              }}
            />
          </div>
          <div className="w-full sm:w-72">
            <ItemPicker
              label="Group"
              hideLabel
              options={groups}
              value={group}
              onChange={(value) => update(by, value)}
              placeholder="All groups"
              clearable
              clearLabel="All groups"
            />
          </div>
        </div>
      </div>

      <div className={`mt-4 overflow-x-auto ${HEADLINE_PANEL}`}>
        {/* Fixed column widths: more rows load as the page scrolls, and with widths taken from the content a longer
            name further down would re-flow every row already on screen. */}
        <table className="w-full table-fixed text-sm">
          <thead className="text-left text-xs text-zinc-600 dark:text-zinc-400">
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              <th scope="col" className="w-16 px-3 py-2 text-right font-medium">
                Rank
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Mouse
              </th>
              {COLUMNS.map(({ key, label }) => (
                <th
                  scope="col"
                  key={key}
                  aria-sort={by === key ? 'descending' : undefined}
                  className={clsx(
                    'w-24 px-3 py-2 text-right font-medium sm:w-32',
                    by === key ? 'text-zinc-950 dark:text-white' : 'hidden sm:table-cell',
                  )}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {shown.map(({ mouse, rank }) => (
              <tr
                key={mouse.slug}
                id={mouse.slug}
                aria-current={highlight === mouse.slug ? 'true' : undefined}
                className={clsx(
                  'scroll-mt-24',
                  highlight === mouse.slug &&
                    'bg-pink-50 outline-2 -outline-offset-2 outline-(--plum) dark:bg-pink-950/40',
                )}
              >
                <td className="px-3 py-1.5 text-right text-zinc-600 tabular-nums dark:text-zinc-400">
                  {formatNumber(rank)}
                </td>
                <td className="px-3 py-1.5">
                  <Link
                    href={`/mice/${mouse.slug}`}
                    className="inline-flex items-center gap-2 font-medium text-zinc-900 hover:text-pink-700 dark:text-zinc-100 dark:hover:text-pink-300"
                  >
                    <GameImage src={mouseImageUrl(mouse.slug)} width={24} height={24} className="size-6 shrink-0" />
                    {mouse.name}
                  </Link>
                  <span className="block pl-8 text-xs text-zinc-600 dark:text-zinc-400">
                    {/* Filtered to a group, its name on every row says nothing; the subgroup does. */}
                    {group ? mouse.subgroup || mouse.group : mouse.group}
                  </span>
                </td>
                {COLUMNS.map(({ key }) => (
                  <td
                    key={key}
                    className={clsx(
                      'px-3 py-1.5 text-right tabular-nums',
                      by === key
                        ? 'font-semibold text-zinc-950 dark:text-white'
                        : 'hidden text-zinc-600 sm:table-cell dark:text-zinc-400',
                    )}
                  >
                    {formatNumber(mouse[key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
            No mice match "{query.trim()}"{group ? ` in ${group}` : ''}.{' '}
            <button
              type="button"
              onClick={() => {
                setQuery('');
                // A group is part of why nothing matched, so it goes too.
                if (group) update(by, '');
                else setLimit(PAGE_SIZE);
                // The button goes with the message, so put the keyboard back in the field it clears.
                searchRef.current?.querySelector('input')?.focus();
              }}
              className="font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
            >
              {group ? 'Clear the search and group' : 'Clear the search'}
            </button>
          </p>
        )}
      </div>
      {/* Always there, so a screen reader hears the count change as the list is filtered. */}
      <p role="status" className="sr-only">
        {query.trim() || group ? `${formatNumber(rows.length)} ${rows.length === 1 ? 'mouse' : 'mice'}` : ''}
      </p>
      {remaining > 0 && (
        <button
          ref={moreRef}
          type="button"
          onClick={() => setLimit(shown.length + PAGE_SIZE)}
          className="mt-3 w-full rounded-2xl px-3 py-2 text-sm font-medium text-zinc-700 ring-1 ring-zinc-200 hover:text-zinc-950 hover:ring-zinc-300 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:text-zinc-300 dark:ring-zinc-800 dark:hover:text-white dark:hover:ring-zinc-700"
        >
          Show {formatNumber(Math.min(PAGE_SIZE, remaining))} more of {formatNumber(remaining)}
        </button>
      )}
    </div>
  );
}
