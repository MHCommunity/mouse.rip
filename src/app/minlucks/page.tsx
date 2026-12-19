'use client';

import { PowerTypeName, PowerTypeSet } from '@/components/power-type';
import { usePathname, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@/components/site-link';
import clsx from 'clsx';

import { ColorScaleBadge, MinluckLegend } from '@/components/color-scale-badge';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { luckIcon } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { useRememberedCount } from '@/lib/use-remembered-count';
import { formatNumber } from '@/utils';
import { GameImage } from '@/components/game-image';
import { SearchField } from '@/components/field-guide/search-field';

import { SlimMouse } from '@/types';

import { loadMouseIndex } from '@/lib/client-index';
import { mouseImageUrl } from '@/lib/image-urls';
import { POWER_TYPES, POWER_TYPE_CHIP, powerTypeLabel } from '@/lib/power-types';

type MinluckKey = keyof NonNullable<SlimMouse['minlucks']>;

function minluckFor(mouse: SlimMouse, type: string): number | null {
  const value = mouse.minlucks?.[type as MinluckKey];
  return typeof value === 'number' && value > 0 ? value : null;
}

/** Groups a mouse's minlucks by value, lowest first. */
function minlucksByValue(mouse: SlimMouse) {
  const byValue = new Map<number, string[]>();
  for (const type of POWER_TYPES) {
    const value = minluckFor(mouse, type);
    if (value === null) continue;
    byValue.set(value, [...(byValue.get(value) ?? []), type]);
  }
  return [...byValue.entries()].sort(([a], [b]) => a - b).map(([value, types]) => ({ value, types }));
}

/** Rows rendered at first and per "Show more"; the full list is over 1,300 mice. */
const PAGE_SIZE = 100;

function useDebouncedValue<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debounced;
}

function MouseRow({ mouse, power }: { mouse: SlimMouse; power: string | null }) {
  const rows = power ? [{ value: minluckFor(mouse, power) ?? 0, types: [power] }] : minlucksByValue(mouse);

  return (
    <li className="flex items-center gap-3 border-b border-zinc-100 py-2.5 [contain-intrinsic-size:auto_72px] [content-visibility:auto] last:border-b-0 dark:border-zinc-800">
      <GameImage src={mouseImageUrl(mouse.type)} width={48} height={48} className="size-12 shrink-0" />
      <div className="min-w-0 flex-1">
        <Link
          href={`/mice/${mouse.type.replaceAll('_', '-')}`}
          className="font-medium text-zinc-900 hover:text-pink-700 dark:text-zinc-100 dark:hover:text-pink-300"
        >
          {mouse.name}
        </Link>
        {(mouse.group || mouse.subgroup) && (
          <div className="mt-0.5 text-sm text-pretty text-zinc-600 dark:text-zinc-400">
            {mouse.group}
            {mouse.subgroup && ` (${mouse.subgroup})`}
          </div>
        )}
      </div>
      <dl className="flex max-w-[60%] min-w-0 flex-col items-end gap-1">
        {rows.length === 0 ? (
          <dd className="text-sm text-zinc-600 dark:text-zinc-400">No data</dd>
        ) : (
          rows.map((row) => (
            <div key={row.value} className="flex items-center gap-2">
              <dt className="text-right text-sm text-pretty text-zinc-700 dark:text-zinc-300">
                <PowerTypeSet types={row.types} />
              </dt>
              <dd>
                <ColorScaleBadge value={row.value} />
              </dd>
            </div>
          ))
        )}
      </dl>
    </li>
  );
}

export default function MinLucksPage() {
  // MinLucks reads ?q= and ?power= with useSearchParams, which needs a Suspense
  // boundary so the header can still be prerendered.
  return (
    <div>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Minlucks' }]} />
      <PageHeader
        title="Minlucks"
        description="Minluck is the least luck you need to guarantee a catch if you attract the mouse. It varies by power type."
        {...luckIcon}
      />
      {/* Until the link's filters are readable, show the page unfiltered rather than nothing. */}
      <Suspense fallback={<MinLucks initialQuery="" initialPower={null} syncUrl={false} />}>
        <MinLucksFromUrl />
      </Suspense>
    </div>
  );
}

function MinLucksFromUrl() {
  const searchParams = useSearchParams();
  const param = searchParams.get('power');
  return (
    <MinLucks
      initialQuery={searchParams.get('q') ?? ''}
      initialPower={param && (POWER_TYPES as readonly string[]).includes(param) ? param : null}
      syncUrl
    />
  );
}

function MinLucks({
  initialQuery,
  initialPower,
  syncUrl,
}: {
  initialQuery: string;
  initialPower: string | null;
  /** Off for the prerendered fallback, which mustn't rewrite a link it couldn't read. */
  syncUrl: boolean;
}) {
  const pathname = usePathname();
  const [mice, setMice] = useState<SlimMouse[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [filter, setFilter] = useState(initialQuery);
  const [power, setPower] = useState<string | null>(initialPower);
  // Kept across a visit to a mouse's page and Back, so the list is still long enough to return to the same row.
  const [shown, setShown] = useRememberedCount(
    syncUrl ? `minlucks|${filter.trim().toLowerCase()}|${power ?? ''}` : null,
    PAGE_SIZE,
    mice !== null || loadFailed,
  );
  // Where to move focus after "Show more", so keyboard users land on the new rows.
  const pendingFocus = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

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

  useEffect(() => {
    let alive = true;
    loadMouseIndex()
      .then((loaded) => alive && setMice(loaded))
      .catch(() => alive && setLoadFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  const debouncedFilter = useDebouncedValue(filter, 200);

  // A new filter starts from the top of its results again.
  const filterKey = `${debouncedFilter}|${power}`;
  const [lastFilterKey, setLastFilterKey] = useState(filterKey);
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey);
    setShown(PAGE_SIZE);
  }

  useEffect(() => {
    const index = pendingFocus.current;
    if (index === null) return;
    pendingFocus.current = null;
    listRef.current?.children[index]?.querySelector<HTMLElement>('a')?.focus();
  }, [shown]);

  // Keep the URL shareable without adding history entries per keystroke.
  useEffect(() => {
    if (!syncUrl) return;
    const params = new URLSearchParams();
    if (debouncedFilter.trim()) params.set('q', debouncedFilter.trim());
    if (power) params.set('power', power);
    const query = params.toString();
    // Written straight to the address bar: router.replace would ask the server for the page again on every change.
    window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
  }, [debouncedFilter, power, pathname, syncUrl]);

  const filteredMice = useMemo(() => {
    if (!mice) return [];
    const f = debouncedFilter.trim().toLowerCase();
    let result = mice;
    if (f) {
      result = result.filter(
        (mouse) =>
          mouse.name.toLowerCase().includes(f) ||
          mouse.group?.toLowerCase().includes(f) ||
          mouse.subgroup?.toLowerCase().includes(f),
      );
    }
    if (power) {
      result = result
        .filter((mouse) => minluckFor(mouse, power) !== null)
        .sort((a, b) => (minluckFor(a, power) ?? 0) - (minluckFor(b, power) ?? 0));
    }
    return result;
  }, [mice, debouncedFilter, power]);

  return (
    <div>
      <div className="space-y-4">
        <SearchField
          id="minluck-search"
          type="search"
          placeholder="Search mice or groups…"
          ref={inputRef}
          onChange={(e) => setFilter(e.target.value)}
          value={filter}
          aria-label="Search mice or groups"
        />

        <fieldset>
          <legend className="sr-only">Show minlucks for one power type</legend>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={power === null}
              onClick={() => setPower(null)}
              className={clsx(
                'min-h-9 rounded-full px-3.5 text-sm font-medium focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500',
                power === null
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700',
              )}
            >
              All types
            </button>
            {POWER_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={power === type}
                onClick={() => setPower(power === type ? null : type)}
                className={clsx(
                  'min-h-9 rounded-full px-3.5 text-sm font-medium focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500',
                  POWER_TYPE_CHIP[type],
                  power === type
                    ? 'ring-2 ring-zinc-900 dark:ring-white'
                    : 'hover:brightness-95 dark:hover:brightness-110',
                )}
              >
                <PowerTypeName type={type} />
              </button>
            ))}
          </div>
        </fieldset>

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
      <div className="mt-4 min-h-svh">
        {loadFailed ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Couldn't load the mouse list. Reload the page to try again.
          </p>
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
            {power && <> with {powerTypeLabel(power)} minluck</>}.{' '}
            <button
              type="button"
              className="font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 dark:text-pink-300"
              onClick={() => {
                setFilter('');
                setPower(null);
                inputRef.current?.focus();
              }}
            >
              Clear filters
            </button>
          </p>
        ) : (
          <>
            <ul ref={listRef}>
              {filteredMice.slice(0, shown).map((mouse) => (
                <MouseRow key={mouse.id} mouse={mouse} power={power} />
              ))}
            </ul>
            {filteredMice.length > shown && (
              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-zinc-600 tabular-nums dark:text-zinc-400">
                <button
                  type="button"
                  onClick={() => {
                    pendingFocus.current = shown;
                    setShown(shown + PAGE_SIZE);
                  }}
                  className="min-h-9 rounded-md bg-zinc-100 px-3 font-medium text-zinc-800 hover:bg-zinc-200 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  Show {Math.min(PAGE_SIZE, filteredMice.length - shown)} more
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
