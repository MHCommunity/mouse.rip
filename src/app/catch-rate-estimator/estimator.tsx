'use client';

import { HEADLINE_PANEL } from '@/components/panel';
import { Input } from '@/components/ui/input';
import { StartOver } from '@/components/field-guide/start-over';
import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { StatIcon, TrapStats } from '@/components/trap-stat';
import { TargetPicker } from './target-picker';
import {
  catchAdvice,
  catchesPer100,
  estimateParams,
  missingTarget,
  readPin,
  sameHunt,
} from '@/lib/catch-rate/objective';
import { encounterRequirement } from '@/lib/encounter';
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
import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { Announce } from '@/components/announce';
import { GameImage } from '@/components/game-image';
import { ItemPicker } from '@/components/item-picker';
import { Link } from '@/components/site-link';
import type { Catalog } from '@/lib/catch-rate/data';
import {
  estimate,
  findPopulation,
  trapStats,
  setupForTarget,
  matchShownTotals,
  type Extras,
  type Setup,
} from '@/lib/catch-rate/engine';
import {
  BONUS_LIMITS,
  STAT_LIMITS,
  EMPTY_SETUP,
  applyChanges,
  hasTrap,
  cheeseType,
  ESTIMATOR_STORAGE_KEY,
  manualTotals,
  overlayOnSaved,
  resolveStage,
  setupFromParams,
  setupToParams,
} from '@/lib/catch-rate/options';
import { useSaved, useSavedQuery } from '@/lib/catch-rate/saved';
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
  hintClasses,
  labelClasses,
  useCatchRateCatalog,
  useItemOptions,
  JumpToResults,
  NoDataHint,
} from './fields';

/** "+6" or "−7", for a bonus that can go either way. */
function signed(value: number): string {
  return value < 0 ? `−${Math.abs(value)}` : `+${value}`;
}

/** A shared link wins; without one, pick up the setup this device used last. */
export function CatchRateEstimatorFromUrl() {
  const search = useSearchParams();
  const stored = useSaved(ESTIMATOR_STORAGE_KEY);
  const link = new URLSearchParams(search.toString());
  const linked = ['location', 'weapon', 'base', 'charm', 'type'].some((param) => link.has(param));
  // A link with no trap in it (a location page's "Catch rates here") keeps the hunter's own trap, and one with no
  // place in it (an item page's "Try it") keeps their own place. Either waits for the saved setup like a visit
  // with no link does. A mouse link can also supply a specific Iceberg base and keep the saved weapon.
  const keepsSaved =
    linked &&
    (link.get('keep') === '1' ||
      (!link.has('weapon') && !link.has('base') && !link.has('type')) ||
      !link.has('location'));
  const ready = (linked && !keepsSaved) || stored !== null;
  const params = !ready
    ? new URLSearchParams()
    : !linked
      ? new URLSearchParams(stored ?? '')
      : keepsSaved
        ? overlayOnSaved(stored ?? '', link)
        : link;
  const initial = setupFromParams(params);
  const target = params.get('target');
  // The estimator takes its setup once, so it mounts again when the saved one arrives.
  // Until the saved setup is read, don't save or touch the URL, or the empty first render would overwrite both.
  return (
    <CatchRateEstimator
      key={ready ? 'ready' : 'server'}
      initial={initial}
      target={target}
      pin={readPin(params)}
      inheritedCharm={keepsSaved && link.has('target') && !link.has('charm')}
      syncUrl={ready}
    />
  );
}

export function CatchRateEstimator({
  initial = EMPTY_SETUP,
  target = null,
  inheritedCharm = false,
  pin,
  syncUrl,
}: {
  initial?: Setup;
  target?: string | null;
  inheritedCharm?: boolean;
  pin?: Setup;
  syncUrl: boolean;
}) {
  const { data: catalog, failed, retry } = useCatchRateCatalog();
  const [entry, setEntry] = useState({ setup: initial, target, inheritedCharm });
  const [reference, setReference] = useState(pin);

  // Only a charm inherited from local storage may be dropped. An explicit choice wins.
  const { setup } = entry;
  let complete = catalog && setup.location ? applyChanges(catalog, setup, {}) : setup;
  if (catalog && entry.inheritedCharm && entry.target && complete.charm) {
    complete = setupForTarget(complete, catalog, entry.target) ?? complete;
  }
  const activePin = reference && sameHunt(reference, complete) ? reference : undefined;
  useSavedQuery(
    ESTIMATOR_STORAGE_KEY,
    estimateParams(complete, entry.target, activePin).toString(),
    syncUrl && !!catalog,
  );

  if (!catalog) return <CatalogStatus failed={failed} retry={retry} />;
  const omitted = setup.charm && !complete.charm && catalog.charms.get(setup.charm)?.name;
  const mouse = entry.target && catalog.mice.get(entry.target)?.name;
  return (
    <EstimatorForm
      catalog={catalog}
      setup={complete}
      notice={
        omitted && mouse ? `Left out ${omitted} because ${mouse} doesn’t appear in the hunt data with it.` : undefined
      }
      target={entry.target ?? ''}
      onTarget={(target) => setEntry({ setup: complete, target, inheritedCharm: false })}
      reference={activePin}
      onPin={setReference}
      onChange={(next, goal = entry.target ?? '') => {
        if (reference && !sameHunt(next, reference)) setReference(undefined);
        setEntry({ setup: next, target: next.location ? goal : null, inheritedCharm: false });
      }}
    />
  );
}

function EstimatorForm({
  catalog,
  setup,
  notice,
  target,
  onTarget,
  reference,
  onPin,
  onChange: commit,
}: {
  catalog: Catalog;
  setup: Setup;
  notice?: string;
  target: string;
  onTarget: (value: string) => void;
  reference?: Setup;
  onPin: (setup?: Setup) => void;
  onChange: (setup: Setup, goal?: string) => void;
}) {
  const options = useItemOptions(catalog, setup);

  // A link or a saved setup can name a location or an item the data doesn't have: an old one, or a mistyped one.
  // Say so, and take them out, so the form doesn't sit empty with the unknown names still in the address.
  const unknown = [
    setup.location && !catalog.locationName.has(setup.location) && 'location',
    setup.weapon && !catalog.weapons.has(setup.weapon) && 'weapon',
    setup.base && !catalog.bases.has(setup.base) && 'base',
    setup.charm && !catalog.charms.has(setup.charm) && 'charm',
  ].filter((name): name is string => Boolean(name));
  const [dropped, setDropped] = useState<string[]>([]);
  if (unknown.length > 0 && unknown.join() !== dropped.join()) setDropped(unknown);
  // The notice has done its job once the hunter changes anything.
  const onChange = (next: Setup) => {
    if (dropped.length > 0) setDropped([]);
    commit(next);
  };
  useEffect(() => {
    if (unknown.length === 0) return;
    commit({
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
  const population = result?.population ?? findPopulation(resolved, catalog);
  const selected = result?.mice.find((row) => row.type === target);
  const targetName = catalog.mice.get(target)?.name;
  const rate = result ? percent(result.overall.catchRate * 100) : '';
  const place = catalog.locationName.get(setup.location);
  const title = target
    ? selected
      ? `${percent(selected.catches, 2)} chance per hunt for ${selected.name}`
      : targetName
    : rate && place
      ? `${rate} catch rate in ${place}`
      : undefined;
  useEffect(() => {
    document.title = (title || 'MouseHunt catch rate estimator (CRE)') + ' | mouse.rip';
  }, [title]);
  const powerType = result?.trap.powerType ?? catalog.weapons.get(setup.weapon)?.powerType;
  const empty = setupToParams(setup).size === 0;
  const gear = useRef<Setup>(EMPTY_SETUP);
  const totals = useRef<Setup['manual']>(undefined);
  const changeMode = (mode: string) => {
    if ((mode === 'manual') === !!setup.manual) return;
    const { location, stage, cheese, empowered } = setup;
    if (mode === 'manual') {
      gear.current = setup;
      const trap = result?.trap ?? trapStats(resolved, catalog);
      const manual = totals.current ?? (trap ? manualTotals(trap) : { powerType: '' });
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
  const compare =
    '/best-setup?' +
    estimateParams(
      { ...setup, manual: undefined, weapon: '', base: '' },
      target,
      reference ?? (result ? setup : undefined),
    );

  return (
    <div className={styles.layout}>
      <form
        id="setup"
        tabIndex={-1}
        className="min-w-0 scroll-mt-4 space-y-4"
        aria-label="Your setup"
        onSubmit={(event) => event.preventDefault()}
      >
        {notice && (
          <p role="status" className="text-sm text-zinc-700 dark:text-zinc-300">
            {notice}
          </p>
        )}
        {dropped.length > 0 && (
          <p role="alert" className="text-sm text-zinc-700 dark:text-zinc-300">
            The {new Intl.ListFormat('en', { type: 'conjunction' }).format(dropped)} in this setup{' '}
            {dropped.length === 1 ? 'isn’t' : 'aren’t'} in the game data, so{' '}
            {dropped.length === 1 ? 'it was' : 'they were'} left out. Choose again below.
          </p>
        )}
        <CampImport catalog={catalog} onApply={loadSetup} />
        <SavedPicker onPick={loadSetup} />
        {/* Saving sits with loading, above the form, whether or not there are results yet. */}
        <SetupLibrary setup={setup} location={place ?? ''} onPick={loadSetup} />
        <WhereFields catalog={catalog} setup={setup} onChange={onChange} />
        {(target || population) && (
          <TargetPicker catalog={catalog} value={target} onChange={onTarget} population={population} />
        )}
        {target && population && !population.mice.some((row) => row.type === target) && (
          <p role="status" className="text-sm">
            {missingTarget(catalog, target)}
          </p>
        )}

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
                  key={[setup.location, setup.stage, setup.cheese, target].join('|')}
                  target={target}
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
        <StartOver
          value={{ setup, target, reference }}
          empty={empty}
          onClear={() => loadSetup(EMPTY_SETUP)}
          onRestore={(saved) => {
            commit(saved.setup, saved.target);
            onPin(saved.reference);
          }}
        />
        {setup.location && hasTrap(setup) && (
          <JumpToResults
            target="results"
            label={
              target
                ? selected
                  ? percent(selected.catches, 2) + ' per hunt'
                  : 'Target unavailable'
                : result && rate + ' catch rate'
            }
          />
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
          {target && result
            ? selected
              ? `${selected.name}, ${catchesPer100(selected.catches)} catches per 100 hunts, ${percent(selected.attraction, 2)} attraction, ${percent(selected.catchRate * 100)} catch chance if attracted.`
              : missingTarget(catalog, target)
            : result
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
            target={target}
            reference={reference}
            onPin={onPin}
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
  const bonusFields = useRef<HTMLDivElement>(null);
  // Starts open when there's a bonus to show, then stays how the hunter leaves it: following the bonus instead
  // would shut the panel on them the moment they clear a field.
  const [open, setOpen] = useState(Boolean(setup.bonusPower || setup.bonusLuck));
  const depleted = setup.location === 'zugzwang_tower' && setup.extras.amplifier === 0;
  const tooHigh = Number(shownPower) > STAT_LIMITS.power || Number(shownLuck) > STAT_LIMITS.luck;
  const matched =
    shownPower && shownLuck && !tooHigh && !depleted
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
        <div ref={bonusFields} className="grid grid-cols-2 gap-3">
          <NumberField
            fractional
            label="Power bonus %"
            value={setup.bonusPower || undefined}
            min={BONUS_LIMITS.power.min}
            max={BONUS_LIMITS.power.max}
            onChange={(v) => onChange({ ...setup, bonusPower: v ?? 0 })}
          />
          <NumberField
            fractional
            label="Luck"
            value={setup.bonusLuck || undefined}
            min={BONUS_LIMITS.luck.min}
            max={BONUS_LIMITS.luck.max}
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
              <Input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={shownPower}
                onChange={(event) => accept(event.target.value, setShownPower)}
              />
            </label>
            <label className={labelClasses}>
              <span className={hintClasses}>
                <StatIcon stat="luck" /> Luck shown
              </span>
              <Input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={shownLuck}
                onChange={(event) => accept(event.target.value, setShownLuck)}
              />
            </label>
          </div>
          {(refused || tooHigh) && (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {tooHigh
                ? `Enter up to ${formatNumber(STAT_LIMITS.power)} power and ${formatNumber(STAT_LIMITS.luck)} luck.`
                : WHOLE_NUMBERS_ONLY}
            </p>
          )}
          <p className={clsx(hintClasses, 'mt-2')}>
            {matched
              ? matched.exact
                ? `Adds ${signed(matched.bonusPower)}% power and ${signed(matched.bonusLuck)} luck.`
                : `These bonuses can’t match both totals. The closest is ${signed(matched.bonusPower)}% power and ${signed(matched.bonusLuck)} luck. Check the weapon, base, and charm.`
              : depleted
                ? 'At 0% amplifier, bonuses can’t change power or luck. Check your Tower amplifier first.'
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
              // Match disables itself once the totals are cleared. Continue at the bonus it just filled in.
              bonusFields.current?.querySelector('input')?.focus();
            }}
            className="mt-2 rounded-lg px-3 py-1.5 text-sm font-semibold text-(--plum) ring-1 ring-(--field-edge) hover:bg-(--blush) disabled:cursor-not-allowed disabled:opacity-50"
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
  target,
  reference,
  onPin,
  setup,
  result,
  cheese,
  charmsWithData,
}: {
  setup: Setup;
  compare: string;
  target: string;
  reference?: Setup;
  onPin: (setup?: Setup) => void;
  catalog: Catalog;
  onChange: (setup: Setup) => void;
  result: ReturnType<typeof estimate>;
  cheese: string;
  /** Charms that have their own attraction data for this location and cheese. */
  charmsWithData: string[];
}) {
  const selected = result?.mice.find((row) => row.type === target);
  const requirement = target && encounterRequirement(target);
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
        Pick a location and enter your power type, power, and luck.
      </p>
    );
  }
  if (!setup.location || !hasTrap(setup)) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
        <p className="text-base font-medium text-zinc-900 dark:text-white">
          Pick{' '}
          {new Intl.ListFormat('en').format(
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
  // Rounding to a whole wisdom here can shift the rank-up estimate by hundreds of hunts.
  const wisdomPerHunt = Number(result.perHunt.wisdom.toFixed(6));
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

  const comparison = (
    <Compare
      catalog={catalog}
      pinned={pinned}
      target={target}
      onPin={(value) => {
        onPin(value);
        if (!value && order === 'change') setOrder('');
      }}
      setup={setup}
      result={result}
      onChange={onChange}
    />
  );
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
      {target && (
        <div className={styles.summary}>
          {selected ? (
            <>
              <h3 className="font-semibold">{selected.name}</h3>
              <Metrics
                items={[
                  ['Catches per 100 hunts', catchesPer100(selected.catches)],
                  ['Attraction per hunt', percent(selected.attraction, 2)],
                  ['Catch if attracted', percent(selected.catchRate * 100)],
                ]}
              />
              {selected.catchRate === 0 ? (
                <p className="text-sm">{catchAdvice(catalog, target, setup, result.trap.powerType)}</p>
              ) : (
                requirement && <p className="text-sm">{requirement}</p>
              )}
            </>
          ) : (
            <p>{missingTarget(catalog, target)}</p>
          )}
        </div>
      )}
      <div className={styles.summary}>
        <Metrics
          items={[
            [target ? 'Overall catch rate' : 'Catch rate', percent(overall.catchRate * 100)],
            [target ? 'Any attraction' : 'Attraction rate', percent(overall.attraction)],
          ]}
        />
        <TrapStats trap={result.trap} />
      </div>
      {target && (
        <Link className={styles.compare} href={compare}>
          Rank setups for this mouse in Best setup
        </Link>
      )}
      {(target || pinned) && comparison}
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
      <div className={`overflow-x-auto ${HEADLINE_PANEL}`}>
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
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="sr-only">No minluck for this setup</span>
                    </>
                  ) : (
                    formatNumber(mouse.minluck)
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!target && !pinned && comparison}
      <div className="flex flex-wrap justify-between gap-x-5 gap-y-2">
        {!target && (
          <Link className={styles.compare} href={compare}>
            Rank setups for this location in Best setup
          </Link>
        )}
        {wisdomPerHunt > 0 && (
          <Link className={styles.compare} href={`/rank-up-calculator?perhunt=${wisdomPerHunt}`}>
            Hunts to your next title with this setup
          </Link>
        )}
      </div>
    </div>
  );
}
