'use client';

import clsx from 'clsx';
import React, { useMemo } from 'react';

import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { PageLink } from '@/components/page-link';
import { HEADLINE_PANEL } from '@/components/panel';
import { buildCatalog, type Catalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import type { Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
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
  BOSS,
  CONDENSER_BASE,
  DUAL_MODE_BASES,
  EMPTY_BAG,
  catchGainFor,
  LEVELS,
  oddsFor,
  plan,
  toStep,
  type Bag,
  type Level,
  type LootRates,
  type Plan,
  type Stall,
  type Step,
} from './calc';
import { LOCATION } from './data';

type Side = 'arcane' | 'shadow' | 'draconic';

interface Entries {
  arcane: string;
  shadow: string;
  draconic: string;
  base: string;
  charm: string;
  goldenShield: boolean;
  riftstalker: boolean;
  bonusPower: number | undefined;
  bonusLuck: number | undefined;
  bag: Record<keyof Bag, number | undefined>;
  targetScales: number | undefined;
  /** Percent, or -1 to leave the Fire Bowl out. */
  fuelAt: number;
  magicEssence: boolean;
  superBrie: boolean;
}

const EMPTY: Entries = {
  arcane: '',
  shadow: '',
  draconic: '',
  base: '',
  charm: '',
  goldenShield: true,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  bag: { ...EMPTY_BAG },
  targetScales: 300,
  fuelAt: 80,
  magicEssence: true,
  superBrie: true,
};

const FUEL_OPTIONS = [
  { value: -1, label: 'Don’t light it' },
  { value: 35, label: 'At 35% (Storm medium)' },
  { value: 50, label: 'At 50%' },
  { value: 80, label: 'At 80% (Storm high)' },
  { value: 90, label: 'At 90%' },
  { value: 100, label: 'At 100% (Storm max)' },
];

const optionalNumber = (value: unknown) => value === undefined || (typeof value === 'number' && Number.isFinite(value));

/** A cleared number as saved: null, since JSON leaves undefined out and a field that's left out takes its default. */
type Cleared<T> = { [K in keyof T]: Exclude<T[K], undefined> | (undefined extends T[K] ? null : never) };
type Saved = Omit<Cleared<Entries>, 'bag'> & { bag: Cleared<Entries['bag']> };

const swap = (value: object, empty: null | undefined) =>
  Object.fromEntries(Object.entries(value).map(([key, field]) => [key, field ?? empty]));
const toSaved = (entries: Entries) => ({ ...swap(entries, null), bag: swap(entries.bag, null) }) as Saved;
const fromSaved = (saved: Saved) =>
  ({ ...swap(saved, undefined), bag: saved.bag && swap(saved.bag, undefined) }) as Entries;

const EMPTY_SAVED = toSaved(EMPTY);

/** Entries saved on an earlier visit, if they still make sense. */
function parseEntries(saved: unknown): Saved | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const partial: Partial<Entries> = fromSaved(saved as Saved);
  const entries: Entries = { ...EMPTY, ...partial, bag: { ...EMPTY.bag, ...partial.bag } };
  const valid =
    [entries.arcane, entries.shadow, entries.draconic, entries.base, entries.charm].every(
      (value) => typeof value === 'string',
    ) &&
    [entries.goldenShield, entries.riftstalker, entries.magicEssence, entries.superBrie].every(
      (value) => typeof value === 'boolean',
    ) &&
    [entries.bonusPower, entries.bonusLuck, entries.targetScales, ...Object.values(entries.bag)].every(
      optionalNumber,
    ) &&
    FUEL_OPTIONS.some((option) => option.value === entries.fuelAt);
  return valid ? toSaved(entries) : undefined;
}

const BAG_FIELDS: { key: keyof Bag; label: string; type: string }[] = [
  { key: 'gruyere', label: 'Glowing Gruyere', type: 'glowing_gruyere_cheese' },
  { key: 'windyPotion', label: 'Windy Potion', type: 'wind_cheese_potion' },
  { key: 'rainyPotion', label: 'Rainy Potion', type: 'rain_cheese_potion' },
  { key: 'windyCheese', label: 'Windy Cheese', type: 'wind_cheese' },
  { key: 'rainyCheese', label: 'Rainy Cheese', type: 'rain_cheese' },
  { key: 'arcanevine', label: 'Arcanevine', type: 'arcanevine_crafting_item' },
  { key: 'shadowvine', label: 'Shadowvine', type: 'shadowvine_crafting_item' },
  { key: 'dragonvine', label: 'Dragonvine Cheese', type: 'dragonvine_cheese' },
  { key: 'scales', label: 'Dragon Scale', type: 'dragon_scale_crafting_item' },
];

const itemHref = (type: string) => `/items/${type.replaceAll('_', '-')}`;

const thClasses = 'px-3 py-3 text-right text-sm font-semibold text-zinc-950 dark:text-white';
const leftThClasses = 'px-3 py-3 text-left text-sm font-semibold text-zinc-950 dark:text-white';
const firstThClasses = 'py-3 pr-3 pl-4 text-left text-sm font-semibold text-zinc-950 sm:pl-6 dark:text-white';
const tdClasses = 'whitespace-nowrap px-3 py-3 text-right text-sm tabular-nums text-zinc-600 dark:text-zinc-400';
const firstTdClasses = 'py-3 pr-3 pl-4 text-left text-sm font-normal text-zinc-950 sm:pl-6 dark:text-white';
const tableWrapClasses =
  'overflow-x-auto rounded-2xl bg-white shadow-xs ring-1 ring-zinc-200 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:bg-zinc-900 dark:ring-zinc-800';
const strongClasses = 'font-semibold text-zinc-950 dark:text-white';

const hunts = (value: number) => formatNumber(Math.ceil(value - 1e-9));
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const signedPercent = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(value * 100).toFixed(2)}%`;

interface Phases {
  wind: Record<Level, Step>;
  rain: Record<Level, Step>;
  storm: Record<Level, Step>;
  gruyere: { catchRate: number; side: Side };
}

/** The entries that change catch rates. */
type Equipment = Pick<
  Entries,
  'arcane' | 'shadow' | 'draconic' | 'base' | 'charm' | 'goldenShield' | 'riftstalker' | 'bonusPower' | 'bonusLuck'
>;

/** Each phase's catch rate and intensity change with the hunter's traps, or undefined until every trap is picked. */
function phasesFor(catalog: Catalog, entries: Equipment): Phases | undefined {
  const catchGain = catchGainFor(entries.base);
  const base: Setup = {
    ...EMPTY_SETUP,
    location: LOCATION,
    base: entries.base,
    charm: entries.charm,
    goldenShield: entries.goldenShield,
    riftstalker: entries.riftstalker,
    bonusPower: entries.bonusPower ?? 0,
    bonusLuck: entries.bonusLuck ?? 0,
  };
  const side = (weapon: string, element: string, cheese: string, boss: string) => {
    const result: Partial<Record<Level, Step>> = {};
    for (const level of LEVELS) {
      const odds = oddsFor(catalog, { ...base, weapon, cheese, stage: `${element} ${level}` }, boss);
      if (!odds) return undefined;
      result[level] = toStep(odds, catchGain, boss);
    }
    return result as Record<Level, Step>;
  };
  if (!entries.base) return undefined;
  const wind = side(entries.arcane, 'Wind', 'wind_cheese', BOSS.wind);
  const rain = side(entries.shadow, 'Rain', 'rain_cheese', BOSS.rain);
  const storm = side(entries.draconic, 'Storm', 'dragonvine_cheese', BOSS.storm);
  if (!wind || !rain || !storm) return undefined;

  // Glowing Gruyere draws the same mice in every phase; hunt it with whichever trap catches them best.
  let gruyere = { catchRate: 0, side: 'arcane' as Side };
  for (const trap of ['arcane', 'shadow', 'draconic'] as const) {
    const odds = oddsFor(catalog, { ...base, weapon: entries[trap], cheese: 'glowing_gruyere_cheese', stage: '-' });
    if (odds && odds.catch > gruyere.catchRate) gruyere = { catchRate: odds.catch, side: trap };
  }
  return { wind, rain, storm, gruyere };
}

export function MoussuPicchuCalculator({ data, loot }: { data: RawCatchRateData; loot: LootRates }) {
  const catalog = useMemo(() => buildCatalog(data), [data]);
  const [saved, setSaved] = useStoredState('mouse.rip:moussu-picchu-calculator', EMPTY_SAVED, parseEntries);
  const entries = useMemo(() => fromSaved(saved), [saved]);
  const setEntries = (update: (current: Entries) => Entries) =>
    setSaved((current) => toSaved(update(fromSaved(current))));
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));
  const setBag = (key: keyof Bag) => (value: number | undefined) =>
    setEntries((current) => ({ ...current, bag: { ...current.bag, [key]: value } }));

  return <Calculator catalog={catalog} loot={loot} entries={entries} set={set} setBag={setBag} />;
}

function Calculator({
  catalog,
  loot,
  entries,
  set,
  setBag,
}: {
  catalog: Catalog;
  loot: LootRates;
  entries: Entries;
  set: <K extends keyof Entries>(key: K) => (value: Entries[K]) => void;
  setBag: (key: keyof Bag) => (value: number | undefined) => void;
}) {
  const weapons = useMemo(() => {
    const byType = (powerType: string): PickerOption[] =>
      [...catalog.weapons.values()]
        .filter((item) => item.powerType === powerType)
        .map((item) => ({ value: item.type, name: item.name, image: itemImageUrl(item.type) }));
    return { arcane: byType('arcane'), shadow: byType('shadow'), draconic: byType('draconic') };
  }, [catalog]);
  const bases = useMemo<PickerOption[]>(
    () =>
      [...catalog.bases.values()].map((item) => ({
        value: item.type,
        name: item.name,
        image: itemImageUrl(item.type),
      })),
    [catalog],
  );
  const charms = useMemo<PickerOption[]>(
    () =>
      [...catalog.charms.values()].map((item) => ({
        value: item.type,
        name: item.name,
        image: itemImageUrl(item.type),
      })),
    [catalog],
  );

  // Fifteen estimates, so they only rerun when the gear changes, not the goal or the bag.
  const { arcane, shadow, draconic, base, charm, goldenShield, riftstalker, bonusPower, bonusLuck } = entries;
  const phases = useMemo(
    () =>
      phasesFor(catalog, { arcane, shadow, draconic, base, charm, goldenShield, riftstalker, bonusPower, bonusLuck }),
    [catalog, arcane, shadow, draconic, base, charm, goldenShield, riftstalker, bonusPower, bonusLuck],
  );
  const { bag: entriesBag, targetScales, fuelAt, magicEssence, superBrie } = entries;
  const result = useMemo(() => {
    if (!phases) return undefined;
    const bag = Object.fromEntries(
      Object.entries(entriesBag).map(([key, value]) => [key, Math.max(0, value ?? 0)]),
    ) as unknown as Bag;
    return plan({
      wind: phases.wind,
      rain: phases.rain,
      storm: phases.storm,
      gruyereCatchRate: phases.gruyere.catchRate,
      targetScales: targetScales ?? 0,
      fuelAt: fuelAt < 0 ? null : fuelAt / 100,
      magicEssence,
      superBrie,
      bag,
      loot,
    });
  }, [phases, entriesBag, targetScales, fuelAt, magicEssence, superBrie, loot]);

  const trapName = (side: Side) => catalog.weapons.get(entries[side])?.name ?? '';
  const condenser = entries.base === CONDENSER_BASE;

  return (
    <>
      <form className="space-y-5" aria-label="Moussu Picchu calculator" onSubmit={(e) => e.preventDefault()}>
        <div className="grid gap-5 lg:grid-cols-2">
          <fieldset className={clsx(cardClasses, 'space-y-4')}>
            <legend className="sr-only">Your traps</legend>
            <ItemPicker
              label="Arcane trap (Windy Cheese)"
              options={weapons.arcane}
              value={entries.arcane}
              onChange={set('arcane')}
            />
            <ItemPicker
              label="Shadow trap (Rainy Cheese)"
              options={weapons.shadow}
              value={entries.shadow}
              onChange={set('shadow')}
            />
            <ItemPicker
              label="Draconic trap (Dragonvine Cheese)"
              options={weapons.draconic}
              value={entries.draconic}
              onChange={set('draconic')}
            />
            <ItemPicker label="Base" options={bases} value={entries.base} onChange={set('base')} />
            <ItemPicker
              label="Charm"
              options={charms}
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
            {DUAL_MODE_BASES.has(entries.base) ? (
              <p className={hintClasses}>
                The plan uses Forecasting Mode, which doubles the intensity each catch adds.
              </p>
            ) : (
              entries.base &&
              entries.base !== 'forecaster_base' &&
              entries.base !== CONDENSER_BASE && (
                <p className={hintClasses}>
                  The <PageLink href={itemHref('forecaster_base')}>Forecaster Base</PageLink> doubles the intensity each
                  catch adds.
                </p>
              )
            )}
          </fieldset>

          <div className="space-y-5">
            <fieldset className={clsx(cardClasses, 'space-y-4')}>
              <legend className="sr-only">Goal</legend>
              <NumberField
                label="Dragon Scales wanted"
                value={entries.targetScales}
                min={0}
                max={100000}
                onChange={set('targetScales')}
              />
              <label className={labelClasses}>
                Light the Fire Bowl
                <select
                  className={fieldClasses}
                  value={entries.fuelAt}
                  onChange={(event) => set('fuelAt')(Number(event.target.value))}
                >
                  {FUEL_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-col gap-2">
                <Toggle checked={entries.magicEssence} onChange={set('magicEssence')}>
                  Craft Dragonvine with Magic Essence <span className={hintClasses}>(5 cheese a craft, not 3)</span>
                </Toggle>
                <Toggle checked={entries.superBrie} onChange={set('superBrie')}>
                  Make Windy and Rainy with SUPER|brie+ <span className={hintClasses}>(3 a potion, not 2)</span>
                </Toggle>
              </div>
            </fieldset>

            <fieldset className={cardClasses}>
              <legend className="sr-only">In your inventory</legend>
              <p className="mb-3 text-sm font-medium text-zinc-950 dark:text-white">In your inventory</p>
              <div className="grid grid-cols-2 gap-3">
                {BAG_FIELDS.map((field) => (
                  <NumberField
                    key={field.key}
                    label={field.label}
                    value={entries.bag[field.key]}
                    min={0}
                    max={1_000_000}
                    onChange={setBag(field.key)}
                  />
                ))}
              </div>
            </fieldset>
          </div>
        </div>
      </form>

      {/* Stays mounted while empty so screen readers announce the first result. */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className={result ? `mt-6 p-5 text-base/7 text-zinc-700 dark:text-zinc-300 ${HEADLINE_PANEL}` : undefined}
      >
        {result && condenser && !result.complete ? (
          <>
            <p>
              <strong className={strongClasses}>The Storm Condenser Base stops intensity from rising</strong>, so wind
              and rain never climb and there&apos;s no route to plan.
            </p>
            <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
              To plan a run, pick another base, such as the{' '}
              <PageLink href={itemHref('forecaster_base')}>Forecaster Base</PageLink>.
            </p>
          </>
        ) : result ? (
          <Headline result={result} target={entries.targetScales ?? 0} />
        ) : null}
        {result && !result.complete && !condenser && EXTRA_SCALE_TRAPS.has(entries.draconic) && (
          <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
            The extra Dragon Scale the {catalog.weapons.get(entries.draconic)?.name ?? 'trap'} adds when one drops
            isn&apos;t counted, so you may need fewer hunts.
          </p>
        )}
      </div>

      {!result && (
        <p className="mt-6 text-sm/6 text-zinc-600 dark:text-zinc-400">
          Pick an Arcane, Shadow, and Draconic trap and a base to see your plan.
        </p>
      )}

      {result && phases && !result.complete && !condenser && Number.isFinite(result.totalHunts) && (
        <>
          <RouteTable result={result} phases={phases} trapName={trapName} />
          <ShoppingTable result={result} bag={entries.bag} />
        </>
      )}
      {phases && <PhaseTable phases={phases} condenser={condenser} />}
    </>
  );
}

// The game says these "can rip an additional Dragon Scale" without saying how often or from which mice, and the
// scale rates here are averages over each phase's mice, so the bonus isn't modelled rather than guessed at.
const EXTRA_SCALE_TRAPS = new Set([
  'storm_wrought_ballista_weapon',
  'chrome_storm_wrought_ballista_weapon',
  'geyser_draconic_weapon',
  'chrome_dragon_slayer_cannon_weapon',
  'dragon_devastator_multicannon_weapon',
]);

const ELEMENT_NAME: Record<Stall['element'], string> = { wind: 'Wind', rain: 'Rain', storm: 'Storm' };

function Headline({ result, target }: { result: Plan; target: number }) {
  if (result.complete) {
    if (target <= 0) return <p>To see a plan, enter how many Dragon Scales you want.</p>;
    return (
      <p>
        You already have the <strong className={strongClasses}>{formatNumber(target)}</strong> Dragon Scales you want,
        so you don&apos;t need to hunt.
      </p>
    );
  }
  if (result.stalls.length > 0) {
    return (
      <>
        {result.stalls.map((stall) => (
          <p key={stall.element}>
            <strong className={strongClasses}>
              {ELEMENT_NAME[stall.element]} stalls at {stall.level}
            </strong>
            : this setup loses intensity there, so {stall.element} never reaches 100%.
          </p>
        ))}
        <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
          Try a stronger trap or more luck for that phase, or the Forecaster Base
          {result.stalls.some((stall) => stall.element === 'storm') && <>, or light the Fire Bowl sooner</>}. The phase
          table below shows how much intensity each phase gains or loses per hunt.
        </p>
      </>
    );
  }
  if (!Number.isFinite(result.totalHunts)) {
    return (
      <p>
        With these traps one step never finishes: a trap catches nothing there. The phase table below shows each
        phase&apos;s catch rate.
      </p>
    );
  }
  return (
    <>
      <p>
        Reaching <strong className={strongClasses}>{formatNumber(target)}</strong> Dragon Scales takes about{' '}
        <strong className={strongClasses}>{hunts(result.totalHunts)}</strong> hunts from here.
      </p>
      <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
        Wind and rain meet at about {percent(result.equalisedAt)}
        {result.fuel > 0 && <>, and the Fire Bowl burns about {hunts(result.fuel)} Fire Bowl Fuel</>}.
      </p>
    </>
  );
}

function RouteTable({ result, phases, trapName }: { result: Plan; phases: Phases; trapName: (side: Side) => string }) {
  const strongArcane = result.stronger === 'arcane';
  const arcaneStep = {
    key: 'arcanevine',
    what: (
      <>
        Collect <PageLink href={itemHref('arcanevine_crafting_item')}>Arcanevine</PageLink>
        {!strongArcane && <> until wind reaches 100%</>}
      </>
    ),
    cheese: 'wind_cheese',
    cheeseName: 'Windy Cheese',
    trap: trapName('arcane'),
    hunts: result.arcanevineHunts,
  };
  const shadowStep = {
    key: 'shadowvine',
    what: (
      <>
        Collect <PageLink href={itemHref('shadowvine_crafting_item')}>Shadowvine</PageLink>
        {strongArcane && <> until rain reaches 100%</>}
      </>
    ),
    cheese: 'rain_cheese',
    cheeseName: 'Rainy Cheese',
    trap: trapName('shadow'),
    hunts: result.shadowvineHunts,
  };
  const rows = [
    {
      key: 'potions',
      what: (
        <>
          Collect <PageLink href={itemHref('wind_cheese_potion')}>Windy</PageLink> and{' '}
          <PageLink href={itemHref('rain_cheese_potion')}>Rainy Potions</PageLink>
        </>
      ),
      cheese: 'glowing_gruyere_cheese',
      cheeseName: 'Glowing Gruyere',
      trap: trapName(phases.gruyere.side),
      hunts: result.potionHunts,
    },
    ...(strongArcane ? [arcaneStep, shadowStep] : [shadowStep, arcaneStep]),
    {
      key: 'equalise',
      what: <>Bring {strongArcane ? 'wind up to rain' : 'rain up to wind'}</>,
      cheese: strongArcane ? 'wind_cheese' : 'rain_cheese',
      cheeseName: strongArcane ? 'Windy Cheese' : 'Rainy Cheese',
      trap: trapName(strongArcane ? 'arcane' : 'shadow'),
      hunts: result.equaliseHunts,
    },
    {
      key: 'storm',
      what: <>Climb to Storm max</>,
      cheese: 'dragonvine_cheese',
      cheeseName: 'Dragonvine Cheese',
      trap: trapName('draconic'),
      hunts: result.stormClimbHunts,
    },
    {
      key: 'scales',
      what: (
        <>
          Collect <PageLink href={itemHref('dragon_scale_crafting_item')}>Dragon Scales</PageLink> at Storm max
        </>
      ),
      cheese: 'dragonvine_cheese',
      cheeseName: 'Dragonvine Cheese',
      trap: trapName('draconic'),
      hunts: result.scaleHunts,
    },
  ].filter((row) => row.hunts > 0);

  return (
    <div
      // A box that scrolls sideways has to take focus to be scrolled from the keyboard; the lint rule doesn't
      // know that case.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      role="region"
      aria-label="Steps"
      className={clsx('mt-6', tableWrapClasses)}
    >
      <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
        <thead className="bg-zinc-50 dark:bg-zinc-800/50">
          <tr>
            <th scope="col" className={firstThClasses}>
              Step
            </th>
            <th scope="col" className={leftThClasses}>
              Cheese and trap
            </th>
            <th scope="col" className={thClasses}>
              Hunts
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {rows.map((row, index) => (
            <tr key={row.key}>
              <th scope="row" className={firstTdClasses}>
                <span className="mr-2 text-zinc-500 tabular-nums dark:text-zinc-400">{index + 1}.</span>
                {row.what}
              </th>
              <td className="px-3 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                <PageLink href={itemHref(row.cheese)}>{row.cheeseName}</PageLink>
                {row.trap && <>, {row.trap}</>}
              </td>
              <td className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>{hunts(row.hunts)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ShoppingTable({ result, bag }: { result: Plan; bag: Entries['bag'] }) {
  const rows = BAG_FIELDS.map((field) => ({ ...field, need: result.needs[field.key] })).filter(
    (row) => row.need.needed > 0,
  );
  return (
    <div
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      role="region"
      aria-label="What you need"
      className={clsx('mt-6', tableWrapClasses)}
    >
      <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
        <thead className="bg-zinc-50 dark:bg-zinc-800/50">
          <tr>
            <th scope="col" className={firstThClasses}>
              Item
            </th>
            <th scope="col" className={thClasses}>
              Needed
            </th>
            <th scope="col" className={thClasses}>
              In inventory
            </th>
            <th scope="col" className={thClasses}>
              Still to get
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className={clsx(firstTdClasses, 'whitespace-nowrap')}>
                <PageLink href={itemHref(row.type)}>{row.label}</PageLink>
              </th>
              <td className={tdClasses}>{hunts(row.need.needed)}</td>
              <td className={tdClasses}>{formatNumber(bag[row.key] ?? 0)}</td>
              <td className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                {row.need.short > 0 ? hunts(row.need.short) : '—'}
              </td>
            </tr>
          ))}
          {result.fuel > 0 && (
            <tr>
              <th scope="row" className={clsx(firstTdClasses, 'whitespace-nowrap')}>
                <PageLink href={itemHref('tiki_fuel_stat_item')}>Fire Bowl Fuel</PageLink>
              </th>
              <td className={tdClasses}>{hunts(result.fuel)}</td>
              <td className={tdClasses}>—</td>
              <td className={tdClasses}>—</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function PhaseTable({ phases, condenser }: { phases: Phases; condenser: boolean }) {
  const groups = [
    { element: 'Wind', cheese: 'Windy Cheese', steps: phases.wind, boss: BOSS.wind, bossName: 'Wind Warrior' },
    { element: 'Rain', cheese: 'Rainy Cheese', steps: phases.rain, boss: BOSS.rain, bossName: 'Rainmancer' },
    {
      element: 'Storm',
      cheese: 'Dragonvine Cheese',
      steps: phases.storm,
      boss: BOSS.storm,
      bossName: 'Ful’Mina, The Mountain Queen',
    },
  ];
  return (
    <section className="mt-8" aria-labelledby="mopi-phases">
      <h2 id="mopi-phases" className="text-base font-semibold text-zinc-950 dark:text-white">
        Your traps in each phase
      </h2>
      <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
        {condenser ? (
          <>With the Storm Condenser Base, a catch doesn&apos;t raise its element. </>
        ) : (
          <>
            Each catch raises its element by 3%, or 6% with the Forecaster Base (or a Chrome Stormcaster or Ultimate
            Chrome Base in Forecasting Mode).{' '}
          </>
        )}
        A miss takes 2%, or{' '}
        {groups.map((group, index) => (
          <React.Fragment key={group.boss}>
            {index > 0 && (index === groups.length - 1 ? ', and ' : ', ')}
            {group.boss === BOSS.storm ? '15%' : '10%'} against{' '}
            <PageLink href={`/mice/${group.boss.replaceAll('_', '-')}`}>{group.bossName}</PageLink>
          </React.Fragment>
        ))}
        ; a hunt that attracts nothing takes 3%. The element you aren’t raising drops 3% for each catch, 2% for each
        miss, and 3% when nothing is attracted. A lit Fire Bowl stops Dragonvine hunts from losing intensity.
      </p>
      <div
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        role="region"
        aria-label="Catch rate by phase"
        className={clsx('mt-4', tableWrapClasses)}
      >
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Phase
              </th>
              <th scope="col" className={thClasses}>
                Catches
              </th>
              <th scope="col" className={thClasses}>
                Intensity per hunt
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {groups.flatMap((group) =>
              LEVELS.map((level) => {
                const step = group.steps[level];
                return (
                  <tr key={`${group.element}-${level}`}>
                    <th scope="row" className={clsx(firstTdClasses, 'whitespace-nowrap')}>
                      {group.element} {level} <span className="text-zinc-500 dark:text-zinc-400">({group.cheese})</span>
                    </th>
                    <td className={tdClasses}>{percent(step.catchRate)}</td>
                    <td className={clsx(tdClasses, step.gain < 0 && 'text-rose-700 dark:text-rose-400')}>
                      {signedPercent(step.gain)}
                    </td>
                  </tr>
                );
              }),
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm/6 text-zinc-600 dark:text-zinc-400">
        Attraction and drop rates come from <PageLink href="https://www.mhct.win/">MHCT</PageLink>. Glowing Gruyere
        draws the same mice everywhere, so the potion step uses whichever of your traps catches them best.
      </p>
    </section>
  );
}
