'use client';

import { useNotes } from '@/lib/field-notes';
import { PowerTypeName, PowerTypeSet } from '@/components/power-type';
import {
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Dialog,
  DialogBackdrop,
  DialogPanel,
} from '@headlessui/react';
import { ArrowUpRightIcon, ArrowRightIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { PageIcon } from '@/components/page-header';
import { pageIconFor, pageIcons } from '@/components/page-icons';
import { fieldTools } from '@/components/field-guide/tools';
import theme from '@/components/field-guide/theme.module.css';
import styles from './search-dialog.module.css';
import { ColorScaleBadge } from '@/components/color-scale-badge';
import { formatAttractionRate } from '@/lib/attraction';
import { GameImage } from '@/components/game-image';
import { POWER_TYPES, POWER_TYPE_CHIP, powerTypeSetLabel } from '@/lib/power-types';
import {
  getStaticSearchRecords,
  loadGameItemRecords,
  loadMouseRecords,
  searchRecords,
  type SearchGroup,
  type SearchKind,
  type SearchRecord,
} from '@/lib/search';

const kindIcons = {
  page: pageIcons['/'],
  guide: pageIcons['/guides'],
  extension: pageIcons['/extensions'],
  tool: pageIcons['/tools'],
  spreadsheet: pageIcons['/spreadsheets'],
  userscript: pageIcons['/userscripts'],
  title: pageIcons['/titles'],
  location: pageIcons['/locations'],
  group: pageIcons['/mice'],
  item: pageIcons['/items'],
  mouse: pageIcons['/mice'],
} satisfies Record<SearchKind, (typeof pageIcons)[keyof typeof pageIcons]>;

/**
 * A result's picture, or its kind's icon when it has none. `whenSeen` holds the picture back until the row is on
 * screen: the list has up to 40 rows and changes with every word typed, and a browser's own lazy loading reaches far
 * enough down a scrolling list to fetch them all.
 */
function ResultIcon({ record, whenSeen = false }: { record: SearchRecord; whenSeen?: boolean }) {
  const [seen, setSeen] = useState(!whenSeen);
  const holder = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (seen || !holder.current) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setSeen(true),
      { rootMargin: '150px' },
    );
    observer.observe(holder.current);
    return () => observer.disconnect();
  }, [seen]);
  const icon = <PageIcon small {...(pageIconFor(record.href) ?? kindIcons[record.kind])} />;
  if (!record.image) return icon;
  if (!seen) return <span ref={holder}>{icon}</span>;
  return (
    <GameImage
      src={record.image}
      className={`size-8 shrink-0 object-cover ring-1 ring-zinc-950/5 dark:ring-white/10 ${record.kind === 'mouse' ? '' : 'rounded-md'}`}
      fallback={icon}
    />
  );
}

/**
 * Most mice are weak to every power type but one or two. Eight chips say less than
 * "All but Rift", so name the exceptions instead when there are only a few.
 */
function weakToSummary(weakTo: string[]): React.ReactNode | null {
  const missing = POWER_TYPES.filter((type) => !weakTo.includes(type));
  if (missing.length > 2) return null;
  return <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{powerTypeSetLabel(weakTo)}</span>;
}

/**
 * The weakness row only earns its line when it says something the minluck rows don't.
 * For most mice the weakest-to types are exactly one minluck row ("All but Rift").
 */
function weaknessAddsInfo(weakTo: string[], minluckLabels: string[]): boolean {
  return weakTo.length > 0 && !minluckLabels.includes(powerTypeSetLabel(weakTo));
}

/** The best record when the query names it exactly ("zombie" → Zombie Mouse), for Enter to open. */
function exactMatch(records: SearchRecord[], query: string): SearchRecord | undefined {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return undefined;
  const top = records[0];
  if (!top) return undefined;
  const title = top.title.toLowerCase();
  return title === wanted || title === `${wanted} mouse` ? top : undefined;
}

/** The search index stores hunt counts but not the source of each row. */
function rateSource(hunts?: number | null): string {
  if (!hunts) return 'Hunt count unavailable';
  return `From ${new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(hunts)} hunts`;
}

function useDebouncedValue<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(handle);
  }, [value, delay]);
  return debounced;
}

export function SearchDialog({
  open,
  initialQuery = '',
  onClose,
}: {
  open: boolean;
  initialQuery?: string;
  /** Called with what was typed when dismissed, or with "" once a result was chosen. */
  onClose: (query: string) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(open ? initialQuery : '');
  const [lazyRecords, setLazyRecords] = useState<SearchRecord[]>([]);
  // False until the mouse and item indexes have arrived (or failed), the first time search opens.
  const [indexSettled, setIndexSettled] = useState(false);
  // One of the lists didn't arrive, so what's shown is missing its mice or its items.
  const [indexIncomplete, setIndexIncomplete] = useState(false);
  const pausedQuery = useDebouncedValue(query, 120);
  // An emptied field is an empty search straight away. Waiting out the pause left the last "No results" on show
  // under an empty field as the palette closed.
  const debouncedQuery = query.trim() === '' ? '' : pausedQuery;

  // Pull in the (large) mouse and item indexes the first time search is opened.
  // allSettled, not all: if one index fails to load, keep the one that did —
  // search falls back to the static records only for the half that's missing.
  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.allSettled([loadMouseRecords(), loadGameItemRecords()]).then((results) => {
      if (!active) return;
      const loaded = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
      if (loaded.length > 0) setLazyRecords(loaded);
      setIndexIncomplete(results.some((result) => result.status === 'rejected'));
      setIndexSettled(true);
    });
    return () => {
      active = false;
    };
  }, [open]);

  // Opened from the phone menu, the menu closes in the same moment and hands focus back to its own button, taking
  // it from this field. Claim it back once that has happened, unless the visitor has already moved on inside.
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    const claim = () => {
      const input = inputRef.current;
      if (input && !input.closest('[role="dialog"]')?.contains(document.activeElement)) input.focus();
    };
    const frame = requestAnimationFrame(claim);
    const timer = setTimeout(claim, 350);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [open]);

  // Start from whatever was typed before opening; reset when dismissed.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setQuery(open ? initialQuery : '');
  }

  // Keystrokes held while the palette was still loading arrive as a longer initialQuery.
  const [lastInitialQuery, setLastInitialQuery] = useState(initialQuery);
  if (initialQuery !== lastInitialQuery) {
    setLastInitialQuery(initialQuery);
    if (open) setQuery(initialQuery);
  }

  const notes = useNotes();
  const pathname = usePathname();
  const shortcuts = useMemo(() => {
    const recent = notes.recent.filter((page) => page.href !== pathname).slice(0, 5);
    return [
      { group: 'Saved setups', links: notes.setups },
      { group: 'Recent pages', links: recent },
    ].map(({ group, links }) => ({
      group,
      items: links.map((page, index): SearchRecord => ({
        id: group + index,
        title: page.name,
        kind: 'page',
        group: 'Pages',
        href: page.href,
        subtitle: 'location' in page ? String(page.location) : undefined,
        keywords: page.name,
      })),
    }));
  }, [notes, pathname]);
  const records = useMemo(
    () => [...getStaticSearchRecords(), ...lazyRecords, ...shortcuts[0].items],
    [lazyRecords, shortcuts],
  );

  const results = useMemo(() => searchRecords(records, debouncedQuery), [records, debouncedQuery]);

  // When the best match is a mouse, answer in place: minluck, where to hunt, weaknesses.
  const answer = results[0]?.mouse ? results[0] : null;

  // Groups appear in the order of their best match, so "beginner guide" leads with guides.
  const grouped = useMemo(() => {
    const byGroup = new Map<SearchGroup, SearchRecord[]>();
    for (const record of results) {
      if (record === answer) continue;
      const list = byGroup.get(record.group) ?? [];
      list.push(record);
      byGroup.set(record.group, list);
    }
    // The answer's siblings (other zombies after Zombie Mouse) read best straight after it.
    return [...byGroup.entries()].sort(([a], [b]) => Number(b === answer?.group) - Number(a === answer?.group));
  }, [results, answer]);

  const quickLinks = useMemo(() => {
    const pages = getStaticSearchRecords();
    return fieldTools.flatMap((tool) => {
      const record = pages.find((entry) => entry.href === tool.href);
      return record ? [{ ...record, title: tool.name, subtitle: tool.detail }] : [];
    });
  }, []);

  // Dismissing hands the text back to the field it came from; choosing a result spends it.
  const dismiss = () => onClose(query);
  const finish = () => onClose('');

  function handleSelect(record: SearchRecord | null) {
    if (!record) return;
    finish();
    if (record.href.startsWith('/catch-rate-estimator?') && window.location.pathname === '/catch-rate-estimator') {
      // This calculator reads its initial conditions on mount and then edits its own URL.
      window.location.assign(record.href);
    } else if (record.external) {
      window.open(record.href, '_blank', 'noopener,noreferrer');
    } else {
      router.push(record.href);
    }
  }

  const trimmed = debouncedQuery.trim();

  return (
    <Dialog open={open} onClose={dismiss} aria-label="Search" className={`relative z-50 ${theme.theme}`}>
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-[#0b211b]/55 backdrop-blur-xs transition-opacity data-closed:opacity-0 data-enter:duration-200 data-enter:ease-out data-leave:duration-150 data-leave:ease-in dark:bg-black/60"
      />

      <div className={styles.viewport}>
        <DialogPanel
          transition
          className={`${styles.panel} transition data-closed:scale-95 data-closed:opacity-0 data-enter:duration-200 data-leave:duration-150`}
        >
          <Combobox<SearchRecord> immediate onChange={handleSelect}>
            <div className={styles.field}>
              <MagnifyingGlassIcon className="size-5 shrink-0 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
              <ComboboxInput
                ref={inputRef}
                autoFocus
                aria-label="Search mice, items, locations, guides, and tools"
                className="min-w-0 flex-1 bg-transparent text-base outline-none"
                placeholder="Search mice, items, guides…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  // The combobox would spend the first Escape closing its option list; close the palette instead.
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    dismiss();
                    return;
                  }
                  if (event.key !== 'Enter') return;
                  // The options trail typing by a debounce. Until they catch up, the highlighted
                  // option belongs to the previous query, so only an exact match for what's
                  // typed now may open; otherwise wait for the list to update.
                  const stale = query !== debouncedQuery;
                  if (stale || !event.currentTarget.getAttribute('aria-activedescendant')) {
                    // Enter with nothing highlighted opens an exact match ("zombie" → Zombie Mouse) straight away.
                    const match = exactMatch(searchRecords(records, query), query);
                    if (match || stale) event.preventDefault();
                    if (match) handleSelect(match);
                  }
                }}
                displayValue={() => query}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  className="min-h-10 rounded-md px-1 text-sm font-medium"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={dismiss}
                aria-label="Close search"
                className="-mr-1.5 flex size-9 shrink-0 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <XMarkIcon className="size-5" aria-hidden="true" />
              </button>
            </div>

            {trimmed.length > 0 && !indexSettled && (
              <p
                role="status"
                className="border-b border-zinc-200 px-4 py-2 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400"
              >
                Loading mice and items…
              </p>
            )}

            {indexIncomplete && (
              <p
                role="alert"
                className="border-b border-zinc-200 px-4 py-2 text-xs text-zinc-700 dark:border-zinc-800 dark:text-zinc-300"
              >
                Some results couldn’t load. Reload the page to search all mice and items.
              </p>
            )}

            {/* Always there, so a screen reader hears how the results change with each search. */}
            <p role="status" className="sr-only">
              {trimmed.length > 0 && indexSettled
                ? results.length === 0
                  ? `No results for ${trimmed}.`
                  : `${results.length} ${results.length === 1 ? 'result' : 'results'}.`
                : ''}
            </p>

            {trimmed.length > 0 && indexSettled && results.length === 0 && (
              <div className="px-4 py-10 text-center text-sm text-zinc-600 dark:text-zinc-400">
                <p className="wrap-anywhere">No results for “{trimmed}”.</p>
                <p className="mt-1">
                  Browse{' '}
                  <Link
                    href="/mice"
                    prefetch={false}
                    onClick={finish}
                    className="font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:decoration-current dark:text-pink-400 dark:decoration-pink-400/40"
                  >
                    all mice
                  </Link>{' '}
                  and{' '}
                  <Link
                    href="/items"
                    prefetch={false}
                    onClick={finish}
                    className="font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:decoration-current dark:text-pink-400 dark:decoration-pink-400/40"
                  >
                    all items
                  </Link>
                  , or{' '}
                  <a
                    href={`https://mhwiki.hitgrab.com/wiki/index.php?search=${encodeURIComponent(trimmed)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:decoration-current dark:text-pink-400 dark:decoration-pink-400/40"
                  >
                    search MHWiki
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  .
                </p>
              </div>
            )}

            {(trimmed.length > 0 || results.length > 0) && (
              <ComboboxOptions
                static
                // The dialog already traps focus; a modal list would also make the close button inert.
                modal={false}
                // Kept in the page with no results so the input's aria-controls still points at a list.
                className={results.length > 0 ? styles.list : 'hidden'}
              >
                {answer?.mouse && (
                  <ComboboxOption value={answer} className={styles.answer}>
                    <div className="flex items-start gap-3">
                      {answer.image && (
                        <GameImage
                          src={answer.image.replace(/\/thumbnail\/(.+)\.png$/, '/card/$1.webp')}
                          className="size-14 shrink-0 rounded-md bg-white object-contain"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className={styles.answerTitle}>{answer.title}</span>
                          <ArrowRightIcon width={20} className="shrink-0" />
                        </div>
                        {answer.subtitle && (
                          <div className="truncate text-xs text-zinc-600 dark:text-zinc-400">{answer.subtitle}</div>
                        )}
                      </div>
                    </div>

                    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-zinc-600 dark:text-zinc-400">Minluck</dt>
                        <dd className="mt-1 space-y-1">
                          {answer.mouse.minlucks.length === 0 ? (
                            <span className="text-zinc-600 dark:text-zinc-400">No data</span>
                          ) : (
                            answer.mouse.minlucks.slice(0, 3).map((row) => (
                              <div key={row.value} className="flex items-center gap-2">
                                <ColorScaleBadge value={row.value} />
                                <span className="text-zinc-800 dark:text-zinc-200">
                                  <PowerTypeSet types={row.types} />
                                </span>
                              </div>
                            ))
                          )}
                        </dd>
                      </div>
                      {answer.mouse.best && (
                        <div>
                          <dt className="text-xs text-zinc-600 dark:text-zinc-400">Best attraction</dt>
                          <dd className="mt-1 text-zinc-800 dark:text-zinc-200">
                            <span className="font-semibold text-zinc-900 tabular-nums dark:text-white">
                              {formatAttractionRate(answer.mouse.best.rate)}
                            </span>{' '}
                            with {answer.mouse.best.cheese}
                            {answer.mouse.best.charm && ` and ${answer.mouse.best.charm}`}
                            <span className="block text-zinc-600 dark:text-zinc-400">
                              {answer.mouse.best.location}
                              {answer.mouse.best.stage ? ` (${answer.mouse.best.stage})` : ''}
                            </span>
                            <span className="mt-0.5 block text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                              {rateSource(answer.mouse.best.hunts)}
                            </span>
                          </dd>
                        </div>
                      )}
                    </dl>

                    {weaknessAddsInfo(
                      answer.mouse.weakTo,
                      answer.mouse.minlucks.map((row) => row.label),
                    ) && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-zinc-600 dark:text-zinc-400">Weakness</span>
                        {weakToSummary(answer.mouse.weakTo) ??
                          answer.mouse.weakTo.map((type) => (
                            <span
                              key={type}
                              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${POWER_TYPE_CHIP[type] ?? ''}`}
                            >
                              <PowerTypeName type={type} />
                            </span>
                          ))}
                      </div>
                    )}
                  </ComboboxOption>
                )}
                {grouped.map(([group, items]) => (
                  <div key={group} className="mb-1">
                    <div className={styles.group}>{group}</div>
                    {items.map((record, index) => (
                      <ComboboxOption key={record.id} value={record} className={styles.row}>
                        {/* The first rows of a group are on screen or nearly, so they don't wait to be seen. */}
                        <ResultIcon record={record} whenSeen={index >= 6} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                              {record.title}
                            </span>
                            {record.external && (
                              <ArrowUpRightIcon className="size-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                            )}
                          </span>
                          {record.subtitle && (
                            <span className="block truncate text-xs text-zinc-600 dark:text-zinc-400">
                              {record.subtitle}
                            </span>
                          )}
                          {/* On phones the badge (e.g. minluck) sits under the title instead of beside it. */}
                          {record.badge && (
                            <span className="mt-1 inline-block rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700 tabular-nums sm:hidden dark:bg-zinc-800 dark:text-zinc-300">
                              {record.badge}
                            </span>
                          )}
                        </span>
                        {record.badge && (
                          <span className="hidden shrink-0 rounded-md bg-zinc-100 px-2 py-1 text-[11px] font-medium text-zinc-700 tabular-nums sm:block dark:bg-zinc-800 dark:text-zinc-300">
                            {record.badge}
                          </span>
                        )}
                      </ComboboxOption>
                    ))}
                  </div>
                ))}
              </ComboboxOptions>
            )}

            {trimmed.length === 0 && (
              <ComboboxOptions static modal={false} className={styles.list}>
                {shortcuts.map(
                  ({ group, items }) =>
                    items.length > 0 && (
                      <div key={group}>
                        <div className={styles.group}>{group}</div>
                        {items.map((record) => (
                          <ComboboxOption key={record.id} value={record} className={styles.row}>
                            <ResultIcon record={record} />
                            <strong className="min-w-0 flex-1 text-sm font-semibold wrap-anywhere">
                              {record.title}
                            </strong>
                            <span className="text-xs text-(--muted)">{record.subtitle}</span>
                            <ArrowRightIcon width={16} />
                          </ComboboxOption>
                        ))}
                      </div>
                    ),
                )}
                {shortcuts.some((section) => section.items.length > 0) && <div className={styles.group}>Tools</div>}
                {quickLinks.map((record) => (
                  <ComboboxOption key={record.id} value={record} className={styles.row}>
                    <ResultIcon record={record} />
                    <span className="flex-1 text-sm">
                      <strong className="font-semibold">{record.title}</strong>
                      <span className="block text-[var(--muted)]">{record.subtitle}</span>
                    </span>
                    <ArrowRightIcon width={18} />
                  </ComboboxOption>
                ))}
              </ComboboxOptions>
            )}
          </Combobox>
          <div className={styles.shortcuts} aria-hidden="true">
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> Move
            </span>
            <span>
              <kbd>Enter</kbd> Open
            </span>
            <span>
              <kbd>Esc</kbd> Close
            </span>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
