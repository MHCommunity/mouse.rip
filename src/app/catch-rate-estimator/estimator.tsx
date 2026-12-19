'use client';

import { StartOver } from '@/components/field-guide/start-over';
import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { StatIcon, TrapStats } from '@/components/trap-stat';
import { BestInSlot } from './best-in-slot';
import { Bonuses } from './bonuses';
import { ManualTrap } from './manual';
import { CampImport } from '@/components/field-guide/camp-import';
import { SavedPicker, SetupLibrary } from '@/components/field-guide/saved-setups';
import { Compare, Change } from './compare';
import { Examples } from './examples';
import { Metrics, CatchRateBadge } from '@/components/field-guide/calculator';
import styles from './setup.module.css';
import { SectionHeading } from '@/components/section-heading';
import clsx from 'clsx';
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

import { Announce } from '@/components/announce';
import { GameImage } from '@/components/game-image';
import { ItemPicker } from '@/components/item-picker';
import { Link } from '@/components/site-link';
import type { Catalog } from '@/lib/catch-rate/data';
import { estimate, trapStats, matchShownTotals, type Extras, type Setup } from '@/lib/catch-rate/engine';
import {
  EMPTY_SETUP,
  applyChanges,
  hasTrap,
  cheeseType,
  ESTIMATOR_STORAGE_KEY,
  overlayOnSaved,
  resolveStage,
  setupFromParams,
  setupToParams,
} from '@/lib/catch-rate/options';
import { percent } from '@/lib/catch-rate/share';
import { mouseImageUrl } from '@/lib/image-urls';
import { WHOLE_NUMBERS_ONLY, useWholeNumbers } from '@/lib/whole-number';
import { formatCount, formatNumber } from '@/utils';

import {
  CatalogStatus,
  ExtrasCard,
  NumberField,
  WhereFields,
  EditSetup,
  cardClasses,
  fieldClasses,
  hintClasses,
  labelClasses,
  useCatchRateCatalog,
  useItemOptions,
  JumpToResults,
  NoDataHint,
} from './fields';

const ON_SERVER = 'server';

function readStorage(): string {
  try {
    return window.localStorage.getItem(ESTIMATOR_STORAGE_KEY) ?? '';
  } catch {
    // Storage is blocked (private browsing, say); start fresh.
    return '';
  }
}
const noSubscribe = () => () => {};

/** "+6" or "−7", for a bonus that can go either way. */
function signed(value: number): string {
  return value < 0 ? `−${Math.abs(value)}` : `+${value}`;
}

/** A shared link wins; without one, pick up the setup this device used last. */
export function CatchRateEstimatorFromUrl() {
  const params = useSearchParams();
  const stored = useSyncExternalStore(noSubscribe, readStorage, () => ON_SERVER);
  const link = new URLSearchParams(params.toString());
  const linked = ['location', 'weapon', 'base', 'charm', 'type'].some((param) => link.has(param));
  // A link with no trap in it (a location page's "Catch rates here") keeps the hunter's own trap, and one with no
  // place in it (an item page's "Try it") keeps their own place. Either waits for the saved setup like a visit
  // with no link does.
  const keepsSaved =
    linked && ((!link.has('weapon') && !link.has('base') && !link.has('type')) || !link.has('location'));
  const ready = (linked && !keepsSaved) || stored !== ON_SERVER;
  const initial = !ready
    ? EMPTY_SETUP
    : linked
      ? setupFromParams(keepsSaved ? overlayOnSaved(stored, link) : link)
      : stored
        ? setupFromParams(new URLSearchParams(stored))
        : EMPTY_SETUP;
  // The estimator takes its setup once, so it mounts again when the saved one arrives.
  // Until the saved setup is read, don't save or touch the URL, or the empty first render would overwrite both.
  return <CatchRateEstimator key={ready ? 'ready' : 'server'} initial={initial} syncUrl={ready} />;
}

export function CatchRateEstimator({ initial = EMPTY_SETUP, syncUrl }: { initial?: Setup; syncUrl: boolean }) {
  const pathname = usePathname();
  const { catalog, failed } = useCatchRateCatalog();
  const [setup, setSetup] = useState<Setup>(initial);

  // Remember the setup on screen, including one opened from a link, for the next visit.
  useEffect(() => {
    if (!syncUrl) return;
    try {
      window.localStorage.setItem(ESTIMATOR_STORAGE_KEY, setupToParams(setup).toString());
    } catch {
      // Blocked storage only means the next visit starts fresh.
    }
  }, [setup, syncUrl]);

  const update = (next: Setup) => {
    setSetup(next);
    if (!syncUrl) return;
    const query = setupToParams(next).toString();
    // A form edit only changes client state. Recompute server metadata when someone opens the link.
    window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
  };

  // A setup picked up from the last visit, or filled out from a link that only named a location, isn't in the
  // address yet. Put it there once, so the address can be copied and shared without touching the form first.
  const addressed = useRef(false);
  useEffect(() => {
    if (!syncUrl || addressed.current) return;
    addressed.current = true;
    const query = setupToParams(setup).toString();
    if (query && query !== window.location.search.slice(1)) {
      window.history.replaceState(null, '', `${pathname}?${query}`);
    }
  }, [syncUrl, setup, pathname]);

  if (!catalog) return <CatalogStatus failed={failed} />;
  // A link may name only a location (a location page, or another tool); fill in a valid stage and cheese.
  const complete = setup.location ? applyChanges(catalog, setup, {}) : setup;
  return <EstimatorForm catalog={catalog} setup={complete} onChange={update} />;
}

function EstimatorForm({
  catalog,
  setup,
  onChange,
}: {
  catalog: Catalog;
  setup: Setup;
  onChange: (setup: Setup) => void;
}) {
  const options = useItemOptions(catalog, setup);

  // A link can name a location or an item the data doesn't have: an old link, or a mistyped one. Say so, and take
  // them out, so the form doesn't sit empty with the unknown names still in the address.
  const unknown = [
    setup.location && !catalog.locationName.has(setup.location) && 'location',
    setup.weapon && !catalog.weapons.has(setup.weapon) && 'weapon',
    setup.base && !catalog.bases.has(setup.base) && 'base',
    setup.charm && !catalog.charms.has(setup.charm) && 'charm',
  ].filter((name): name is string => Boolean(name));
  const [dropped, setDropped] = useState<string[]>([]);
  if (unknown.length > 0 && unknown.join() !== dropped.join()) setDropped(unknown);
  useEffect(() => {
    if (unknown.length === 0) return;
    onChange({
      ...setup,
      ...(unknown.includes('location') && { location: '', stage: '-', cheese: '' }),
      ...(unknown.includes('weapon') && { weapon: '' }),
      ...(unknown.includes('base') && { base: '' }),
      ...(unknown.includes('charm') && { charm: '' }),
    });
    // `unknown` is rebuilt every render; its contents are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unknown.join()]);

  const choose = (changes: Partial<Setup>) => onChange(applyChanges(catalog, setup, changes));
  const setExtra = <K extends keyof Extras>(key: K, value: Extras[K]) =>
    onChange({ ...setup, extras: { ...setup.extras, [key]: value } });

  // The data has Iceberg stages for each special base; the base picks which one.
  const resolved = { ...setup, stage: resolveStage(catalog, setup.location, setup.stage, setup.base) };
  const result = estimate(resolved, catalog);
  // The server titles a shared link by its catch rate. Keep the tab in step as the setup changes.
  const rate = result ? percent(result.overall.catchRate * 100) : '';
  const place = catalog.locationName.get(setup.location);
  useEffect(() => {
    document.title =
      (rate && place ? `${rate} catch rate in ${place} | MouseHunt CRE` : 'MouseHunt Catch Rate Estimator (CRE)') +
      ' | mouse.rip';
  }, [rate, place]);
  const powerType = result?.trap.powerType ?? catalog.weapons.get(setup.weapon)?.powerType;
  const empty = !setup.manual && !setup.location && !setup.weapon && !setup.base && !setup.charm;
  const gear = useRef<Setup>(EMPTY_SETUP);
  const totals = useRef<Setup['manual']>(undefined);
  const changeMode = (mode: string) => {
    if ((mode === 'manual') === !!setup.manual) return;
    const { location, stage, cheese, empowered } = setup;
    if (mode === 'manual') {
      gear.current = setup;
      const trap = result?.trap ?? trapStats(resolved, catalog);
      const manual =
        totals.current ??
        (trap
          ? { powerType: trap.powerType, power: trap.power, luck: trap.luck, attraction: trap.attraction }
          : { powerType: '' });
      const { ballista, cannon, meteorWidth, salt, zokorWidth, zokorBossDefeated, warpathGuards, acolyteSand } =
        setup.extras;
      onChange({
        ...EMPTY_SETUP,
        location,
        stage,
        cheese,
        empowered,
        manual,
        extras: { ballista, cannon, meteorWidth, salt, zokorWidth, zokorBossDefeated, warpathGuards, acolyteSand },
      });
    } else {
      totals.current = setup.manual;
      onChange({
        ...gear.current,
        location,
        stage,
        cheese,
        empowered,
        extras: { ...gear.current.extras, ...setup.extras },
      });
    }
  };
  const loadSetup = (next: Setup) => {
    gear.current = EMPTY_SETUP;
    totals.current = undefined;
    onChange(next);
  };
  const compare = '/best-setup?' + setupToParams({ ...setup, manual: undefined, weapon: '', base: '' });

  return (
    <div className={styles.layout}>
      <form
        id="setup"
        tabIndex={-1}
        className="min-w-0 scroll-mt-4 space-y-4"
        aria-label="Your setup"
        onSubmit={(event) => event.preventDefault()}
      >
        {dropped.length > 0 && (
          <p role="alert" className="text-sm text-zinc-700 dark:text-zinc-300">
            This link’s {new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(dropped)}{' '}
            {dropped.length === 1 ? 'isn’t' : 'aren’t'} in the game data, so{' '}
            {dropped.length === 1 ? 'it was' : 'they were'} left out. Choose again below.
          </p>
        )}
        <CampImport catalog={catalog} onApply={loadSetup} />
        <SavedPicker onPick={loadSetup} />
        {/* Saving sits with loading, above the form, whether or not there are results yet. */}
        <SetupLibrary setup={setup} location={place ?? ''} onPick={loadSetup} />
        <WhereFields catalog={catalog} setup={setup} onChange={onChange} />

        <fieldset className={clsx(cardClasses, 'space-y-4')}>
          <legend className="sr-only">Your trap</legend>
          <ChoiceGroup
            label="Trap input"
            options={[
              { value: 'gear', label: 'Choose gear' },
              { value: 'manual', label: 'Enter stats' },
            ]}
            value={setup.manual ? 'manual' : 'gear'}
            onChange={changeMode}
          />
          {setup.manual ? (
            <ManualTrap totals={setup.manual} onChange={(manual) => onChange({ ...setup, manual })} />
          ) : (
            <>
              {setup.location && setup.cheese && (
                <BestInSlot
                  key={[setup.location, setup.stage, setup.cheese].join('|')}
                  catalog={catalog}
                  setup={setup}
                  onChange={choose}
                />
              )}
              <ItemPicker
                label="Weapon"
                options={options.weapons}
                value={setup.weapon}
                onChange={(weapon) => choose({ weapon })}
              />
              <ItemPicker
                label="Base"
                options={options.bases}
                value={setup.base}
                onChange={(base) => choose({ base })}
              />
              <ItemPicker
                label="Charm"
                options={options.charms}
                value={setup.charm}
                onChange={(charm) => choose({ charm })}
                placeholder="No charm"
                clearable
                clearLabel="No charm"
              />
            </>
          )}
        </fieldset>
        <ExtrasCard setup={resolved} onExtra={setExtra} />
        {!setup.manual && (
          <>
            <div className={cardClasses}>
              <Bonuses setup={setup} onChange={onChange} powerTypes={powerType ? [powerType] : undefined} />
            </div>
            <BonusCard catalog={catalog} setup={setup} onChange={onChange} />
          </>
        )}
        <StartOver value={setup} empty={empty} onClear={() => loadSetup(EMPTY_SETUP)} onRestore={loadSetup} />
        {setup.location && hasTrap(setup) && (
          <JumpToResults target="results" label={result && percent(result.overall.catchRate * 100) + ' catch rate'} />
        )}
      </form>

      <section
        id="results"
        tabIndex={-1}
        aria-labelledby="results-heading"
        className={clsx('min-w-0 scroll-mt-4', empty && 'max-lg:-order-1')}
      >
        <h2 id="results-heading" className="sr-only">
          Catch rates
        </h2>
        <EditSetup catalog={catalog} setup={setup} />
        <Announce>
          {result
            ? `Catch rate ${percent(result.overall.catchRate * 100)} overall, across ${formatCount(result.mice.length, 'mouse', 'mice')}.`
            : setup.location && hasTrap(setup)
              ? 'No attraction data for this setup.'
              : ''}
        </Announce>
        {empty ? (
          <Examples catalog={catalog} setup={setup} rank={false} onChange={onChange} />
        ) : (
          <Results
            key={JSON.stringify([setup.location, setup.stage, setup.cheese])}
            catalog={catalog}
            onChange={loadSetup}
            compare={compare}
            setup={setup}
            result={result}
            cheese={catalog.cheeseName.get(cheeseType(setup)) ?? 'This cheese'}
            charmsWithData={options.charms.filter((charm) => charm.hint).map((charm) => charm.name)}
          />
        )}
      </section>
    </div>
  );
}

/** Additional event and location bonuses that are missing from the selected gear. */
function BonusCard({ catalog, setup, onChange }: { catalog: Catalog; setup: Setup; onChange: (setup: Setup) => void }) {
  const [shownPower, setShownPower] = useState('');
  const [shownLuck, setShownLuck] = useState('');
  const { refused, accept } = useWholeNumbers();
  // Starts open when there's a bonus to show, then stays how the hunter leaves it: following the bonus instead
  // would shut the panel on them the moment they clear a field.
  const [open, setOpen] = useState(Boolean(setup.bonusPower || setup.bonusLuck));
  const matched =
    shownPower && shownLuck
      ? matchShownTotals(setup, catalog, { power: Number(shownPower), luck: Number(shownLuck) })
      : undefined;

  return (
    <details className={clsx(cardClasses, 'group')} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer text-sm font-medium text-zinc-950 marker:text-zinc-400 dark:text-white">
        Other bonuses
        {(setup.bonusPower !== 0 || setup.bonusLuck !== 0) && (
          <span className="ml-2 text-xs font-normal text-pink-700 dark:text-pink-300">
            {signed(setup.bonusPower)}% power, {signed(setup.bonusLuck)} luck
          </span>
        )}
      </summary>
      <div className="mt-4 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Power bonus %"
            value={setup.bonusPower || undefined}
            min={-100}
            max={10000}
            onChange={(v) => onChange({ ...setup, bonusPower: v ?? 0 })}
          />
          <NumberField
            label="Luck"
            value={setup.bonusLuck || undefined}
            min={-100}
            max={1000}
            onChange={(v) => onChange({ ...setup, bonusLuck: v ?? 0 })}
          />
        </div>
        <div className="rounded-xl bg-zinc-50 p-3 dark:bg-white/5">
          <p className="text-sm font-medium text-zinc-950 dark:text-white">Match my camp</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <label className={labelClasses}>
              <span className={hintClasses}>
                <StatIcon stat="power" /> Power shown
              </span>
              {/* Text, not number: the camp shows "20,741", and a number field throws a pasted comma away. */}
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className={fieldClasses}
                value={shownPower}
                onChange={(event) => accept(event.target.value, setShownPower)}
              />
            </label>
            <label className={labelClasses}>
              <span className={hintClasses}>
                <StatIcon stat="luck" /> Luck shown
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className={fieldClasses}
                value={shownLuck}
                onChange={(event) => accept(event.target.value, setShownLuck)}
              />
            </label>
          </div>
          {refused && (
            <p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-400">
              {WHOLE_NUMBERS_ONLY}
            </p>
          )}
          <p className={clsx(hintClasses, 'mt-2')}>
            {matched
              ? matched.exact
                ? `Adds ${signed(matched.bonusPower)}% power and ${signed(matched.bonusLuck)} luck.`
                : `No bonus gives exactly ${formatNumber(Number(shownPower))} power with this gear. The closest is ${signed(matched.bonusPower)}% power and ${signed(matched.bonusLuck)} luck. Check the weapon, base and charm.`
              : !setup.weapon || !setup.base
                ? 'Pick a weapon and base first.'
                : 'Type the power and luck your camp shows.'}
          </p>
          <button
            type="button"
            disabled={!matched}
            onClick={() => {
              if (!matched) return;
              onChange({ ...setup, bonusPower: matched.bonusPower, bonusLuck: matched.bonusLuck });
              setShownPower('');
              setShownLuck('');
            }}
            className="mt-2 rounded-lg px-3 py-1.5 text-sm font-semibold text-(--plum) ring-1 ring-(--field-edge) hover:bg-(--blush) focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Match
          </button>
        </div>
      </div>
    </details>
  );
}

function Results({
  catalog,
  onChange,
  compare,
  setup,
  result,
  cheese,
  charmsWithData,
}: {
  setup: Setup;
  compare: string;
  catalog: Catalog;
  onChange: (setup: Setup) => void;
  result: ReturnType<typeof estimate>;
  cheese: string;
  /** Charms that have their own attraction data for this location and cheese. */
  charmsWithData: string[];
}) {
  const [reference, setReference] = useState<Setup>();
  const original =
    reference &&
    estimate(
      { ...reference, stage: resolveStage(catalog, reference.location, reference.stage, reference.base) },
      catalog,
    );
  const pinned = reference && original ? { setup: reference, result: original } : undefined;
  // A pin that is still the current setup has no changes to list yet.
  const comparing = pinned && setupToParams(pinned.setup).toString() !== setupToParams(setup).toString();
  const previous = new Map(original?.mice.map((mouse) => [mouse.type, mouse.catchRate]));
  const difference = (mouse: NonNullable<typeof result>['mice'][number]) =>
    (mouse.catchRate - (previous.get(mouse.type) ?? mouse.catchRate)) * 100;
  // The default is already highest attraction. An explicit sort gets two directions before returning to it.
  const [order, setOrder] = useState('');
  if (setup.manual && (!setup.location || !hasTrap(setup))) {
    return (
      <p className="rounded-xl border border-dashed border-(--field-edge) p-6 text-center text-sm">
        Pick a location and enter your power type, power and luck.
      </p>
    );
  }
  if (!setup.location || !hasTrap(setup)) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
        <p className="text-base font-medium text-zinc-900 dark:text-white">
          Pick{' '}
          {new Intl.ListFormat('en-GB').format(
            [!setup.location ? 'a location' : '', !setup.weapon ? 'a weapon' : '', !setup.base ? 'a base' : ''].filter(
              Boolean,
            ),
          )}{' '}
          to see catch rates.
        </p>
        {setup.location && (
          <Link className={styles.compare} href={compare}>
            Rank setups for this location in Best setup
          </Link>
        )}
      </div>
    );
  }
  if (!result) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
        <p className="text-base font-medium text-zinc-900 dark:text-white">No attraction data for this setup</p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {setup.manual && charmsWithData.length ? (
            'Choose gear to select a charm for this cheese.'
          ) : (
            <NoDataHint cheese={cheese} charmsWithData={charmsWithData} />
          )}
        </p>
      </div>
    );
  }

  const { overall } = result;
  const mice =
    !order || order === 'attraction'
      ? result.mice
      : result.mice.toSorted((a, b) => {
          if (order === 'change') return Math.abs(difference(b)) - Math.abs(difference(a));
          if (order === 'leastAttracted') return a.attraction - b.attraction;
          if (order === 'highest') return b.catchRate - a.catchRate;
          if (order === 'difficulty') return a.catchRate - b.catchRate;
          if (order === 'name') return a.name.localeCompare(b.name);
          if (order === 'reverseName') return b.name.localeCompare(a.name);
          // Uncatchable mice have no minluck. Keep them last in both directions.
          if (a.minluck === undefined) return b.minluck === undefined ? 0 : 1;
          if (b.minluck === undefined) return -1;
          return order === 'minluck' ? b.minluck - a.minluck : a.minluck - b.minluck;
        });

  function heading(label: React.ReactNode, first: string, reverse: string, className?: string) {
    const active = order === first || order === reverse;
    const ascending = first === 'name' ? order === first : order === reverse;
    const next = order === first ? reverse : order === reverse ? '' : first;
    return (
      <th scope="col" aria-sort={active ? (ascending ? 'ascending' : 'descending') : undefined} className={className}>
        <button
          type="button"
          className="w-full cursor-pointer px-3 py-2.5 [text-align:inherit] font-medium whitespace-nowrap hover:underline"
          onClick={() => setOrder(next)}
        >
          {label} <span aria-hidden="true">{active ? (ascending ? '↑' : '↓') : '↕'}</span>
        </button>
      </th>
    );
  }
  return (
    <div className="space-y-4">
      <div className={styles.summary}>
        <Metrics
          items={[
            ['Catch rate', percent(overall.catchRate * 100)],
            ['Attraction rate', percent(overall.attraction)],
          ]}
        />
        <TrapStats trap={result.trap} />
      </div>
      <div className={styles.resultHeader}>
        <SectionHeading>Catch rates by mouse</SectionHeading>
        <div className="w-52">
          <ItemPicker
            required
            label="Sort by"
            value={order || 'attraction'}
            onChange={setOrder}
            options={[
              { value: 'attraction', name: 'Highest attraction', image: '/images/stats/attraction_bonus.png' },
              { value: 'leastAttracted', name: 'Lowest attraction', image: '/images/stats/attraction_bonus.png' },
              { value: 'difficulty', name: 'Lowest catch rate' },
              { value: 'highest', name: 'Highest catch rate' },
              ...(pinned ? [{ value: 'change', name: 'Biggest change' }] : []),
              { value: 'minluck', name: 'Highest minluck', image: '/images/stats/luck.png' },
              { value: 'leastLuck', name: 'Lowest minluck', image: '/images/stats/luck.png' },
              { value: 'name', name: 'Mouse name' },
              { value: 'reverseName', name: 'Name Z to A' },
            ]}
          />
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white shadow-xs ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
        <table className="w-full text-sm">
          <caption className="sr-only">Catch rate for each mouse</caption>
          <thead className="text-left text-xs text-zinc-600 dark:text-zinc-400">
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              {heading('Mouse', 'name', 'reverseName', 'sm:pl-1')}
              {heading('Attraction', 'attraction', 'leastAttracted', 'hidden text-right sm:table-cell')}
              {heading('Catch rate', 'highest', 'difficulty', 'text-right')}
              {heading(
                <>
                  <StatIcon stat="luck" /> Minluck
                </>,
                'minluck',
                'leastLuck',
                'hidden text-right sm:table-cell sm:pr-1',
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {mice.map((mouse) => (
              <tr key={mouse.type}>
                <td className="px-3 py-2 sm:px-4">
                  <Link
                    href={`/mice/${mouse.type.replaceAll('_', '-')}`}
                    className="inline-flex items-center gap-2 font-medium text-zinc-900 hover:text-pink-700 dark:text-zinc-100 dark:hover:text-pink-300"
                  >
                    <GameImage
                      src={mouseImageUrl(mouse.type)}
                      width={28}
                      height={28}
                      className="size-7 shrink-0 bg-white object-contain"
                    />
                    {mouse.name}
                  </Link>
                  {/* On a phone the attraction and minluck columns fold into a line under the name. */}
                  <span className="mt-0.5 block pl-9 text-xs text-zinc-600 tabular-nums sm:hidden dark:text-zinc-400">
                    {percent(mouse.attraction, 2)} attraction
                    {mouse.minluck !== undefined && mouse.minluck > 0 ? `, minluck ${formatNumber(mouse.minluck)}` : ''}
                  </span>
                </td>
                <td className="hidden px-3 py-2 text-right text-zinc-700 tabular-nums sm:table-cell dark:text-zinc-300">
                  {percent(mouse.attraction, 2)}
                </td>
                <td className="px-3 py-2 text-right">
                  <CatchRateBadge rate={mouse.catchRate} />
                  {comparing && (
                    <span className="block text-xs">
                      {previous.has(mouse.type) ? <Change amount={difference(mouse)} /> : 'New'}
                    </span>
                  )}
                </td>
                <td className="hidden px-3 py-2 text-right text-zinc-700 tabular-nums sm:table-cell sm:px-4 dark:text-zinc-300">
                  {mouse.minluck === undefined ? (
                    <span title="No minluck for this setup">—</span>
                  ) : (
                    formatNumber(mouse.minluck)
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Compare
        catalog={catalog}
        pinned={pinned}
        onPin={(value) => {
          setReference(value);
          if (!value && order === 'change') setOrder('');
        }}
        setup={setup}
        result={result}
        onChange={onChange}
      />
      <div className="flex flex-wrap justify-between gap-x-5 gap-y-2">
        <Link className={styles.compare} href={compare}>
          Rank setups for this location in Best setup
        </Link>
        {result.perHunt.wisdom >= 1 && (
          <Link className={styles.compare} href={`/rank-up-calculator?perhunt=${Math.round(result.perHunt.wisdom)}`}>
            Hunts to your next title with this setup
          </Link>
        )}
      </div>
    </div>
  );
}
