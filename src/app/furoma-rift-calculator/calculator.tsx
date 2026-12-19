'use client';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { StartOver } from '@/components/field-guide/start-over';
import {
  RegionalBonusFields,
  savedGear,
  validBonuses,
  type RegionalBonuses,
} from '../catch-rate-estimator/regional-bonuses';
import { GearLoader } from '@/components/field-guide/saved-setups';

import clsx from 'clsx';
import React, { useMemo } from 'react';

import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { PageLink } from '@/components/page-link';
import {
  CalculatorWorkspace,
  GearPrompt,
  Metrics,
  TableRegion,
  bonusesWithinRange,
  firstTdClasses as plainFirstTdClasses,
  firstThClasses,
  gearPrompt,
  hintClasses,
  labelClasses,
  leftThClasses,
  strongClasses,
  tdClasses,
  thClasses,
  withinRange,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { buildCatalog, type Catalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate, type Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP, cheesesFor } from '@/lib/catch-rate/options';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import { cleanNumber } from '@/lib/rank-up';
import { optionalNumber, sameEntries, savedEntries, type SavedEntries } from '@/lib/saved-entries';
import { useStoredState } from '@/lib/use-stored-state';
import { formatCount, formatNumber } from '@/utils';

import { NumberField, Toggle } from '../catch-rate-estimator/fields';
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
import { LOCATION, PAGODA, TRAINING_GROUNDS } from './data';

const LEVELS = Array.from({ length: MAX_BATTERY }, (_, i) => i + 1);

interface Entries extends RegionalBonuses {
  weapon: string;
  base: string;
  charm: string;
  highest: number;
  entry: number;
  exit: number;
  /** Cheese type for each battery level, keyed by level. */
  cheese: Record<string, string>;
  outsideCheese: string;
  measured: string;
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
  bonuses: [],
  dragonsMight: false,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  umbraFloor: 0,
  highest: MAX_BATTERY,
  entry: MAX_BATTERY,
  exit: 1,
  cheese: Object.fromEntries(LEVELS.map((n) => [String(n), SUGGESTED_CHEESE[n]])),
  outsideCheese: 'brie_string_cheese',
  measured: '',
  enerchi: 0,
  smash: true,
  target: MAX_BATTERY,
  fragments: 0,
};

const isLevel = (value: unknown) =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_BATTERY;

type Saved = SavedEntries<Entries>;
const { toSaved, fromSaved } = savedEntries<Entries>();

export const EMPTY_SAVED = toSaved(EMPTY);

/** A measured Enerchi rate as typed: blank, or a number of 0 or more with up to six decimals. */
function validRate(rate: unknown): rate is string {
  return typeof rate === 'string' && (rate === '' || /^(?:\d{1,7}\.?\d{0,6}|\.\d{1,6})$/.test(rate));
}

/**
 * Entries saved on an earlier visit or carried by a link, if they still make sense. A measured rate the field would
 * not take is left blank and the rest of the setup is kept, and each number is held to its field's range.
 */
export function parseEntries(saved: unknown): Saved | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const partial: Partial<Entries> = fromSaved(saved as Saved);
  const entries: Entries = { ...EMPTY, ...partial, cheese: { ...EMPTY.cheese, ...partial.cheese } };
  if (!validRate(entries.measured)) entries.measured = '';
  const valid =
    validBonuses(entries) &&
    [entries.weapon, entries.base, entries.charm, entries.outsideCheese, ...Object.values(entries.cheese)].every(
      (value) => typeof value === 'string',
    ) &&
    [entries.goldenShield, entries.riftstalker, entries.smash].every((value) => typeof value === 'boolean') &&
    [entries.bonusPower, entries.bonusLuck, entries.enerchi, entries.fragments].every(optionalNumber) &&
    [entries.highest, entries.entry, entries.exit, entries.target].every(isLevel) &&
    entries.entry <= entries.highest &&
    entries.exit <= entries.entry;
  if (!valid) return undefined;
  return toSaved(
    bonusesWithinRange({
      ...entries,
      enerchi: withinRange(entries.enerchi, 0, 1_000_000),
      fragments: withinRange(entries.fragments, 0, 1_000_000),
    }),
  );
}

const firstTdClasses = `whitespace-nowrap ${plainFirstTdClasses}`;
/** A row's first cell, marked up as its header. */
const rowHeaderClasses = `${firstTdClasses} text-left font-normal`;
const totalTdClasses =
  'whitespace-nowrap px-3 py-3 text-right text-sm font-semibold tabular-nums text-zinc-950 dark:text-white';
const headingClasses = 'text-base font-semibold text-zinc-950 dark:text-white';
const noteClasses = 'mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400';

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
/** A balance in whole Enerchi: a shortfall rounds up and a surplus down, so a cycle that's short never shows 0 short. */
const wholeNet = (net: number) => (net >= 0 ? Math.floor(net) : -Math.max(1, Math.ceil(-net - 1e-9)));

const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatNumber(Math.abs(value))}`;

/** The entries that change catch rates. */
type Gear = Pick<Entries, 'weapon' | 'base' | 'charm' | keyof RegionalBonuses>;

/**
 * What a measured Enerchi rate was measured with: the trap and the Training Grounds cheese. A change to any of them
 * clears the rate, and removes a gear load's "Undo", which would put an older rate back.
 */
const AFFECTS_RATE: readonly (keyof Gear | 'outsideCheese')[] = [
  'weapon',
  'base',
  'charm',
  'goldenShield',
  'riftstalker',
  'bonuses',
  'dragonsMight',
  'bonusPower',
  'bonusLuck',
  'umbraFloor',
  'outsideCheese',
];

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
    bonuses: gear.bonuses,
    bonusPower: gear.bonusPower ?? 0,
    bonusLuck: gear.bonusLuck ?? 0,
    extras: { battery: level, dragonsMight: gear.dragonsMight, umbraFloor: gear.umbraFloor },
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
    setSaved((current) => {
      const previous = fromSaved(current);
      const next = update(previous);
      return toSaved(AFFECTS_RATE.some((key) => previous[key] !== next[key]) ? { ...next, measured: '' } : next);
    });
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
      loadGear={(changes) => {
        // A load or undo carries its own measured rate. Ordinary trap edits invalidate it.
        if ('measured' in changes) setSaved((current) => toSaved({ ...fromSaved(current), ...changes }));
        else setEntries((current) => ({ ...current, ...changes }));
      }}
      setCheese={setCheese}
      setLevels={setLevels}
    />
  );
}

function Calculator({
  loadGear,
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
  loadGear: (changes: Partial<Entries>) => void;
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
      pagodaCheese: picker(cheesesFor(catalog, LOCATION, PAGODA)),
      outsideCheese: cheesesFor(catalog, LOCATION, TRAINING_GROUNDS),
    };
  }, [catalog]);

  // Ten estimates, so they only rerun when the gear or a level's cheese changes, not the cycle or the goal.
  const {
    weapon,
    base,
    charm,
    goldenShield,
    riftstalker,
    bonuses,
    dragonsMight,
    bonusPower,
    umbraFloor,
    bonusLuck,
    cheese,
    outsideCheese,
  } = entries;
  const cheeseKey = JSON.stringify(cheese);
  const levels = useMemo(
    () =>
      levelOdds(
        catalog,
        { weapon, base, charm, goldenShield, riftstalker, bonuses, dragonsMight, bonusPower, umbraFloor, bonusLuck },
        JSON.parse(cheeseKey) as Record<string, string>,
      ),
    [
      catalog,
      weapon,
      base,
      charm,
      goldenShield,
      riftstalker,
      bonuses,
      dragonsMight,
      bonusPower,
      umbraFloor,
      bonusLuck,
      cheeseKey,
    ],
  );
  const outside = useMemo(
    () =>
      outsideOdds(
        catalog,
        { weapon, base, charm, goldenShield, riftstalker, bonuses, dragonsMight, bonusPower, umbraFloor, bonusLuck },
        outsideCheese,
      ),
    [
      catalog,
      weapon,
      base,
      charm,
      goldenShield,
      riftstalker,
      bonuses,
      dragonsMight,
      bonusPower,
      umbraFloor,
      bonusLuck,
      outsideCheese,
    ],
  );

  const sample = trainingEnerchi[outsideCheese];
  const estimate = outside
    ? trainingGroundsEnerchiPerHunt(trainingEnerchi, outside.catch, outsideCheese, base, charm)
    : undefined;
  const { measured } = entries;
  const valid = validRate(measured);
  const outsidePerHunt = measured === '' ? estimate : valid ? Number(measured) : undefined;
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

    const firstShort = Math.max(0, balance.charge - Math.max(0, enerchi ?? 0));
    return {
      cycle: whole,
      balance,
      perCycle: farmEnerchi(-balance.net, outsidePerHunt),
      firstCharge: { ...farmEnerchi(firstShort, outsidePerHunt), short: firstShort },

      repair:
        highest < MAX_BATTERY
          ? repairPlan(highest, target, Math.max(0, fragments ?? 0), whole.exact.fragments)
          : undefined,
    };
  }, [levels, outsidePerHunt, entry, exit, base, charm, loot, smash, enerchi, highest, target, fragments]);

  const cheeseName = (type: string) => catalog.cheeseName.get(type) ?? type;
  const hunted = levelsHunted(entry, exit);
  const gear = { 'a Rift weapon': entries.weapon, 'a base': entries.base };
  const missingRows = missing.map((n) => ({ level: n, cheese: cheeseName(entries.cheese[String(n)] ?? '') }));

  return (
    <>
      <CalculatorWorkspace
        location="furoma-rift"
        title="Your battery cycle"
        figure={result && formatCount(result.cycle.totals.hunts, 'hunt')}
        message={levels ? missingRows.map(noData).join(' ') : gearPrompt(gear)}
        longForm
        breakdown={result ? 'Battery levels and costs' : undefined}
        summary={
          <>
            {levels && (
              <Headline
                result={result}
                missing={missingRows}
                entry={entry}
                exit={exit}
                outsideCheese={cheeseName(outsideCheese)}
              />
            )}
            {!levels && <GearPrompt required={gear} />}
          </>
        }
      >
        <form className="space-y-5" aria-label="Furoma Rift calculator" onSubmit={(e) => e.preventDefault()}>
          <GearLoader
            // A measured rate that "Undo" would put back is for the trap and cheese it was measured with.
            invalidatedBy={AFFECTS_RATE}
            entries={entries}
            onChange={loadGear}
            example={{ weapon: 'multi_crystal_laser_weapon', base: 'clockwork_base', measured: '' }}
            accepts={(gear) => catalog.weapons.has(gear.weapon) && catalog.bases.has(gear.base)}
            fromSetup={(gear) => ({
              ...savedGear(gear),
              weapon: gear.weapon,
              charm: gear.charm,
              measured: '',
            })}
          />
          <div className="grid items-start gap-5 md:grid-cols-2">
            <div className="space-y-5">
              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Your trap</legend>
                <ItemPicker
                  powerType="rift"
                  label="Weapon"
                  options={options.weapons}
                  value={entries.weapon}
                  onChange={set('weapon')}
                />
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
                <RegionalBonusFields entries={entries} location={LOCATION} powerTypes={['rift']} onChange={loadGear} />
                {entries.base && entries.base !== ATTUNED_INDUCTION_BASE && (
                  <p className={hintClasses}>
                    The <PageLink href={itemPath(ATTUNED_INDUCTION_BASE)}>Attuned Enerchi Induction Base</PageLink> adds
                    3 Enerchi when a mouse drops Enerchi and 1 Battery Fragment when it drops fragments.
                  </p>
                )}
              </fieldset>

              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Enerchi and repairs</legend>
                <div className="grid gap-3">
                  <NumberField
                    label="Enerchi you have"
                    value={entries.enerchi}
                    min={0}
                    max={1_000_000}
                    onChange={set('enerchi')}
                  />
                </div>
                <Toggle checked={entries.smash} onChange={set('smash')}>
                  Smash Rift Blossom Branches when Enerchi runs short{' '}
                  <span className={hintClasses}>({ENERCHI_PER_BRANCH} Enerchi each)</span>
                </Toggle>
                {highest < MAX_BATTERY && (
                  <div className="grid grid-cols-2 items-end gap-3">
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
            <div className="space-y-5">
              {' '}
              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Battery levels</legend>
                <div className="grid grid-cols-3 items-end gap-3">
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
                  <div className="grid gap-2">
                    {hunted.map((n) => (
                      <ItemPicker
                        key={n}
                        inlineLabel
                        label={'Battery ' + n}
                        options={options.pagodaCheese}
                        value={entries.cheese[String(n)] ?? ''}
                        required
                        onChange={setCheese(n)}
                      />
                    ))}
                  </div>
                </div>
              </fieldset>
              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Training Grounds</legend>{' '}
                <label className={labelClasses}>
                  Training Grounds cheese
                  <NativeSelect value={outsideCheese} onChange={(e) => set('outsideCheese')(e.target.value)}>
                    {options.outsideCheese.map(({ type, name }) => (
                      <option key={type} value={type}>
                        {name}
                        {!trainingEnerchi[type] && ' (no sample)'}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <div className="grid gap-1.5">
                  <label className={labelClasses}>
                    Enerchi per hunt
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={measured}
                      aria-invalid={!valid}
                      aria-describedby="rate-source"
                      placeholder={estimate === undefined ? 'Your average' : estimate.toFixed(2)}
                      onChange={(e) => {
                        // Digits and one decimal point. A comma counts as the point, as many locales write "2,5".
                        const typed = cleanNumber(e.target.value, true, true);
                        // A lone point is the start of ".5". Anything else the field can't hold is left out.
                        if (validRate(typed) || typed === '.') set('measured')(typed);
                      }}
                    />
                  </label>
                  <span className={hintClasses} id="rate-source">
                    {!valid ? (
                      'Enter 0 or more.'
                    ) : measured !== '' ? (
                      <>
                        Using your average, including bonuses and misses.{' '}
                        <button type="button" className="source-link" onClick={() => set('measured')('')}>
                          Clear
                        </button>
                      </>
                    ) : !sample ? (
                      'No Enerchi sample for this cheese. Enter your average, including misses.'
                    ) : estimate === undefined ? (
                      'Pick a trap for an estimate or enter your average.'
                    ) : (
                      <>
                        Estimated from {formatNumber(sample.catches ?? 0)} catches. Enter your own average to replace
                        it.
                      </>
                    )}
                  </span>
                </div>
              </fieldset>
            </div>
          </div>
          <StartOver
            value={entries}
            empty={sameEntries(toSaved(entries), EMPTY_SAVED)}
            onClear={() => loadGear(EMPTY)}
            onRestore={loadGear}
            plan={toSaved(entries)}
          />
        </form>
      </CalculatorWorkspace>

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
      <NativeSelect value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {Array.from({ length: to - from + 1 }, (_, i) => to - i).map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

/** Why a battery level has no estimate, as the result's status says it. The headline says the same on the page. */
const noData = (row: { level: number; cheese: string }) =>
  `No Pagoda attraction data for ${row.cheese || 'that cheese'} at battery ${row.level}.`;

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
            No Pagoda attraction data for {row.cheese || 'that cheese'} at{' '}
            <strong className={strongClasses}>battery {row.level}</strong>.
          </p>
        ))}
        <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
          Pick another cheese for {missing.length === 1 ? 'that level' : 'those levels'} to see the cycle.
        </p>
      </>
    );
  }

  const { cycle, balance, perCycle, firstCharge } = result;

  return (
    <>
      <Metrics
        items={[
          ['Estimated hunts', formatNumber(cycle.totals.hunts)],
          [
            'Battery Fragments',
            cycle.totals.fragments === 0 && cycle.exact.fragments > 0 ? '<1' : formatNumber(cycle.totals.fragments),
          ],
        ]}
      />
      <p>
        {entry === exit ? `Hunt at battery ${entry}.` : `Enter at battery ${entry} and retreat after battery ${exit}.`}
      </p>
      <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
        <strong className={strongClasses}>First charge</strong>{' '}
        {firstCharge.short > 0 ? (
          <>
            You need {formatNumber(firstCharge.short)} more Enerchi
            {!firstCharge.stalled && (
              <>
                , about {formatCount(firstCharge.hunts, 'hunt')} with {outsideCheese}
              </>
            )}
            .
          </>
        ) : (
          <>You have the {formatNumber(balance.charge)} Enerchi you need.</>
        )}
      </p>
      <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
        <strong className={strongClasses}>Next charge</strong>{' '}
        {balance.net >= 0 ? (
          <>
            This cycle returns enough Enerchi for the next charge
            {wholeNet(balance.net) > 0 && <> with {formatNumber(wholeNet(balance.net))} Enerchi left over</>}.
          </>
        ) : (
          <>
            You’ll need {formatNumber(-wholeNet(balance.net))} more Enerchi
            {!perCycle.stalled && (
              <>
                , about {formatCount(perCycle.hunts, 'hunt')} with {outsideCheese}
              </>
            )}
            .
          </>
        )}
        {(firstCharge.stalled || perCycle.stalled) && (
          <>
            {' '}
            {(firstCharge.stalled && firstCharge.missing) || (perCycle.stalled && perCycle.missing)
              ? 'Enter your Enerchi per hunt to estimate time in the Training Grounds.'
              : 'At zero Enerchi per hunt, you can’t charge the battery in the Training Grounds.'}
          </>
        )}
      </p>
    </>
  );
}

function LevelTable({ cycle, cheeseName }: { cycle: WholeCycle; cheeseName: (type: string) => string }) {
  return (
    <TableRegion label="Battery levels" className="mt-6">
      <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
        <thead className="bg-zinc-50 dark:bg-zinc-800/50">
          <tr>
            <th scope="col" className={firstThClasses}>
              Battery
            </th>
            <th scope="col" className={leftThClasses}>
              Cheese
            </th>
            <th scope="col" className={thClasses}>
              Catch rate
            </th>
            <th scope="col" className={thClasses}>
              Hunts
            </th>
            <th scope="col" className={thClasses}>
              Cheese used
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
                <span className="sm:hidden">Battery </span>
                {row.level}
              </th>
              <td
                data-label="Cheese"
                data-wide=""
                className="px-3 py-3 text-sm whitespace-nowrap text-zinc-600 dark:text-zinc-400"
              >
                <PageLink href={itemPath(row.cheese)}>{cheeseName(row.cheese)}</PageLink>
              </td>
              <td data-label="Catch rate" className={tdClasses}>
                {percent(row.catchRate)}
              </td>
              <td data-label="Hunts" className={tdClasses}>
                {formatNumber(row.hunts)}
              </td>
              <td data-label="Cheese used" className={tdClasses}>
                {formatNumber(row.pieces)}
              </td>
              <td data-label="Battery Fragments" className={tdClasses}>
                {formatNumber(row.fragments)}
              </td>
              <td data-label="Enerchi" className={tdClasses}>
                {formatNumber(row.enerchi)}
              </td>
            </tr>
          ))}
          <tr>
            <th scope="row" colSpan={3} className={clsx(firstTdClasses, 'text-left font-semibold')}>
              Total
            </th>
            <td data-label="Hunts" className={totalTdClasses}>
              {formatNumber(cycle.totals.hunts)}
            </td>
            <td data-label="Cheese used" className={totalTdClasses}>
              {formatNumber(cycle.totals.pieces)}
            </td>
            <td data-label="Battery Fragments" className={totalTdClasses}>
              {formatNumber(cycle.totals.fragments)}
            </td>
            <td data-label="Enerchi" className={totalTdClasses}>
              {formatNumber(Math.floor(cycle.exact.enerchi + 1e-9))}
            </td>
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
    // Rounded down like the shortfall, so the rows add up to the Short line.
    { key: 'mice', label: 'Dropped by mice in the Pagoda', value: Math.floor(balance.fromMice + 1e-9) },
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
                  <PageLink href={itemPath(row.cheese)}>{cheeseName(row.cheese)}</PageLink>
                </th>
                <td className={tdClasses}>{signed(-row.pieces)}</td>
              </tr>
            ))}
            {cycle.loot.map((row) => (
              <tr key={row.type}>
                <th scope="row" className={rowHeaderClasses}>
                  <PageLink href={itemPath(row.type)}>{LOOT_NAME.get(row.type)}</PageLink>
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
          <>You have enough for the repairs ({formatNumber(repair.totals.fragments)} Battery Fragments).</>
        ) : repair.cycles === undefined ? (
          <>You need {formatNumber(repair.fragmentsShort)} more Battery Fragments. This cycle earns none.</>
        ) : (
          <>
            You need {formatNumber(repair.fragmentsShort)} more Battery Fragments. Allow {formatNumber(repair.cycles)}{' '}
            {repair.cycles === 1 ? 'cycle' : 'cycles'} at this rate.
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
        At battery level 10, a catch costs {top.catch} Enerchi, a miss costs {top.miss}, and a pillage costs{' '}
        {top.pillage}. The estimate assumes mice pillage on a quarter of misses. A{' '}
        <PageLink href={itemPath('shielding_trinket')}>Shielding Charm</PageLink> prevents pillaging. The battery drops
        a level when that level’s Enerchi runs out. Retreating returns half the remaining Enerchi. The{' '}
        <PageLink href={itemPath('rift_furoma_energy_trinket')}>Enerchi Charm</PageLink> adds 2 Enerchi per catch. The{' '}
        <PageLink href={itemPath('rift_super_furoma_energy_trinket')}>Super Enerchi Charm</PageLink> adds 5. The{' '}
        <PageLink href={itemPath('furoma_rift_energy_base')}>Enerchi Induction Base</PageLink> adds 2 when a mouse drops
        Enerchi. <PageLink href={itemPath('unstable_broom_convertible')}>Unstable Brooms</PageLink> hold 25 to 300
        Enerchi, so they aren't counted.
      </p>
      <p className={noteClasses}>
        Attraction and drop rates come from <PageLink href="https://www.mhct.win/">MHCT</PageLink>.
      </p>
    </section>
  );
}
