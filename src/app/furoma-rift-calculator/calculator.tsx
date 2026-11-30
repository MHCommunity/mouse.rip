'use client';

import clsx from 'clsx';
import React, { useMemo } from 'react';

import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { PageLink } from '@/components/page-link';
import { HEADLINE_PANEL } from '@/components/panel';
import { buildCatalog, type Catalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate, type Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP, cheesesFor } from '@/lib/catch-rate/options';
import { itemImageUrl } from '@/lib/image-urls';
import { useStoredState } from '@/lib/use-stored-state';
import { formatNumber } from '@/utils';

import {
  NumberField,
  Toggle,
  cardClasses,
  fieldClasses,
  hintClasses,
  labelClasses,
} from '../catch-rate-estimator/fields';
import {
  ATTUNED_INDUCTION_BASE,
  ENERCHI_PER_BRANCH,
  LOOT_ITEMS,
  MAX_BATTERY,
  SUGGESTED_CHEESE,
  battery,
  cycleBalance,
  farmEnerchi,
  huntCycle,
  levelsHunted,
  oddsFromEstimate,
  repairPlan,
  trainingGroundsEnerchiPerHunt,
  wholeCycle,
  type Balance,
  type Farming,
  type LevelInput,
  type Odds,
  type PagodaLoot,
  type TrainingGroundsEnerchi,
  type Repair,
  type WholeCycle,
} from './calc';
import { LOCATION, PAGODA, TRAINING_GROUNDS, TOAST_SHEET, ULVER_SHEET } from './data';

const LEVELS = Array.from({ length: MAX_BATTERY }, (_, i) => i + 1);

interface Entries {
  weapon: string;
  base: string;
  charm: string;
  goldenShield: boolean;
  riftstalker: boolean;
  bonusPower: number | undefined;
  bonusLuck: number | undefined;
  highest: number;
  entry: number;
  exit: number;
  /** Cheese type for each battery level, keyed by level. */
  cheese: Record<string, string>;
  outsideCheese: string;
  enerchi: number | undefined;
  smash: boolean;
  target: number;
  fragments: number | undefined;
}

const EMPTY: Entries = {
  weapon: '',
  base: '',
  charm: '',
  goldenShield: true,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  highest: MAX_BATTERY,
  entry: MAX_BATTERY,
  exit: 1,
  cheese: Object.fromEntries(LEVELS.map((n) => [String(n), SUGGESTED_CHEESE[n]])),
  outsideCheese: 'brie_string_cheese',
  enerchi: 0,
  smash: true,
  target: MAX_BATTERY,
  fragments: 0,
};

const optionalNumber = (value: unknown) => value === undefined || (typeof value === 'number' && Number.isFinite(value));
const isLevel = (value: unknown) =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_BATTERY;

/**
 * Entries as saved. JSON leaves undefined out, and a field that's left out takes its default on the next visit, so a
 * cleared number is saved as null.
 */
type Saved = { [K in keyof Entries]: Exclude<Entries[K], undefined> | (undefined extends Entries[K] ? null : never) };

const swap = (value: object, empty: null | undefined) =>
  Object.fromEntries(Object.entries(value).map(([key, field]) => [key, field ?? empty]));
const toSaved = (entries: Entries) => swap(entries, null) as Saved;
const fromSaved = (saved: Saved) => swap(saved, undefined) as Entries;

const EMPTY_SAVED = toSaved(EMPTY);

/** Entries saved on an earlier visit, if they still make sense. */
function parseEntries(saved: unknown): Saved | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const partial: Partial<Entries> = fromSaved(saved as Saved);
  const entries: Entries = { ...EMPTY, ...partial, cheese: { ...EMPTY.cheese, ...partial.cheese } };
  const valid =
    [entries.weapon, entries.base, entries.charm, entries.outsideCheese, ...Object.values(entries.cheese)].every(
      (value) => typeof value === 'string',
    ) &&
    [entries.goldenShield, entries.riftstalker, entries.smash].every((value) => typeof value === 'boolean') &&
    [entries.bonusPower, entries.bonusLuck, entries.enerchi, entries.fragments].every(optionalNumber) &&
    [entries.highest, entries.entry, entries.exit, entries.target].every(isLevel) &&
    entries.entry <= entries.highest &&
    entries.exit <= entries.entry;
  return valid ? toSaved(entries) : undefined;
}

const itemHref = (type: string) => `/items/${type.replaceAll('_', '-')}`;

const thClasses = 'px-3 py-3 text-right text-sm font-semibold text-zinc-950 dark:text-white';
const leftThClasses = 'px-3 py-3 text-left text-sm font-semibold text-zinc-950 dark:text-white';
const firstThClasses = 'py-3 pr-3 pl-4 text-left text-sm font-semibold text-zinc-950 sm:pl-6 dark:text-white';
const tdClasses = 'whitespace-nowrap px-3 py-3 text-right text-sm tabular-nums text-zinc-600 dark:text-zinc-400';
const firstTdClasses = 'whitespace-nowrap py-3 pr-3 pl-4 text-sm text-zinc-950 sm:pl-6 dark:text-white';
/** A row's first cell, marked up as its header. */
const rowHeaderClasses = `${firstTdClasses} text-left font-normal`;
const totalTdClasses =
  'whitespace-nowrap px-3 py-3 text-right text-sm font-semibold tabular-nums text-zinc-950 dark:text-white';
const tableWrapClasses =
  'overflow-x-auto rounded-2xl bg-white shadow-xs ring-1 ring-zinc-200 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:bg-zinc-900 dark:ring-zinc-800';
const strongClasses = 'font-semibold text-zinc-950 dark:text-white';
const headingClasses = 'text-base font-semibold text-zinc-950 dark:text-white';
const noteClasses = 'mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400';

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
/** A balance in whole Enerchi: a shortfall rounds up and a surplus down, so a cycle that's short never shows 0 short. */
const wholeNet = (net: number) => (net >= 0 ? Math.floor(net) : -Math.max(1, Math.ceil(-net - 1e-9)));

const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatNumber(Math.abs(value))}`;

/** The entries that change catch rates. */
type Gear = Pick<Entries, 'weapon' | 'base' | 'charm' | 'goldenShield' | 'riftstalker' | 'bonusPower' | 'bonusLuck'>;

function setupFor(gear: Gear, stage: string, cheese: string, level: number): Setup {
  return {
    ...EMPTY_SETUP,
    location: LOCATION,
    stage,
    cheese,
    weapon: gear.weapon,
    base: gear.base,
    charm: gear.charm,
    goldenShield: gear.goldenShield,
    riftstalker: gear.riftstalker,
    bonusPower: gear.bonusPower ?? 0,
    bonusLuck: gear.bonusLuck ?? 0,
    extras: { battery: level },
  };
}

/** Each battery level's odds with its cheese, or undefined until there's a trap and a base. */
function levelOdds(
  catalog: Catalog,
  gear: Gear,
  cheese: Record<string, string>,
): Record<number, LevelInput> | undefined {
  if (!gear.weapon || !gear.base) return undefined;
  const levels: Record<number, LevelInput> = {};
  for (const n of LEVELS) {
    const type = cheese[String(n)] ?? '';
    const result = type ? estimate(setupFor(gear, PAGODA, type, n), catalog) : undefined;
    levels[n] = { cheese: type, odds: result ? oddsFromEstimate(result) : undefined };
  }
  return levels;
}

function outsideOdds(catalog: Catalog, gear: Gear, cheese: string): Odds | undefined {
  if (!gear.weapon || !gear.base) return undefined;
  const result = estimate(setupFor(gear, TRAINING_GROUNDS, cheese, 0), catalog);
  return result ? oddsFromEstimate(result) : undefined;
}

interface Result {
  cycle: WholeCycle;
  balance: Balance;
  /** Training Grounds hunts to make up what a cycle is short. */
  perCycle: Farming;
  /** Training Grounds hunts before the first charge. */
  firstCharge: Farming & { short: number };
  outsidePerHunt: number;
  repair: Repair | undefined;
}

export function FuromaRiftCalculator({
  data,
  loot,
  enerchi,
}: {
  data: RawCatchRateData;
  loot: PagodaLoot;
  enerchi: TrainingGroundsEnerchi;
}) {
  const catalog = useMemo(() => buildCatalog(data), [data]);
  const [saved, setSaved] = useStoredState('mouse.rip:furoma-rift-calculator', EMPTY_SAVED, parseEntries);
  const entries = useMemo(() => fromSaved(saved), [saved]);
  const setEntries = (update: (current: Entries) => Entries) =>
    setSaved((current) => toSaved(update(fromSaved(current))));
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));
  const setCheese = (level: number) => (value: string) =>
    setEntries((current) => ({ ...current, cheese: { ...current.cheese, [String(level)]: value } }));
  // Keep the cycle inside the battery: entry at most the highest repaired, the exit at most the entry.
  const setLevels = (changes: Partial<Pick<Entries, 'highest' | 'entry' | 'exit' | 'target'>>) =>
    setEntries((current) => {
      const highest = changes.highest ?? current.highest;
      const entry = Math.min(changes.entry ?? current.entry, highest);
      const exit = Math.min(changes.exit ?? current.exit, entry);
      const target = Math.max(changes.target ?? current.target, Math.min(MAX_BATTERY, highest + 1));
      return { ...current, highest, entry, exit, target };
    });

  return (
    <Calculator
      catalog={catalog}
      loot={loot}
      trainingEnerchi={enerchi}
      entries={entries}
      set={set}
      setCheese={setCheese}
      setLevels={setLevels}
    />
  );
}

function Calculator({
  catalog,
  loot,
  trainingEnerchi,
  entries,
  set,
  setCheese,
  setLevels,
}: {
  catalog: Catalog;
  loot: PagodaLoot;
  trainingEnerchi: TrainingGroundsEnerchi;
  entries: Entries;
  set: <K extends keyof Entries>(key: K) => (value: Entries[K]) => void;
  setCheese: (level: number) => (value: string) => void;
  setLevels: (changes: Partial<Pick<Entries, 'highest' | 'entry' | 'exit' | 'target'>>) => void;
}) {
  const options = useMemo(() => {
    const picker = (items: Iterable<{ type: string; name: string }>): PickerOption[] =>
      [...items].map((item) => ({ value: item.type, name: item.name, image: itemImageUrl(item.type) }));
    return {
      weapons: picker(catalog.weapons.values()),
      bases: picker(catalog.bases.values()),
      charms: picker(catalog.charms.values()),
      pagodaCheese: cheesesFor(catalog, LOCATION, PAGODA),
      outsideCheese: cheesesFor(catalog, LOCATION, TRAINING_GROUNDS).filter((cheese) => cheese.type in trainingEnerchi),
    };
  }, [catalog, trainingEnerchi]);

  // Ten estimates, so they only rerun when the gear or a level's cheese changes, not the cycle or the goal.
  const { weapon, base, charm, goldenShield, riftstalker, bonusPower, bonusLuck, cheese, outsideCheese } = entries;
  const cheeseKey = JSON.stringify(cheese);
  const levels = useMemo(
    () =>
      levelOdds(
        catalog,
        { weapon, base, charm, goldenShield, riftstalker, bonusPower, bonusLuck },
        JSON.parse(cheeseKey) as Record<string, string>,
      ),
    [catalog, weapon, base, charm, goldenShield, riftstalker, bonusPower, bonusLuck, cheeseKey],
  );
  const outside = useMemo(
    () =>
      outsideOdds(catalog, { weapon, base, charm, goldenShield, riftstalker, bonusPower, bonusLuck }, outsideCheese),
    [catalog, weapon, base, charm, goldenShield, riftstalker, bonusPower, bonusLuck, outsideCheese],
  );

  const { entry, exit, highest, target, enerchi, smash, fragments } = entries;
  const missing = useMemo(
    () => (levels ? levelsHunted(entry, exit).filter((n) => !levels[n]?.odds) : []),
    [levels, entry, exit],
  );
  const result = useMemo<Result | undefined>(() => {
    if (!levels) return undefined;
    const cycle = huntCycle({ entry, exit, levels, base, charm, loot });
    if (cycle.missing.length > 0) return undefined;
    const whole = wholeCycle(cycle);
    const balance = cycleBalance(cycle, entry, exit, smash);
    const outsidePerHunt = outside
      ? trainingGroundsEnerchiPerHunt(trainingEnerchi, outside.catch, outsideCheese, base, charm)
      : 0;
    const firstShort = Math.max(0, balance.charge - Math.max(0, enerchi ?? 0));
    return {
      cycle: whole,
      balance,
      perCycle: farmEnerchi(-balance.net, outsidePerHunt),
      firstCharge: { ...farmEnerchi(firstShort, outsidePerHunt), short: firstShort },
      outsidePerHunt,
      repair:
        highest < MAX_BATTERY
          ? repairPlan(highest, target, Math.max(0, fragments ?? 0), whole.exact.fragments)
          : undefined,
    };
  }, [
    levels,
    outside,
    entry,
    exit,
    base,
    charm,
    loot,
    smash,
    outsideCheese,
    trainingEnerchi,
    enerchi,
    highest,
    target,
    fragments,
  ]);

  const cheeseName = (type: string) => catalog.cheeseName.get(type) ?? type;
  const hunted = levelsHunted(entry, exit);

  return (
    <>
      <form className="space-y-5" aria-label="Furoma Rift calculator" onSubmit={(e) => e.preventDefault()}>
        <div className="grid gap-5 lg:grid-cols-2">
          <fieldset className={clsx(cardClasses, 'space-y-4')}>
            <legend className="sr-only">Your trap</legend>
            <ItemPicker label="Weapon" options={options.weapons} value={entries.weapon} onChange={set('weapon')} />
            <ItemPicker label="Base" options={options.bases} value={entries.base} onChange={set('base')} />
            <ItemPicker
              label="Charm"
              options={options.charms}
              value={entries.charm}
              onChange={set('charm')}
              placeholder="No charm"
              clearable
              clearLabel="No charm"
            />
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Toggle checked={entries.goldenShield} onChange={set('goldenShield')}>
                Golden Shield
              </Toggle>
              <Toggle checked={entries.riftstalker} onChange={set('riftstalker')}>
                Riftstalker Codex
              </Toggle>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <NumberField
                label="Extra power bonus"
                hint="%"
                value={entries.bonusPower}
                min={0}
                max={1000}
                onChange={set('bonusPower')}
              />
              <NumberField label="Extra luck" value={entries.bonusLuck} min={0} max={200} onChange={set('bonusLuck')} />
            </div>
            {entries.base && entries.base !== ATTUNED_INDUCTION_BASE && (
              <p className={hintClasses}>
                The <PageLink href={itemHref(ATTUNED_INDUCTION_BASE)}>Attuned Enerchi Induction Base</PageLink> adds 3
                Enerchi and a Battery Fragment to every catch that drops some.
              </p>
            )}
          </fieldset>

          <fieldset className={clsx(cardClasses, 'space-y-4')}>
            <legend className="sr-only">Your cycle</legend>
            <div className="grid grid-cols-3 gap-3">
              <LevelPicker
                label="Repaired to"
                value={highest}
                from={1}
                to={MAX_BATTERY}
                onChange={(value) => setLevels({ highest: value })}
              />
              <LevelPicker
                label="Enter at"
                value={entry}
                from={1}
                to={highest}
                onChange={(value) => setLevels({ entry: value })}
              />
              <LevelPicker
                label="Retreat after"
                value={exit}
                from={1}
                to={entry}
                onChange={(value) => setLevels({ exit: value })}
              />
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-zinc-950 dark:text-white">Cheese at each battery level</p>
              <div className="grid grid-cols-2 gap-3">
                {hunted.map((n) => (
                  <label key={n} className={labelClasses}>
                    Battery {n}
                    <select
                      className={fieldClasses}
                      value={entries.cheese[String(n)] ?? ''}
                      onChange={(event) => setCheese(n)(event.target.value)}
                    >
                      {options.pagodaCheese.map((option) => (
                        <option key={option.type} value={option.type}>
                          {option.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <NumberField
                label="Enerchi you have"
                value={entries.enerchi}
                min={0}
                max={1_000_000}
                onChange={set('enerchi')}
              />
              <label className={labelClasses}>
                Training Grounds cheese
                <select
                  className={fieldClasses}
                  value={entries.outsideCheese}
                  onChange={(event) => set('outsideCheese')(event.target.value)}
                >
                  {options.outsideCheese.map((option) => (
                    <option key={option.type} value={option.type}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Toggle checked={entries.smash} onChange={set('smash')}>
              Smash Rift Blossom Branches when Enerchi runs short{' '}
              <span className={hintClasses}>({ENERCHI_PER_BRANCH} Enerchi each)</span>
            </Toggle>
            {highest < MAX_BATTERY && (
              <div className="grid grid-cols-2 gap-3">
                <LevelPicker
                  label="Repair up to"
                  value={Math.max(target, highest + 1)}
                  from={highest + 1}
                  to={MAX_BATTERY}
                  onChange={(value) => setLevels({ target: value })}
                />
                <NumberField
                  label="Battery Fragments you have"
                  value={entries.fragments}
                  min={0}
                  max={1_000_000}
                  onChange={set('fragments')}
                />
              </div>
            )}
          </fieldset>
        </div>
      </form>

      {/* Stays mounted while empty so screen readers announce the first result. */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className={levels ? `mt-6 p-5 text-base/7 text-zinc-700 dark:text-zinc-300 ${HEADLINE_PANEL}` : undefined}
      >
        {levels && (
          <Headline
            result={result}
            missing={missing.map((n) => ({ level: n, cheese: cheeseName(entries.cheese[String(n)] ?? '') }))}
            entry={entry}
            exit={exit}
            outsideCheese={cheeseName(outsideCheese)}
          />
        )}
      </div>

      {!levels && (
        <p className="mt-6 text-sm/6 text-zinc-600 dark:text-zinc-400">Pick a weapon and a base to see your cycle.</p>
      )}

      {result && (
        <>
          <LevelTable cycle={result.cycle} cheeseName={cheeseName} />
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <EnerchiTable balance={result.balance} entry={entry} exit={exit} />
            <LootTable cycle={result.cycle} cheeseName={cheeseName} />
          </div>
          {result.repair && <RepairTable repair={result.repair} highest={highest} target={target} />}
        </>
      )}

      <Notes />
    </>
  );
}

function LevelPicker({
  label,
  value,
  from,
  to,
  onChange,
}: {
  label: string;
  value: number;
  from: number;
  to: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className={labelClasses}>
      {label}
      <select className={fieldClasses} value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {Array.from({ length: to - from + 1 }, (_, i) => to - i).map((n) => (
          <option key={n} value={n}>
            Battery {n}
          </option>
        ))}
      </select>
    </label>
  );
}

function Headline({
  result,
  missing,
  entry,
  exit,
  outsideCheese,
}: {
  result: Result | undefined;
  missing: { level: number; cheese: string }[];
  entry: number;
  exit: number;
  outsideCheese: string;
}) {
  if (!result) {
    return (
      <>
        {missing.map((row) => (
          <p key={row.level}>
            <strong className={strongClasses}>Battery {row.level}</strong>: there&apos;s no attraction data for{' '}
            {row.cheese || 'that cheese'} in the Pagoda.
          </p>
        ))}
        <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
          Pick another cheese for {missing.length === 1 ? 'that level' : 'those levels'} to see the cycle.
        </p>
      </>
    );
  }

  const { cycle, balance, perCycle, firstCharge } = result;
  const span = entry === exit ? `battery ${entry}` : `battery ${entry} down to ${exit}`;
  return (
    <>
      <p>
        Hunting {span} takes about <strong className={strongClasses}>{formatNumber(cycle.totals.hunts)}</strong> hunts
        and brings in{' '}
        {cycle.totals.fragments === 0 && cycle.exact.fragments > 0 ? (
          // Every row rounds to none, yet the repair forecast counts the fractions, so say there's a little.
          <>
            <strong className={strongClasses}>less than one</strong> Battery Fragment.
          </>
        ) : (
          <>
            about <strong className={strongClasses}>{formatNumber(cycle.totals.fragments)}</strong> Battery Fragments.
          </>
        )}
      </p>
      <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
        {balance.net >= 0 ? (
          <>The cycle brings back {formatNumber(wholeNet(balance.net))} Enerchi more than the next charge costs.</>
        ) : perCycle.stalled ? (
          <>
            The cycle comes back {formatNumber(-wholeNet(balance.net))} Enerchi short, and your trap brings in no
            Enerchi in the Training Grounds with {outsideCheese}, so hunting there won&apos;t cover the shortfall.
          </>
        ) : (
          <>
            The cycle comes back {formatNumber(-wholeNet(balance.net))} Enerchi short of the next charge: about{' '}
            {formatNumber(perCycle.hunts)} hunts in the Training Grounds with {outsideCheese}.
          </>
        )}{' '}
        {firstCharge.short > 0 &&
          (firstCharge.stalled ? (
            <>
              Charging to battery {entry} takes {formatNumber(balance.charge)} Enerchi,{' '}
              {formatNumber(firstCharge.short)} more than you have, and the Training Grounds bring in none with this
              setup.
            </>
          ) : (
            <>
              Charging to battery {entry} takes {formatNumber(balance.charge)} Enerchi: you&apos;re{' '}
              {formatNumber(firstCharge.short)} short, about {formatNumber(firstCharge.hunts)} hunts in the Training
              Grounds first.
            </>
          ))}
      </p>
    </>
  );
}

function TableRegion({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div
      // A box that scrolls sideways has to take focus to be scrolled from the keyboard; the lint rule doesn't
      // know that case.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      role="region"
      aria-label={label}
      className={clsx(className, tableWrapClasses)}
    >
      {children}
    </div>
  );
}

function LevelTable({ cycle, cheeseName }: { cycle: WholeCycle; cheeseName: (type: string) => string }) {
  return (
    <TableRegion label="Battery levels" className="mt-6">
      <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
        <thead className="bg-zinc-50 dark:bg-zinc-800/50">
          <tr>
            <th scope="col" className={firstThClasses}>
              Battery
            </th>
            <th scope="col" className={leftThClasses}>
              Cheese
            </th>
            <th scope="col" className={thClasses}>
              Catches
            </th>
            <th scope="col" className={thClasses}>
              Hunts
            </th>
            <th scope="col" className={thClasses}>
              Pieces
            </th>
            <th scope="col" className={thClasses}>
              Battery Fragments
            </th>
            <th scope="col" className={thClasses}>
              Enerchi
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {cycle.rows.map((row) => (
            <tr key={row.level}>
              <th scope="row" className={rowHeaderClasses}>
                {row.level}
              </th>
              <td className="px-3 py-3 text-sm whitespace-nowrap text-zinc-600 dark:text-zinc-400">
                <PageLink href={itemHref(row.cheese)}>{cheeseName(row.cheese)}</PageLink>
              </td>
              <td className={tdClasses}>{percent(row.catchRate)}</td>
              <td className={tdClasses}>{formatNumber(row.hunts)}</td>
              <td className={tdClasses}>{formatNumber(row.pieces)}</td>
              <td className={tdClasses}>{formatNumber(row.fragments)}</td>
              <td className={tdClasses}>{formatNumber(row.enerchi)}</td>
            </tr>
          ))}
          <tr>
            <th scope="row" colSpan={3} className={clsx(firstTdClasses, 'text-left font-semibold')}>
              Total
            </th>
            <td className={totalTdClasses}>{formatNumber(cycle.totals.hunts)}</td>
            <td className={totalTdClasses}>{formatNumber(cycle.totals.pieces)}</td>
            <td className={totalTdClasses}>{formatNumber(cycle.totals.fragments)}</td>
            <td className={totalTdClasses}>{formatNumber(cycle.totals.enerchi)}</td>
          </tr>
        </tbody>
      </table>
    </TableRegion>
  );
}

function EnerchiTable({ balance, entry, exit }: { balance: Balance; entry: number; exit: number }) {
  const rows = [
    { key: 'charge', label: `Charging to battery ${entry}`, value: -balance.charge },
    ...(exit > 1 ? [{ key: 'refund', label: `Half of what's left after battery ${exit}`, value: balance.refund }] : []),
    { key: 'mice', label: 'Dropped by mice in the Pagoda', value: Math.round(balance.fromMice) },
    ...(balance.branchesSmashed > 0
      ? [
          {
            key: 'branches',
            label: `${formatNumber(balance.branchesSmashed)} Rift Blossom ${balance.branchesSmashed === 1 ? 'Branch' : 'Branches'} smashed`,
            value: balance.fromBranches,
          },
        ]
      : []),
  ];
  return (
    <section aria-labelledby="furoma-enerchi">
      <h2 id="furoma-enerchi" className={headingClasses}>
        Enerchi for one cycle
      </h2>
      <TableRegion label="Enerchi for one cycle" className="mt-3">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row" className={rowHeaderClasses}>
                  {row.label}
                </th>
                <td className={tdClasses}>{signed(row.value)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" className={clsx(firstTdClasses, 'text-left font-semibold')}>
                {balance.net >= 0 ? 'Left over' : 'Short'}
              </th>
              <td className={totalTdClasses}>{signed(wholeNet(balance.net))}</td>
            </tr>
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}

const LOOT_NAME = new Map<string, string>(LOOT_ITEMS.map((item) => [item.type, item.name]));

function LootTable({ cycle, cheeseName }: { cycle: WholeCycle; cheeseName: (type: string) => string }) {
  return (
    <section aria-labelledby="furoma-loot">
      <h2 id="furoma-loot" className={headingClasses}>
        Cheese and loot for one cycle
      </h2>
      <TableRegion label="Cheese and loot for one cycle" className="mt-3">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {cycle.cheese.map((row) => (
              <tr key={row.cheese}>
                <th scope="row" className={rowHeaderClasses}>
                  <PageLink href={itemHref(row.cheese)}>{cheeseName(row.cheese)}</PageLink>
                </th>
                <td className={tdClasses}>{signed(-row.pieces)}</td>
              </tr>
            ))}
            {cycle.loot.map((row) => (
              <tr key={row.type}>
                <th scope="row" className={rowHeaderClasses}>
                  <PageLink href={itemHref(row.type)}>{LOOT_NAME.get(row.type)}</PageLink>
                </th>
                <td className={tdClasses}>{signed(row.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}

function RepairTable({ repair, highest, target }: { repair: Repair; highest: number; target: number }) {
  return (
    <section className="mt-8" aria-labelledby="furoma-repair">
      <h2 id="furoma-repair" className={headingClasses}>
        Repairing battery {highest + 1 === target ? target : `${highest + 1} to ${target}`}
      </h2>
      <p className={noteClasses}>
        {repair.cycles === 0 ? (
          <>You have the {formatNumber(repair.totals.fragments)} Battery Fragments these repairs take.</>
        ) : repair.cycles === undefined ? (
          <>
            You&apos;re {formatNumber(repair.fragmentsShort)} Battery Fragments short, and this cycle brings in none, so
            repeating it won&apos;t cover them.
          </>
        ) : (
          <>
            You&apos;re {formatNumber(repair.fragmentsShort)} Battery Fragments short: {formatNumber(repair.cycles)}{' '}
            {repair.cycles === 1 ? 'cycle' : 'cycles'} like this one.
          </>
        )}
      </p>
      <TableRegion label="Repair costs" className="mt-3">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Battery
              </th>
              <th scope="col" className={thClasses}>
                Battery Fragments
              </th>
              <th scope="col" className={thClasses}>
                Tiny Platinum Bars
              </th>
              <th scope="col" className={thClasses}>
                Rift Circuitry
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {repair.rows.map((row) => (
              <tr key={row.level}>
                <th scope="row" className={rowHeaderClasses}>
                  {row.level}
                </th>
                <td className={tdClasses}>{formatNumber(row.fragments)}</td>
                <td className={tdClasses}>{formatNumber(row.tinyPlatinumBars)}</td>
                <td className={tdClasses}>{formatNumber(row.riftCircuitry)}</td>
              </tr>
            ))}
            {repair.rows.length > 1 && (
              <tr>
                <th scope="row" className={clsx(firstTdClasses, 'text-left font-semibold')}>
                  Total
                </th>
                <td className={totalTdClasses}>{formatNumber(repair.totals.fragments)}</td>
                <td className={totalTdClasses}>{formatNumber(repair.totals.tinyPlatinumBars)}</td>
                <td className={totalTdClasses}>{formatNumber(repair.totals.riftCircuitry)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}

function Notes() {
  const top = battery(MAX_BATTERY).drain;
  return (
    <section className="mt-8" aria-labelledby="furoma-notes">
      <h2 id="furoma-notes" className={headingClasses}>
        How a cycle works
      </h2>
      <p className={noteClasses}>
        Each battery level holds a set amount of Enerchi, and every hunt drains some. At battery 10 a catch takes{' '}
        {top.catch}, a miss {top.miss}, and a failed catch where the mouse pillages {top.pillage}; a quarter of failed
        catches pillage, none with a <PageLink href={itemHref('shielding_trinket')}>Shielding Charm</PageLink>. When a
        level runs out the battery drops to the next one down. Retreating gives back half of what&apos;s left. The{' '}
        <PageLink href={itemHref('rift_furoma_energy_trinket')}>Enerchi Charm</PageLink> adds 2 Enerchi to every catch,
        the <PageLink href={itemHref('rift_super_furoma_energy_trinket')}>Super Enerchi Charm</PageLink> 5, and the{' '}
        <PageLink href={itemHref('furoma_rift_energy_base')}>Enerchi Induction Base</PageLink> 2 on catches that drop
        some. <PageLink href={itemHref('unstable_broom_convertible')}>Unstable Brooms</PageLink> hold 25 to 300 Enerchi,
        so they aren&apos;t counted.
      </p>
      <p className={noteClasses}>
        Attraction and drop rates come from <PageLink href="https://www.mhct.win/">MHCT</PageLink>. The battery table,
        the drain per hunt, and the cheese suggested for each level are from Toast&apos;s{' '}
        <PageLink href={TOAST_SHEET}>Furoma Rift Battery Calculator</PageLink>. The Enerchi each mouse drops, smashing
        Rift Blossom Branches, and hunting in the Training Grounds to cover a shortfall are from Ulver&apos;s{' '}
        <PageLink href={ULVER_SHEET}>Furoma Rift Cycle Calculator</PageLink>.
      </p>
    </section>
  );
}
