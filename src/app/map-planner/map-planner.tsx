'use client';

import { replaceQuery } from '@/lib/replace-query';

import { HEADLINE_PANEL } from '@/components/panel';
import { Textarea } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import clsx from 'clsx';
import { LoadFailed } from '@/components/load-failed';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChevronDownIcon, XMarkIcon } from '@heroicons/react/20/solid';

import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { SectionHeading } from '@/components/section-heading';
import { loadMouseIndex, loadPlannerData, type IndexedMouse } from '@/lib/client-index';
import { locationWithAvailability } from '@/lib/event-locations';
import { mouseImageUrl } from '@/lib/image-urls';
import { useResultFocus } from '@/lib/use-result-focus';
import { useClientIndex } from '@/lib/use-client-index';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { HunterTrapFields, useLazyCatalog } from '@/components/hunter-trap-fields';
import { isCompleteTrap, trapFromQuery, trapToQuery } from '@/lib/hunter-trap';
import { percent } from '@/lib/catch-rate/percent';
import {
  GUARANTEED_RATE,
  MIN_HUNTS,
  fewHunts,
  RATE_FLOOR,
  RATE_CAP,
  buildPlan,
  formatHunts,
  formatRate,
  indexMouseNames,
  initialSetups,
  linkedMouseNames,
  mapHeadings,
  mouseNameKey,
  plannerCatchRates,
  parseMice,
  plainName,
  suggestMouse,
  rankSetups,
  type EstimatorIds,
  type Place,
  type Row,
  type Setup,
  type SortKey,
} from '@/lib/map-plan';
import { formatCount, formatNumber } from '@/utils';
import type { PlannerMapGroups } from '@/lib/upstream-map-match';
import { PlanMapGroups } from './map-groups';

const INITIAL_SETUPS = 20;
const OTHER_SETUPS_PER_MOUSE = 3;
const MAX_CORRECTIONS = 30;

const linkClasses = 'font-medium text-pink-700 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200';

const loadMap = () => Promise.all([loadMouseIndex(), loadPlannerData()]);

export type { EstimatorIds };

/** A catch rate estimator link with this setup's location, stage, cheese, and charm, or none if it can't pick them. */
export function estimatorHref(
  ids: EstimatorIds,
  setup: Pick<Setup, 'location' | 'stage' | 'cheese' | 'charm'>,
  trapQuery = '',
  target?: string,
) {
  const location = ids.locations[setup.location];
  const cheese = ids.cheeses[setup.cheese];
  const charm = setup.charm ? ids.charms[setup.charm] : '';
  if (!location || !cheese || charm === undefined) return undefined;
  const params = new URLSearchParams({ location });
  const split = setup.stage ? ids.stages[setup.location + '|' + setup.stage] : undefined;
  if (setup.stage) params.set('stage', split?.stage ?? setup.stage);
  params.set('cheese', cheese);
  for (const [key, value] of new URLSearchParams(trapQuery)) params.set(key, value);
  if (charm) params.set('charm', charm);
  if (target) params.set('target', target);
  if (split) {
    params.set('base', split.base);
    params.set('keep', '1');
  }
  return '/catch-rate-estimator?' + params;
}

export function MapPlannerFromUrl({
  places,
  estimator,
  mapGroups,
}: {
  places: Record<string, Place>;
  estimator: EstimatorIds;
  mapGroups?: PlannerMapGroups;
}) {
  const searchParams = useSearchParams();
  const sort = searchParams.get('sort');
  const initialMice = (searchParams.get('mice') ?? '')
    .split(',')
    .map((value) => value.trim().slice(0, 60))
    .filter(Boolean);
  // Names the planner didn't recognize, kept so a reload or a shared link still shows what to correct.
  const initialOther = (searchParams.get('other') ?? '')
    .split(',')
    .map((name) => name.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, MAX_CORRECTIONS);
  return (
    <MapPlanner
      places={places}
      estimator={estimator}
      mapGroups={mapGroups}
      initialMice={initialMice}
      initialOther={initialOther}
      initialSort={sort === 'mice' || sort === 'hunts' ? sort : 'best'}
      initialTrap={searchParams.get('trap') ?? ''}
      syncUrl
    />
  );
}

export function MapPlanner({
  places,
  estimator,
  mapGroups = [],
  initialMice = [],
  initialSort = 'best',
  initialOther = [],
  initialTrap = '',
  syncUrl,
}: {
  places: Record<string, Place>;
  estimator: EstimatorIds;
  /** Treasure map groups, to sort the plan's mice the way map solvers do. */
  mapGroups?: PlannerMapGroups;
  /** Mice from a shared ?mice= link. */
  initialMice?: string[];
  initialSort?: SortKey;
  /** Unrecognized names from the same link. */
  initialOther?: string[];
  /** The hunter's trap from the same link, as the catch rate estimator's parameters. */
  initialTrap?: string;
  /** Off for the prerendered fallback, which mustn't rewrite a link it couldn't read. */
  syncUrl: boolean;
}) {
  const { data: loaded, failed: loadFailed, retry } = useClientIndex(loadMap);
  const mice = loaded?.[0];
  const data = loaded?.[1];
  const [sort, setSort] = useState<SortKey>(initialSort);
  const [showAll, setShowAll] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Edits made before the indexes arrive, including clearing the box, take priority over the shared link.
  const [link] = useState({ initialMice, initialOther });
  const linkedText = useMemo(
    () => (mice ? [...linkedMouseNames(link.initialMice, mice), ...link.initialOther].join('\n') : ''),
    [link, mice],
  );
  const [edited, setText] = useState<string>();
  const text = edited ?? linkedText;
  const names = useMemo(() => mice && indexMouseNames(mice), [mice]);
  // A whole map copied from the game has its location headings between the mice.
  const headings = useMemo(() => mapHeadings(Object.keys(places)), [places]);
  const parsed = useMemo(() => names && parseMice(text, names, headings), [text, names, headings]);

  const [trapQuery, setTrapQuery] = useState(initialTrap);
  const trap = useMemo(() => trapFromQuery(trapQuery), [trapQuery]);
  const [wantsCatalog, setWantsCatalog] = useState(false);
  const {
    data: catalog,
    failed: catalogFailed,
    retry: retryCatalog,
  } = useLazyCatalog(wantsCatalog || Boolean(initialTrap));
  const catchRateFor = useMemo(
    () => (catalog && isCompleteTrap(trap) ? plannerCatchRates(catalog, estimator, trap) : undefined),
    [catalog, trap, estimator],
  );

  // Keep links current even if the hunter shares or leaves before the expensive plan has settled.
  useEffect(() => {
    if (!syncUrl || !parsed) return;
    const { matched, unmatched } = parsed;
    const params = new URLSearchParams(window.location.search);
    if (matched.length > 0) params.set('mice', matched.map((mouse) => mouse.id).join(','));
    else params.delete('mice');
    if (unmatched.length > 0) params.set('other', unmatched.join(','));
    else params.delete('other');
    if (sort !== 'best') params.set('sort', sort);
    else params.delete('sort');
    if (trapQuery) params.set('trap', trapQuery);
    else params.delete('trap');
    replaceQuery(params);
  }, [parsed, syncUrl, sort, trapQuery]);

  const settled = useDebouncedValue(parsed, 200);
  const { matched, unmatched } = (edited === undefined || !text.trim() ? parsed : settled) ?? {
    matched: [],
    unmatched: [],
  };

  // Only run the spelling check once per distinct name, up to the number a link can keep.
  const suggestions = useMemo(
    () =>
      new Map(
        [...new Set(unmatched)]
          .slice(0, MAX_CORRECTIONS)
          .map((name) => [name, mice ? suggestMouse(name, mice) : undefined]),
      ),
    [unmatched, mice],
  );
  const applySuggestion = (typed: string, name: string) => {
    setText(
      text
        .split(/([\r\n,;\t]+)/)
        .map((part) => (plainName(part) === typed ? name : part))
        .join(''),
    );
    textRef.current?.focus();
  };

  const plan = useMemo(
    () => (data && matched.length > 0 ? buildPlan(matched, data, catchRateFor) : null),
    [matched, data, catchRateFor],
  );
  const ranked = useMemo(() => (plan ? rankSetups(plan.setups, sort) : []), [plan, sort]);
  // Every mouse appears in the first view, even when its only setups rank low.
  const initial = useMemo(() => initialSetups(ranked, INITIAL_SETUPS), [ranked]);
  const visible = showAll ? ranked : initial;
  const { listRef, focusNext } = useResultFocus<HTMLOListElement>(visible.length, ':scope > li');

  const removeMouse = (mouse: IndexedMouse) => {
    const names = new Set([mouseNameKey(mouse.name), mouseNameKey(mouse.abbreviated_name ?? '')].filter(Boolean));
    setText(
      text
        .split(/[\r\n,;\t]+/)
        .filter((part) => !names.has(mouseNameKey(plainName(part))))
        .join('\n'),
    );
    // The chip and its button are gone now; put the keyboard back in the list they came from.
    textRef.current?.focus();
  };

  return (
    <div className="space-y-10">
      <section aria-labelledby="map-mice-heading" className="max-w-3xl">
        <label
          htmlFor="map-mice"
          id="map-mice-heading"
          className="block text-sm font-medium text-zinc-950 dark:text-white"
        >
          Mice on your map
        </label>
        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
          Separate names with commas or line breaks. “Mouse” is optional.
        </p>
        <Textarea
          ref={textRef}
          id="map-mice"
          rows={6}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setShowAll(false);
          }}
          placeholder={'Glazy\nAbominable Snow\nRelic Hunter'}
          spellCheck={false}
          className="mt-2"
        />

        {!loadFailed && !data && (text.trim() || initialMice.length > 0 || initialOther.length > 0) && (
          <p role="status" className="mt-3 text-sm text-muted-foreground">
            Loading attraction data…
          </p>
        )}
        {loadFailed && (
          <LoadFailed
            className="mt-3 text-sm text-destructive"
            retry={() => {
              retry();
              textRef.current?.focus();
            }}
          >
            The attraction data didn't load.
          </LoadFailed>
        )}

        {matched.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Mice in the plan">
            {matched.map((mouse) => (
              <li key={mouse.id}>
                <span
                  className={`inline-flex items-center gap-1.5 py-0.5 pr-1 pl-1 text-sm text-zinc-800 dark:text-zinc-200 ${HEADLINE_PANEL}`}
                >
                  <GameImage src={mouseImageUrl(mouse.type)} width={20} height={20} className="size-5 shrink-0" />
                  {mouse.name}
                  <button
                    type="button"
                    onClick={() => removeMouse(mouse)}
                    aria-label={`Remove ${mouse.name}`}
                    className="tap-area rounded p-0.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                  >
                    <XMarkIcon className="size-4" aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}

        {/* Always there, so a screen reader hears what the planner made of the list. */}
        <p role="status" className="sr-only">
          {plan
            ? [
                `${formatCount(ranked.length + plan.guaranteed.length + plan.hard.length, 'hunting spot')} for ${formatCount(matched.length, 'mouse', 'mice')}.`,
                plan.blocked.length &&
                  `Your trap can't catch ${formatCount(plan.blocked.length, 'mouse', 'mice')} here.`,
                unmatched.length &&
                  `${unmatched.length} ${unmatched.length === 1 ? "name wasn't" : "names weren't"} recognized.`,
              ]
                .filter(Boolean)
                .join(' ')
            : ''}
        </p>

        {unmatched.length > 0 && (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            Not recognized:{' '}
            {unmatched.map((name, index) => (
              <React.Fragment key={`${name}-${index}`}>
                {index > 0 && ', '}
                <span className="text-zinc-900 dark:text-zinc-100">{name}</span>
                {suggestions.get(name) && (
                  <>
                    {' '}
                    (
                    <button
                      type="button"
                      className="font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 dark:text-pink-300"
                      onClick={() => applySuggestion(name, suggestions.get(name)!.name)}
                    >
                      use {suggestions.get(name)!.name}
                    </button>
                    )
                  </>
                )}
              </React.Fragment>
            ))}
            . Check the spelling on your map.
          </p>
        )}

        <details
          className={`mt-5 ${HEADLINE_PANEL}`}
          open={Boolean(initialTrap) || undefined}
          onToggle={(event) => event.currentTarget.open && setWantsCatalog(true)}
        >
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-zinc-900 hover:text-pink-700 dark:text-zinc-100 dark:hover:text-pink-300">
            Count your catch rates{isCompleteTrap(trap) && catalog ? ' (on)' : ''}
          </summary>
          <div className="space-y-3 border-t border-zinc-100 px-4 pt-3 pb-4 dark:border-zinc-800">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">Rank spots by catch chance per hunt.</p>
            {catalog ? (
              <>
                <HunterTrapFields catalog={catalog} trap={trap} onChange={(next) => setTrapQuery(trapToQuery(next))} />
                {trapQuery && (
                  <button type="button" className={clsx(linkClasses, 'text-sm')} onClick={() => setTrapQuery('')}>
                    Stop counting catch rates
                  </button>
                )}
              </>
            ) : catalogFailed ? (
              <LoadFailed className="text-sm text-destructive" retry={retryCatalog}>
                The catch rate data didn't load.
              </LoadFailed>
            ) : (
              <p role="status" className="text-sm text-muted-foreground">
                Loading catch rate data…
              </p>
            )}
          </div>
        </details>
      </section>

      {plan && (
        <>
          {plan.guaranteed.length > 0 && (
            <section aria-labelledby="guaranteed-heading">
              <SectionHeading id="guaranteed-heading">
                Attracted on {GUARANTEED_RATE}% of hunts or more without bonuses
              </SectionHeading>
              <ul className={`mt-3 divide-y divide-zinc-100 dark:divide-zinc-800 ${HEADLINE_PANEL}`}>
                {plan.guaranteed.map((entry) => (
                  <li key={entry.mouse.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                    <MouseName mouse={entry.mouse} />
                    <span className="text-zinc-600 dark:text-zinc-400">
                      <PlaceName row={entry} places={places} />
                    </span>
                    <ClueLink entry={entry} estimator={estimator} trapQuery={plan.weighted ? trapToQuery(trap) : ''} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {plan.blocked.length > 0 && (
            <section aria-labelledby="blocked-heading">
              <SectionHeading id="blocked-heading">Your trap can’t catch these mice here</SectionHeading>
              <ul className={`mt-3 divide-y divide-zinc-100 dark:divide-zinc-800 ${HEADLINE_PANEL}`}>
                {plan.blocked.map(({ mouse, advice }) => (
                  <li key={mouse.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                    <MouseName mouse={mouse} />
                    <span className="text-(--muted)">{advice}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {ranked.length > 0 && (
            <section aria-labelledby="setups-heading">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <SectionHeading id="setups-heading">Where to hunt</SectionHeading>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    {plan.weighted
                      ? 'Chance to catch any listed mouse per hunt with your trap.'
                      : `${formatCount(ranked.length, 'hunting spot')} ${ranked.length === 1 ? 'attracts' : 'attract'} at least one of your mice on ${RATE_FLOOR}% of hunts or more without bonuses.`}
                  </p>
                  <details className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                    <summary className="cursor-pointer text-sm text-zinc-700 hover:text-pink-700 dark:text-zinc-300 dark:hover:text-pink-300">
                      How to read this
                    </summary>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                      <li>
                        <span className="rounded border border-pink-300 bg-pink-50 px-1 text-pink-900 dark:border-pink-800 dark:bg-pink-950/40 dark:text-pink-100">
                          only here
                        </span>{' '}
                        means no other spot in this plan attracts that mouse.
                      </li>
                      {ranked.length > 1 && (
                        <li>
                          Best overall adds up {plan.weighted ? 'catch' : 'attraction'} chances per hunt, counting at
                          most {RATE_CAP}% per mouse.
                        </li>
                      )}
                      <li>An asterisk marks fewer than {formatNumber(MIN_HUNTS)} attractions.</li>
                      {plan.weighted ? (
                        <>
                          <li>The hunt estimate counts each mouse’s first catch.</li>
                          <li>Mouse odds show the chance of a visit per hunt, then a catch per visit.</li>
                          <li>Spots without estimates are hidden.</li>
                        </>
                      ) : (
                        <>
                          <li>“Per hunt” is your chance to attract any listed mouse.</li>
                          <li>The hunt estimate counts each mouse’s first visit, even if it escapes.</li>
                        </>
                      )}
                    </ul>
                  </details>
                </div>
                {ranked.length > 1 && (
                  <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                    Sort
                    <NativeSelect value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
                      <option value="best">Best overall</option>
                      <option value="mice">Most mice</option>
                      <option value="hunts">Quickest to clear</option>
                    </NativeSelect>
                  </label>
                )}
              </div>

              <ol ref={listRef} className="mt-4 space-y-3">
                {visible.map((setup) => (
                  <SetupCard
                    key={setup.key}
                    setup={setup}
                    places={places}
                    estimator={estimator}
                    rowsByMouse={plan.rowsByMouse}
                    trapQuery={plan.weighted ? trapToQuery(trap) : ''}
                  />
                ))}
              </ol>

              {!showAll && ranked.length > initial.length && (
                <button
                  type="button"
                  onClick={(event) => {
                    // The first view can include extra rows further down the ranking.
                    if (event.detail === 0) focusNext(ranked.findIndex((setup, i) => setup !== initial[i]));
                    setShowAll(true);
                  }}
                  className={clsx(linkClasses, 'mt-4 text-sm')}
                >
                  Show all {formatNumber(ranked.length)} hunting spots
                </button>
              )}
            </section>
          )}

          <PlanMapGroups mice={matched} groups={mapGroups} />

          {(plan.hard.length > 0 || plan.noData.length > 0) && (
            <section aria-labelledby="leftover-heading">
              <SectionHeading id="leftover-heading">Low attraction or limited data</SectionHeading>
              <ul className={`mt-3 divide-y divide-zinc-100 dark:divide-zinc-800 ${HEADLINE_PANEL}`}>
                {plan.hard.map((entry) => (
                  <li key={entry.mouse.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                    <MouseName mouse={entry.mouse} />
                    <span className="text-zinc-600 dark:text-zinc-400">
                      {entry.rate >= GUARANTEED_RATE ? 'Recorded' : `Attracted on ${formatRate(entry.rate)} of hunts`}{' '}
                      at <PlaceName row={entry} places={places} />
                    </span>
                    <ClueLink entry={entry} estimator={estimator} trapQuery={plan.weighted ? trapToQuery(trap) : ''} />
                  </li>
                ))}
                {plan.noData.map((mouse) => (
                  <li key={mouse.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                    <MouseName mouse={mouse} />
                    <span className="text-zinc-600 dark:text-zinc-400">No matching setup in the planner data</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ClueLink({
  entry,
  estimator,
  trapQuery,
}: {
  entry: Row & { mouse: { type: string; name: string } };
  estimator: EstimatorIds;
  trapQuery: string;
}) {
  const href = estimatorHref(estimator, entry, trapQuery, entry.mouse.type);
  return href ? (
    <Link className={linkClasses} href={href}>
      Catch rate<span className="sr-only"> for {entry.mouse.name}</span>
    </Link>
  ) : null;
}

function MouseName({ mouse }: { mouse: { name: string; type: string } }) {
  return (
    <Link
      href={`/mice/${mouse.type.replaceAll('_', '-')}`}
      className="inline-flex items-center gap-2 font-medium text-zinc-900 hover:text-pink-700 dark:text-zinc-100 dark:hover:text-pink-300"
    >
      <GameImage src={mouseImageUrl(mouse.type)} width={24} height={24} className="size-6 shrink-0" />
      {mouse.name}
    </Link>
  );
}

/** "Location (stage) with Cheese", the location linked when it has a page. */
function PlaceName({ row, places }: { row: Row; places: Record<string, Place> }) {
  const place = places[row.location];
  const href = place?.href;
  return (
    <>
      {href ? (
        <Link
          href={href}
          className="font-medium text-zinc-800 hover:text-pink-700 hover:underline dark:text-zinc-200 dark:hover:text-pink-300"
        >
          {place.event ? locationWithAvailability(row.location) : row.location}
        </Link>
      ) : (
        <span className="font-medium text-zinc-800 dark:text-zinc-200">{locationWithAvailability(row.location)}</span>
      )}
      {row.stage && <> ({row.stage})</>} with {row.cheese}
      {row.charm && <> and {row.charm}</>}
      {sampleNote(row.hunts)}
    </>
  );
}

function sampleNote(hunts: number | null) {
  if (!hunts) return ' (sample size unknown)';
  return fewHunts(hunts) ? ` (only ${formatCount(hunts, 'attraction')})` : '';
}

function SetupCard({
  setup,
  places,
  estimator,
  rowsByMouse,
  trapQuery,
}: {
  setup: Setup;
  places: Record<string, Place>;
  estimator: EstimatorIds;
  rowsByMouse: Map<number, Row[]>;
  /** The plan counts the hunter's catch rates. */
  trapQuery: string;
}) {
  const place = places[setup.location];
  const weighted = Boolean(trapQuery);
  const catchRates = estimatorHref(
    estimator,
    setup,
    trapQuery,
    setup.mice.length === 1 ? setup.mice[0].mouse.type : undefined,
  );
  // Name the stage and the charm only when they differ from this setup's.
  const alternatives = setup.alternatives.map((alt) => {
    const bait = alt.charm && alt.charm !== setup.charm ? `${alt.cheese} and ${alt.charm}` : alt.cheese;
    return alt.stage && alt.stage !== setup.stage ? `${alt.stage} with ${bait}` : bait;
  });

  return (
    <li tabIndex={-1} className={HEADLINE_PANEL}>
      <div className="flex gap-3 px-4 pt-4 pb-3">
        {place?.image ? (
          <GameImage src={place.image} width={44} height={44} className="size-11 shrink-0 rounded-md object-cover" />
        ) : (
          <span aria-hidden="true" className="size-11 shrink-0 rounded-md bg-zinc-200 dark:bg-zinc-700" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-white">
              {place?.href ? (
                <Link href={place.href} className="hover:text-pink-700 hover:underline dark:hover:text-pink-300">
                  {place.event ? locationWithAvailability(setup.location) : setup.location}
                </Link>
              ) : (
                locationWithAvailability(setup.location)
              )}
              {setup.stage && <span className="font-normal text-zinc-600 dark:text-zinc-400"> ({setup.stage})</span>}
            </h3>
            <p className="text-sm text-zinc-600 tabular-nums dark:text-zinc-400">
              <span
                className="font-semibold text-zinc-950 dark:text-white"
                title={
                  weighted
                    ? 'Chance of catching any of these mice in one hunt with your trap'
                    : 'Chance of attracting any of these mice in one hunt'
                }
              >
                {formatRate(setup.raw)}
              </span>{' '}
              per hunt, {setup.mice.length} {setup.mice.length === 1 ? 'mouse' : 'mice'},{' '}
              <span
                title={
                  weighted
                    ? 'Average hunts until you catch each of these mice at least once'
                    : 'Average hunts until each of these mice visits at least once, even if it escapes'
                }
              >
                {formatHunts(setup.hunts)}
              </span>
            </p>
          </div>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-sm text-zinc-700 dark:text-zinc-300">
            <p>
              {setup.cheese}
              {setup.charm && (
                <>
                  {' '}
                  and <span className="font-medium text-zinc-950 dark:text-white">{setup.charm}</span>
                </>
              )}
              <span className="text-(--muted)">{sampleNote(setup.mice[0].hunts)}</span>
              {alternatives.length > 0 && (
                <span className="text-zinc-600 dark:text-zinc-400">
                  {' '}
                  (or {alternatives.slice(0, 3).join(', ')}
                  {alternatives.length > 3 && `, and ${alternatives.length - 3} more`})
                </span>
              )}
            </p>
            {catchRates && (
              <Link className="leading-6 source-link" href={catchRates}>
                Catch rates
                <span className="sr-only">
                  {' '}
                  in {setup.location}
                  {setup.stage && ` (${setup.stage})`} with {setup.cheese}
                  {setup.charm && ` and ${setup.charm}`}
                </span>
              </Link>
            )}
          </div>
        </div>
      </div>

      <ul className="flex flex-wrap gap-1.5 px-4 pb-3">
        {setup.mice.map((entry) => (
          <li
            key={entry.mouse.id}
            title={[
              entry.onlyHere ? 'The only location in this plan for this mouse' : '',
              entry.hunts !== null && fewHunts(entry.hunts)
                ? `Only ${formatCount(entry.hunts, 'attraction')} recorded`
                : '',
            ]
              .filter(Boolean)
              .join('. ')}
            className={clsx(
              'inline-flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-1 text-sm ring-1',
              entry.onlyHere
                ? 'bg-pink-50 text-pink-900 ring-pink-300 dark:bg-pink-950/40 dark:text-pink-100 dark:ring-pink-800'
                : 'bg-zinc-50 text-zinc-800 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700',
            )}
          >
            <GameImage src={mouseImageUrl(entry.mouse.type)} width={20} height={20} className="size-5 shrink-0" />
            {entry.mouse.name}
            <span className={clsx('tabular-nums', fewHunts(entry.hunts) && 'italic')}>
              {formatRate(entry.rate)}
              {fewHunts(entry.hunts) && (
                <>
                  <span aria-hidden="true">*</span>
                  <span className="sr-only"> (few attractions recorded)</span>
                </>
              )}
            </span>
            {entry.catchRate !== undefined && (
              <span className="text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                <span className="sr-only">, </span>
                {percent(entry.catchRate * 100)} catch
              </span>
            )}
            {entry.onlyHere && <span className="text-xs font-medium">only here</span>}
          </li>
        ))}
      </ul>

      <details className="group border-t border-zinc-100 dark:border-zinc-800">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 px-4 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white [&::-webkit-details-marker]:hidden">
          <ChevronDownIcon
            className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
          Other places for these mice
        </summary>
        <ul className="space-y-2 px-4 pb-4 text-sm">
          {setup.mice.map((entry) => {
            const others = (rowsByMouse.get(entry.mouse.id) ?? [])
              .filter(
                (row) =>
                  !(
                    row.location === setup.location &&
                    row.stage === setup.stage &&
                    row.cheese === setup.cheese &&
                    row.charm === setup.charm
                  ),
              )
              .slice(0, OTHER_SETUPS_PER_MOUSE);
            return (
              <li key={entry.mouse.id}>
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{entry.mouse.name}</span>
                {others.length === 0 ? (
                  <span className="text-zinc-600 dark:text-zinc-400">: nowhere else at {RATE_FLOOR}% or more.</span>
                ) : (
                  <ul className="mt-0.5 space-y-0.5 text-zinc-600 dark:text-zinc-400">
                    {others.map((row) => (
                      <li key={`${row.location}|${row.stage}|${row.cheese}|${row.charm}`}>
                        <span className="tabular-nums">{formatRate(row.rate)}</span> at{' '}
                        <PlaceName row={row} places={places} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </details>
    </li>
  );
}
