'use client';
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
  firstThClasses,
  gearPrompt,
  hintClasses,
  labelClasses,
  leftThClasses,
  mousePath,
  rowHeaderClasses,
  strongClasses,
  tdClasses,
  thClasses,
  totalRowClasses,
  withinRange,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { buildCatalog, type Catalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import type { Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import { optionalNumber, sameEntries, swapCleared, type SavedEntries } from '@/lib/saved-entries';
import { useStoredState } from '@/lib/use-stored-state';
import { formatCount, formatNumber } from '@/utils';

import { NumberField, Toggle } from '../catch-rate-estimator/fields';
import {
  BOSS,
  CONDENSER_BASE,
  DUAL_MODE_BASES,
  EMPTY_BAG,
  catchGainFor,
  LEVELS,
  oddsFor,
  plan,
  routeHunts,
  toStep,
  type Bag,
  type Level,
  type Plan,
  type Stall,
  type Step,
} from './calc';
import { LOCATION, type StormLoot } from './data';

type Side = 'arcane' | 'shadow' | 'draconic';

interface Entries extends RegionalBonuses {
  arcane: string;
  shadow: string;
  draconic: string;
  base: string;
  charm: string;
  bag: Record<keyof Bag, number | undefined>;
  targetScales: number | undefined;
  scaleBonus: boolean;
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
  bonuses: [],
  dragonsMight: false,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  umbraFloor: 0,
  bag: { ...EMPTY_BAG },
  targetScales: 300,
  scaleBonus: false,
  fuelAt: 80,
  magicEssence: true,
  superBrie: true,
};

const FUEL_OPTIONS = [
  { value: -1, label: "Don't light it" },
  { value: 35, label: 'At 35% (Storm medium)' },
  { value: 50, label: 'At 50%' },
  { value: 80, label: 'At 80% (Storm high)' },
  { value: 90, label: 'At 90%' },
  { value: 100, label: 'At 100% (Storm max)' },
];

/** The inventory is a group of number fields inside the entries, so its cleared numbers are saved as null too. */
type Saved = Omit<SavedEntries<Entries>, 'bag'> & { bag: SavedEntries<Entries['bag']> };

const toSaved = (entries: Entries) => ({ ...swapCleared(entries, null), bag: swapCleared(entries.bag, null) }) as Saved;
const fromSaved = (saved: Saved) =>
  ({ ...swapCleared(saved, undefined), bag: saved.bag && swapCleared(saved.bag, undefined) }) as Entries;

export const EMPTY_SAVED = toSaved(EMPTY);

/**
 * Entries saved on an earlier visit or carried by a link, if they still make sense. Each number is held to its
 * field's range.
 */
export function parseEntries(saved: unknown): Saved | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const partial: Partial<Entries> = fromSaved(saved as Saved);
  const entries: Entries = { ...EMPTY, ...partial, bag: { ...EMPTY.bag, ...partial.bag } };
  const valid =
    validBonuses(entries) &&
    [entries.arcane, entries.shadow, entries.draconic, entries.base, entries.charm].every(
      (value) => typeof value === 'string',
    ) &&
    [entries.goldenShield, entries.riftstalker, entries.magicEssence, entries.superBrie, entries.scaleBonus].every(
      (value) => typeof value === 'boolean',
    ) &&
    [entries.bonusPower, entries.bonusLuck, entries.targetScales, ...Object.values(entries.bag)].every(
      optionalNumber,
    ) &&
    FUEL_OPTIONS.some((option) => option.value === entries.fuelAt);
  if (!valid) return undefined;
  return toSaved(
    bonusesWithinRange({
      ...entries,
      targetScales: withinRange(entries.targetScales, 0, 100_000),
      bag: Object.fromEntries(
        Object.entries(entries.bag).map(([key, count]) => [key, withinRange(count, 0, 1_000_000)]),
      ) as Entries['bag'],
    }),
  );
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
type Equipment = Pick<Entries, 'arcane' | 'shadow' | 'draconic' | 'base' | 'charm' | keyof RegionalBonuses>;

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
    bonuses: entries.bonuses,
    extras: { dragonsMight: entries.dragonsMight, umbraFloor: entries.umbraFloor },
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

export function MoussuPicchuCalculator({ data, loot }: { data: RawCatchRateData; loot: StormLoot }) {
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

  return (
    <Calculator
      catalog={catalog}
      loot={loot}
      entries={entries}
      set={set}
      loadGear={(changes) => setSaved((current) => toSaved({ ...fromSaved(current), ...changes }))}
      setBag={setBag}
    />
  );
}

function Calculator({
  loadGear,
  catalog,
  loot,
  entries,
  set,
  setBag,
}: {
  catalog: Catalog;
  loot: StormLoot;
  entries: Entries;
  loadGear: (changes: Partial<Entries>) => void;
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
  const {
    arcane,
    shadow,
    draconic,
    base,
    charm,
    goldenShield,
    riftstalker,
    bonuses,
    dragonsMight,
    bonusPower,
    umbraFloor,
    bonusLuck,
  } = entries;
  const phases = useMemo(
    () =>
      phasesFor(catalog, {
        arcane,
        shadow,
        draconic,
        base,
        charm,
        goldenShield,
        riftstalker,
        bonuses,
        dragonsMight,
        bonusPower,
        umbraFloor,
        bonusLuck,
      }),
    [
      catalog,
      arcane,
      shadow,
      draconic,
      base,
      charm,
      goldenShield,
      riftstalker,
      bonuses,
      dragonsMight,
      bonusPower,
      umbraFloor,
      bonusLuck,
    ],
  );
  const { bag: entriesBag, targetScales, fuelAt, magicEssence, superBrie } = entries;
  const eligible = EXTRA_SCALE_TRAPS.has(draconic);
  const climbs = useMemo(() => {
    if (!phases) return undefined;
    const bag = Object.fromEntries(
      Object.entries(entriesBag).map(([key, value]) => [key, Math.max(0, value ?? 0)]),
    ) as unknown as Bag;
    const input = {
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
    };
    return {
      observed: plan(input),
      bonus: eligible ? plan({ ...input, loot: { ...loot, scales: loot.withBonus } }) : undefined,
    };
  }, [phases, entriesBag, targetScales, fuelAt, magicEssence, superBrie, loot, eligible]);
  const result = entries.scaleBonus && climbs?.bonus ? climbs.bonus : climbs?.observed;

  const trapName = (side: Side) => catalog.weapons.get(entries[side])?.name ?? '';
  const condenser = entries.base === CONDENSER_BASE;
  const gear = {
    'an Arcane weapon': entries.arcane,
    'a Shadow weapon': entries.shadow,
    'a Draconic weapon': entries.draconic,
    'a base': entries.base,
  };

  return (
    <>
      <CalculatorWorkspace
        location="moussu-picchu"
        title="Your climb"
        figure={
          result && !condenser && !result.complete && !result.stalls.length && Number.isFinite(result.totalHunts)
            ? formatCount(routeHunts(result), 'hunt')
            : undefined
        }
        message={result ? noRoute(result, entries.targetScales ?? 0, condenser) : gearPrompt(gear)}
        longForm
        breakdown={phases ? 'Hunts by step' : undefined}
        summary={
          <>
            {result && condenser && !result.complete ? (
              <>
                <p>
                  <strong className={strongClasses}>{CONDENSER_STOPS}</strong>
                </p>
                <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
                  Try another base, such as the <PageLink href={itemPath('forecaster_base')}>Forecaster Base</PageLink>.
                </p>
              </>
            ) : result ? (
              <Headline result={result} target={entries.targetScales ?? 0} />
            ) : null}
            {climbs?.bonus &&
              !climbs.observed.complete &&
              !condenser &&
              Number.isFinite(climbs.bonus.totalHunts) &&
              Number.isFinite(climbs.observed.totalHunts) && (
                <p className="mt-2 border-t border-(--line) pt-2 text-sm/6">
                  {entries.scaleBonus ? (
                    <>
                      This includes the bonus. Using recorded rates alone takes{' '}
                      {formatNumber(routeHunts(climbs.observed))} hunts.
                    </>
                  ) : (
                    <>
                      With one extra scale per drop, your {trapName('draconic')} would take about{' '}
                      <strong>{formatNumber(routeHunts(climbs.bonus))} hunts</strong>.
                    </>
                  )}
                </p>
              )}
            {!result && <GearPrompt required={gear} />}
          </>
        }
      >
        <form className="space-y-5" aria-label="Moussu Picchu calculator" onSubmit={(e) => e.preventDefault()}>
          <GearLoader
            entries={entries}
            onChange={loadGear}
            example={{
              shadow: 'dark_magic_mirror_weapon',
              arcane: 'event_horizon_weapon',
              draconic: 'chrome_dragon_slayer_cannon_weapon',
              base: 'forecaster_base',
            }}
            accepts={(gear) => catalog.weapons.has(gear.weapon) && catalog.bases.has(gear.base)}
            fromSetup={(gear) => ({
              ...savedGear(gear),
              [catalog.weapons.get(gear.weapon)!.powerType]: gear.weapon,
              charm: gear.charm,
            })}
          />
          <div className="grid items-start gap-5 md:grid-cols-2">
            <fieldset className={clsx(styles.panel, 'space-y-4')}>
              <legend className={styles.legend}>Your traps</legend>
              <ItemPicker
                powerType="arcane"
                label="Arcane weapon (Windy Cheese)"
                options={weapons.arcane}
                value={entries.arcane}
                onChange={set('arcane')}
              />
              <ItemPicker
                powerType="shadow"
                label="Shadow weapon (Rainy Cheese)"
                options={weapons.shadow}
                value={entries.shadow}
                onChange={set('shadow')}
              />
              <ItemPicker
                powerType="draconic"
                label="Draconic weapon (Dragonvine Cheese)"
                options={weapons.draconic}
                value={entries.draconic}
                onChange={set('draconic')}
              />
              {eligible && (
                <div className="space-y-1.5">
                  <Toggle checked={entries.scaleBonus} onChange={set('scaleBonus')}>
                    Add one Dragon Scale per drop
                  </Toggle>
                  <p className={hintClasses}>
                    MHCT drop rates mix hunts with and without this weapon, so this can count the bonus twice.
                  </p>
                </div>
              )}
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
              <RegionalBonusFields
                entries={entries}
                location={LOCATION}
                powerTypes={['arcane', 'shadow', 'draconic']}
                onChange={loadGear}
              />
              {DUAL_MODE_BASES.has(entries.base) ? (
                <p className={hintClasses}>
                  The plan uses Forecasting Mode, which doubles the intensity each catch adds.
                </p>
              ) : (
                entries.base &&
                entries.base !== 'forecaster_base' &&
                entries.base !== CONDENSER_BASE && (
                  <p className={hintClasses}>
                    The <PageLink href={itemPath('forecaster_base')}>Forecaster Base</PageLink> doubles the intensity
                    each catch adds.
                  </p>
                )
              )}
            </fieldset>

            <div className="space-y-5">
              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Goal</legend>
                <NumberField
                  label="Dragon Scales wanted"
                  value={entries.targetScales}
                  min={0}
                  max={100000}
                  onChange={set('targetScales')}
                />
                <label className={labelClasses}>
                  Light the Fire Bowl
                  <NativeSelect value={entries.fuelAt} onChange={(event) => set('fuelAt')(Number(event.target.value))}>
                    {FUEL_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </NativeSelect>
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

              <fieldset className={styles.panel}>
                <legend className={styles.legend}>In your inventory</legend>
                <div className="grid grid-cols-2 items-end gap-3">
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
          <StartOver
            value={entries}
            empty={sameEntries(toSaved(entries), EMPTY_SAVED)}
            onClear={() => loadGear(EMPTY)}
            onRestore={loadGear}
            plan={toSaved(entries)}
          />
        </form>
      </CalculatorWorkspace>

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

const EXTRA_SCALE_TRAPS = new Set([
  'storm_wrought_ballista_weapon',
  'chrome_storm_wrought_ballista_weapon',
  'geyser_draconic_weapon',
  'chrome_dragon_slayer_cannon_weapon',
  'dragon_devastator_multicannon_weapon',
]);

const ELEMENT_NAME: Record<Stall['element'], string> = { wind: 'Wind', rain: 'Rain', storm: 'Storm' };

const CONDENSER_STOPS = 'The Storm Condenser Base stops wind and rain from rising.';
const NO_TARGET = 'Enter how many Dragon Scales you want.';
const NO_ROUTE = "This setup can't complete the run. Check the catch rates by phase and try another trap.";

/** A result with no hunt count, in a sentence for the result's status. The summary says the same on the page. */
function noRoute(result: Plan, target: number, condenser: boolean) {
  if (result.complete) {
    return target <= 0 ? NO_TARGET : `You already have the ${formatNumber(target)} Dragon Scales you want.`;
  }
  if (condenser) return CONDENSER_STOPS;
  if (result.stalls.length > 0) {
    return result.stalls.map((stall) => `${ELEMENT_NAME[stall.element]} stops rising at ${stall.level}.`).join(' ');
  }
  return Number.isFinite(result.totalHunts) ? undefined : NO_ROUTE;
}

function Headline({ result, target }: { result: Plan; target: number }) {
  if (result.complete) {
    if (target <= 0) return <p>{NO_TARGET}</p>;
    return (
      <p>
        You already have the <strong className={strongClasses}>{formatNumber(target)}</strong> Dragon Scales you want.
      </p>
    );
  }
  if (result.stalls.length > 0) {
    return (
      <>
        {result.stalls.map((stall) => (
          <p key={stall.element}>
            <strong className={strongClasses}>
              {ELEMENT_NAME[stall.element]} stops rising at {stall.level}
            </strong>
            . This setup can’t raise {stall.element} to 100% at this rate.
          </p>
        ))}
        <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
          Try a stronger weapon, more luck, or the Forecaster Base.
          {result.stalls.some((stall) => stall.element === 'storm') && (
            <> For Storm, try lighting the Fire Bowl sooner.</>
          )}
        </p>
      </>
    );
  }
  if (!Number.isFinite(result.totalHunts)) {
    return <p>{NO_ROUTE}</p>;
  }
  return (
    <>
      <Metrics
        items={[
          ['Estimated hunts', formatNumber(routeHunts(result))],
          ['Dragonvine Cheese', hunts(result.needs.dragonvine.needed)],
        ]}
      />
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
        Collect <PageLink href={itemPath('arcanevine_crafting_item')}>Arcanevine</PageLink>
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
        Collect <PageLink href={itemPath('shadowvine_crafting_item')}>Shadowvine</PageLink>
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
          Collect <PageLink href={itemPath('wind_cheese_potion')}>Windy</PageLink> and{' '}
          <PageLink href={itemPath('rain_cheese_potion')}>Rainy Potions</PageLink>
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
          Collect <PageLink href={itemPath('dragon_scale_crafting_item')}>Dragon Scales</PageLink> at Storm max
        </>
      ),
      cheese: 'dragonvine_cheese',
      cheeseName: 'Dragonvine Cheese',
      trap: trapName('draconic'),
      hunts: result.scaleHunts,
    },
  ].filter((row) => row.hunts > 0);

  return (
    <TableRegion label="Steps" className="mt-6">
      <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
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
              <th scope="row" className={rowHeaderClasses}>
                <span className="mr-2 text-zinc-500 tabular-nums dark:text-zinc-400">{index + 1}.</span>
                {row.what}
              </th>
              <td
                data-label="Cheese and trap"
                data-wide=""
                className="px-3 py-3 text-sm text-zinc-600 dark:text-zinc-400"
              >
                <PageLink href={itemPath(row.cheese)}>{row.cheeseName}</PageLink>
                {row.trap && <>, {row.trap}</>}
              </td>
              <td data-label="Hunts" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                {hunts(row.hunts)}
              </td>
            </tr>
          ))}
          <tr className={totalRowClasses}>
            <th scope="row" className={clsx(rowHeaderClasses, 'text-left font-semibold')} colSpan={2}>
              Total
            </th>
            <td data-label="Hunts" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
              {formatNumber(routeHunts(result))}
            </td>
          </tr>
        </tbody>
      </table>
    </TableRegion>
  );
}

function ShoppingTable({ result, bag }: { result: Plan; bag: Entries['bag'] }) {
  const rows = BAG_FIELDS.map((field) => ({ ...field, need: result.needs[field.key] })).filter(
    (row) => row.need.needed > 0,
  );
  return (
    <TableRegion label="What you need" className="mt-6">
      <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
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
              <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap')}>
                <PageLink href={itemPath(row.type)}>{row.label}</PageLink>
              </th>
              <td data-label="Needed" className={tdClasses}>
                {hunts(row.need.needed)}
              </td>
              <td data-label="In inventory" className={tdClasses}>
                {formatNumber(bag[row.key] ?? 0)}
              </td>
              <td data-label="Still to get" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                {row.need.short > 0 ? hunts(row.need.short) : '—'}
              </td>
            </tr>
          ))}
          {result.fuel > 0 && (
            <tr>
              <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap')}>
                <PageLink href={itemPath('tiki_fuel_stat_item')}>Fire Bowl Fuel</PageLink>
              </th>
              <td data-label="Needed" className={tdClasses}>
                {hunts(result.fuel)}
              </td>
              <td data-label="In inventory" className={tdClasses}>
                —
              </td>
              <td data-label="Still to get" className={tdClasses}>
                —
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </TableRegion>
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
      bossName: "Ful'Mina, The Mountain Queen",
    },
  ];
  return (
    <section className="mt-8" aria-labelledby="mopi-phases">
      <h2 id="mopi-phases" className="text-base font-semibold text-zinc-950 dark:text-white">
        Your traps in each phase
      </h2>
      <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
        {condenser ? (
          <>With the Storm Condenser Base, a catch doesn't raise its element. </>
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
            <PageLink href={mousePath(group.boss)}>{group.bossName}</PageLink>
          </React.Fragment>
        ))}
        . If you attract nothing, you lose 3%. The other element drops 3% on a catch, 2% on a miss and 3% on an empty
        hunt. A lit Fire Bowl stops Dragonvine hunts from losing intensity.
      </p>
      <TableRegion label="Catch rate by phase" className="mt-4">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Phase
              </th>
              <th scope="col" className={thClasses}>
                Catch rate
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
                    <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap')}>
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
      </TableRegion>
      <p className="mt-3 text-sm/6 text-zinc-600 dark:text-zinc-400">
        Attraction and drop rates come from <PageLink href="https://www.mhct.win/">MHCT</PageLink>. Glowing Gruyere
        attracts the same mice everywhere, so the potion step uses whichever of your traps catches them best.
      </p>
    </section>
  );
}
