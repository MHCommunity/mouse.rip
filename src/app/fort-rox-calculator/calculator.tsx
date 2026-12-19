'use client';
import { CopyPlanLink } from '@/components/field-guide/copy-plan-link';
import {
  RegionalBonusFields,
  savedGear,
  validBonuses,
  type RegionalBonuses,
} from '../catch-rate-estimator/regional-bonuses';
import { GearLoader } from '@/components/field-guide/saved-setups';

import clsx from 'clsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { PageLink } from '@/components/page-link';
import { CalculatorWorkspace, GearPrompt, Metrics, TableRegion } from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { buildCatalog, type Catalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import type { Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import { itemImageUrl } from '@/lib/image-urls';
import { useStoredState } from '@/lib/use-stored-state';
import { formatNumber } from '@/utils';

import {
  LevelSelect,
  NumberField,
  Toggle,
  fieldClasses,
  hintClasses,
  labelClasses,
  startOverClasses,
} from '../catch-rate-estimator/fields';
import {
  CHEESES,
  CHEESE_NAME,
  MAX_LEVEL,
  MIN_LEVEL,
  PARTS,
  PART_NAME,
  SHIELDING_CHARM,
  STAGES,
  UPGRADE_COST,
  WALL_HEALTH,
  betterStep,
  groupNights,
  nightTotals,
  oddsFor,
  plan,
  resolveUpgrades,
  runNight,
  shown,
  stageTotals,
  toStep,
  type Cheese,
  type Fort,
  type LootPerMouse,
  type Night,
  type Odds,
  type Part,
  type Plan,
  type Stage,
  type Step,
  type Upgrade,
} from './calc';
import { LOCATION } from './data';

type Trap = 'shadow' | 'arcane';
const TRAPS: readonly Trap[] = ['shadow', 'arcane'];

function CheeseSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Cheese | '';
  onChange: (type: Cheese) => void;
}) {
  return (
    <label className={labelClasses}>
      {label}
      <select className={fieldClasses} value={value} onChange={(event) => onChange(event.target.value as Cheese)}>
        {!value && (
          <option value="" disabled>
            Mixed
          </option>
        )}
        {CHEESES.map((type) => (
          <option value={type} key={type}>
            {CHEESE_NAME[type]}
          </option>
        ))}
      </select>
    </label>
  );
}

interface Entries extends RegionalBonuses {
  shadow: string;
  arcane: string;
  base: string;
  charm: string;
  cheese: Record<Stage, Cheese>;
  fort: Fort;
  /** Wall health now; undefined for full. */
  health: number | undefined;
  howlite: number | undefined;
  bloodstone: number | undefined;
  order: Part[];
}

const DEFAULT_ORDER: Part[] = [
  'ballista',
  'moat',
  'ballista',
  'cannon',
  'cannon',
  'wall',
  'ballista',
  'cannon',
  'moat',
  'wall',
  'moat',
  'wall',
];

const EMPTY: Entries = {
  shadow: '',
  arcane: '',
  base: '',
  charm: '',
  goldenShield: true,
  bonuses: [],
  dragonsMight: false,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  umbraFloor: 0,
  cheese: {
    Twilight: 'crescent_cheese',
    Midnight: 'crescent_cheese',
    Pitch: 'crescent_cheese',
    'Utter Darkness': 'crescent_cheese',
    'First Light': 'crescent_cheese',
  },
  fort: { wall: 1, ballista: 0, cannon: 0, moat: 0 },
  health: undefined,
  howlite: 0,
  bloodstone: 0,
  order: DEFAULT_ORDER,
};

const optionalNumber = (value: unknown) => value === undefined || (typeof value === 'number' && Number.isFinite(value));
const isLevel = (part: Part, value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value >= MIN_LEVEL[part] && value <= MAX_LEVEL[part];

/** A cleared number as saved: null, since JSON leaves undefined out and a field that's left out takes its default. */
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
  const entries: Entries = {
    ...EMPTY,
    ...partial,
    cheese: { ...EMPTY.cheese, ...partial.cheese },
    fort: { ...EMPTY.fort, ...partial.fort },
    order: Array.isArray(partial.order) ? partial.order : EMPTY.order,
  };
  const valid =
    validBonuses(entries) &&
    [entries.shadow, entries.arcane, entries.base, entries.charm].every((value) => typeof value === 'string') &&
    [entries.goldenShield, entries.riftstalker].every((value) => typeof value === 'boolean') &&
    [entries.bonusPower, entries.bonusLuck, entries.health, entries.howlite, entries.bloodstone].every(
      optionalNumber,
    ) &&
    STAGES.every((stage) => (CHEESES as readonly string[]).includes(entries.cheese[stage])) &&
    PARTS.every((part) => isLevel(part, entries.fort[part])) &&
    entries.order.every((part) => (PARTS as readonly string[]).includes(part));
  return valid ? toSaved(entries) : undefined;
}

const itemHref = (type: string) => `/items/${type.replaceAll('_', '-')}`;
const mouseHref = (type: string) => `/mice/${type.replaceAll('_', '-')}`;

const thClasses = 'px-3 py-3 text-right text-sm font-semibold text-zinc-950 dark:text-white';
const leftThClasses = 'px-3 py-3 text-left text-sm font-semibold text-zinc-950 dark:text-white';
const firstThClasses = 'py-3 pr-3 pl-4 text-left text-sm font-semibold text-zinc-950 sm:pl-6 dark:text-white';
const tdClasses = 'whitespace-nowrap px-3 py-3 text-right text-sm tabular-nums text-zinc-600 dark:text-zinc-400';
const leftTdClasses = 'whitespace-nowrap px-3 py-3 text-left text-sm tabular-nums text-zinc-600 dark:text-zinc-400';
const firstTdClasses = 'py-3 pr-3 pl-4 text-sm text-zinc-950 sm:pl-6 dark:text-white';
/** A row's first cell, marked up as its header. */
const rowHeaderClasses = `${firstTdClasses} text-left font-normal`;
const totalRowClasses = 'border-t-2 border-zinc-300 font-semibold dark:border-zinc-700';
const strongClasses = 'font-semibold text-zinc-950 dark:text-white';
const mutedClasses = 'text-sm/6 text-zinc-600 dark:text-zinc-400';
const smallButtonClasses =
  'rounded-lg px-2 py-1 text-sm font-medium text-zinc-700 ring-1 ring-zinc-300 hover:bg-zinc-100 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 disabled:opacity-40 dark:text-zinc-200 dark:ring-zinc-700 dark:hover:bg-zinc-800';

const whole = (value: number) => formatNumber(shown(value));
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

/** The entries that change catch rates. */
type Equipment = Pick<Entries, 'shadow' | 'arcane' | 'base' | 'charm' | keyof RegionalBonuses | 'cheese'>;

/** Odds for each trap in each phase, by Ballista and Cannon level. Keyed `${ballista}-${cannon}`. */
type OddsTable = Map<string, Record<Stage, Partial<Record<Trap, Odds>>>>;

function oddsTableFor(catalog: Catalog, entries: Equipment, loot: LootPerMouse): OddsTable | undefined {
  if (!entries.base || (!entries.shadow && !entries.arcane)) return undefined;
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
  const table: OddsTable = new Map();
  for (let ballista = 0; ballista <= MAX_LEVEL.ballista; ballista++) {
    for (let cannon = 0; cannon <= MAX_LEVEL.cannon; cannon++) {
      const byStage = {} as Record<Stage, Partial<Record<Trap, Odds>>>;
      for (const stage of STAGES) {
        byStage[stage] = {};
        for (const trap of TRAPS) {
          if (!entries[trap]) continue;
          byStage[stage][trap] = oddsFor(
            catalog,
            {
              ...base,
              weapon: entries[trap],
              stage,
              cheese: entries.cheese[stage],
              extras: { ...base.extras, ballista, cannon },
            },
            loot,
          );
        }
      }
      table.set(`${ballista}-${cannon}`, byStage);
    }
  }
  return table;
}

type Choices = Record<Stage, { trap: Trap; step: Step }>;

/** The better trap for each phase with the fort at these levels, or undefined if a phase has nothing to go on. */
function choicesFor(table: OddsTable, fort: Fort, shielding: boolean): Choices | undefined {
  const byStage = table.get(`${fort.ballista}-${fort.cannon}`);
  if (!byStage) return undefined;
  const choices = {} as Choices;
  for (const stage of STAGES) {
    const choice = betterStep(
      TRAPS.map((trap) => {
        const odds = byStage[stage][trap];
        return { trap, step: odds && toStep(odds, fort.moat, shielding) };
      }),
    );
    if (!choice) return undefined;
    choices[stage] = choice;
  }
  return choices;
}

const stepsOf = (choices: Choices) =>
  Object.fromEntries(STAGES.map((stage) => [stage, choices[stage].step])) as Record<Stage, Step>;

export function FortRoxCalculator({ data, loot }: { data: RawCatchRateData; loot: LootPerMouse }) {
  const catalog = useMemo(() => buildCatalog(data), [data]);
  const [saved, setSaved] = useStoredState('mouse.rip:fort-rox-calculator', EMPTY_SAVED, parseEntries);
  const entries = useMemo(() => fromSaved(saved), [saved]);
  const setEntries = (update: (current: Entries) => Entries) =>
    setSaved((current) => toSaved(update(fromSaved(current))));
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));
  const setFort = (part: Part) => (value: number) =>
    setEntries((current) => {
      const fort = { ...current.fort, [part]: value };
      // A lower wall can't hold the health typed for the old one, and the field should show what the night uses.
      const health = current.health === undefined ? undefined : Math.min(current.health, WALL_HEALTH[fort.wall]);
      return { ...current, fort, health };
    });
  const setCheese = (stage: Stage) => (value: Cheese) =>
    setEntries((current) => ({ ...current, cheese: { ...current.cheese, [stage]: value } }));

  return (
    <Calculator
      catalog={catalog}
      loot={loot}
      entries={entries}
      set={set}
      loadGear={(changes) => setSaved((current) => toSaved({ ...fromSaved(current), ...changes }))}
      setFort={setFort}
      setCheese={setCheese}
    />
  );
}

function Calculator({
  loadGear,
  catalog,
  loot,
  entries,
  set,
  setFort,
  setCheese,
}: {
  catalog: Catalog;
  loot: LootPerMouse;
  entries: Entries;
  loadGear: (changes: Partial<Entries>) => void;
  set: <K extends keyof Entries>(key: K) => (value: Entries[K]) => void;
  setFort: (part: Part) => (value: number) => void;
  setCheese: (stage: Stage) => (value: Cheese) => void;
}) {
  const weapons = useMemo(() => {
    const byType = (powerType: string): PickerOption[] =>
      [...catalog.weapons.values()]
        .filter((item) => item.powerType === powerType)
        .map((item) => ({ value: item.type, name: item.name, image: itemImageUrl(item.type) }));
    return { shadow: byType('shadow'), arcane: byType('arcane') };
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

  // 160 estimates (every Ballista and Cannon level, phase, and trap), so they only rerun when the gear changes, not
  // the fort, the inventory, or the upgrade list.
  const {
    shadow,
    arcane,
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
  } = entries;
  const oddsTable = useMemo(
    () =>
      oddsTableFor(
        catalog,
        {
          shadow,
          arcane,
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
        },
        loot,
      ),
    [
      catalog,
      shadow,
      arcane,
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
      loot,
    ],
  );

  const { fort, health, howlite, bloodstone, order } = entries;
  const allCheese = STAGES.every((stage) => cheese[stage] === cheese.Twilight) ? cheese.Twilight : '';
  const shielding = charm === SHIELDING_CHARM;
  const tonight = useMemo(() => {
    if (!oddsTable) return undefined;
    const choices = choicesFor(oddsTable, fort, shielding);
    if (!choices) return undefined;
    const full = WALL_HEALTH[fort.wall];
    const start = Math.min(full, Math.max(0, health ?? full));
    return { choices, start, night: runNight(stepsOf(choices), start) };
  }, [oddsTable, fort, shielding, health]);

  const result = useMemo(() => {
    if (!oddsTable || !tonight) return undefined;
    return plan({
      fort,
      health,
      inventory: { howlite: howlite ?? 0, bloodstone: bloodstone ?? 0 },
      order,
      stepsFor: (levels) => {
        const choices = choicesFor(oddsTable, levels, shielding);
        return choices && stepsOf(choices);
      },
    });
  }, [oddsTable, tonight, fort, health, howlite, bloodstone, order, shielding]);

  const trapName = (trap: Trap) => catalog.weapons.get(entries[trap])?.name ?? '';

  return (
    <>
      <CalculatorWorkspace
        location="fort-rox"
        title="Tonight’s estimate"
        figure={
          tonight && tonight.start > 0 && tonight.night.stall !== 'stuck'
            ? whole(tonight.night.howlite) + ' Howlite'
            : undefined
        }
        longForm
        breakdown={tonight ? 'Night phases and upgrades' : undefined}
        summary={
          <>
            {tonight ? <Headline night={tonight.night} start={tonight.start} result={result} /> : null}
            {!tonight && <GearPrompt required={{ 'a Shadow or Arcane weapon': shadow || arcane, 'a base': base }} />}
          </>
        }
      >
        <form className="space-y-5" aria-label="Fort Rox calculator" onSubmit={(e) => e.preventDefault()}>
          <GearLoader
            entries={entries}
            onChange={loadGear}
            example={{ shadow: 'dark_magic_mirror_weapon', arcane: 'event_horizon_weapon', base: 'clockwork_base' }}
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
                powerType="shadow"
                label="Shadow weapon"
                options={weapons.shadow}
                value={entries.shadow}
                onChange={set('shadow')}
              />
              <ItemPicker
                powerType="arcane"
                label="Arcane weapon"
                options={weapons.arcane}
                value={entries.arcane}
                onChange={set('arcane')}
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

              <CheeseSelect
                label="Cheese"
                value={allCheese}
                onChange={(type) =>
                  set('cheese')(Object.fromEntries(STAGES.map((stage) => [stage, type])) as Entries['cheese'])
                }
              />
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold text-(--plum)">Change by phase</summary>
                <div className="mt-3 grid gap-3">
                  {STAGES.map((stage) => (
                    <CheeseSelect
                      key={stage}
                      label={stage + ' cheese'}
                      value={entries.cheese[stage]}
                      onChange={setCheese(stage)}
                    />
                  ))}
                </div>
              </details>
              <RegionalBonusFields entries={entries} location={LOCATION} powerTypes={TRAPS} onChange={loadGear} />
            </fieldset>

            <div className="space-y-5">
              <fieldset className={styles.panel}>
                <legend className={styles.legend}>Fort</legend>
                <div className="grid grid-cols-2 items-end gap-3">
                  <label className={labelClasses}>
                    Wall
                    <select
                      className={fieldClasses}
                      value={entries.fort.wall}
                      onChange={(event) => setFort('wall')(Number(event.target.value))}
                    >
                      {[1, 2, 3, 4].map((level) => (
                        <option key={level} value={level}>
                          Level {level}
                          {UPGRADE_COST.wall[level] && ` (${UPGRADE_COST.wall[level].name})`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <NumberField
                    label="Wall health now"
                    placeholder={`${WALL_HEALTH[entries.fort.wall]} (full)`}
                    value={entries.health}
                    min={0}
                    max={WALL_HEALTH[entries.fort.wall]}
                    onChange={set('health')}
                  />
                  <LevelSelect
                    label="Ballista"
                    value={entries.fort.ballista}
                    max={3}
                    names={UPGRADE_COST.ballista}
                    onChange={setFort('ballista')}
                  />
                  <LevelSelect
                    label="Cannon"
                    value={entries.fort.cannon}
                    max={3}
                    names={UPGRADE_COST.cannon}
                    onChange={setFort('cannon')}
                  />
                  <LevelSelect
                    label="Moat"
                    value={entries.fort.moat}
                    max={3}
                    names={UPGRADE_COST.moat}
                    onChange={setFort('moat')}
                  />
                </div>
              </fieldset>

              <fieldset className={styles.panel}>
                <legend className={styles.legend}>Inventory</legend>
                <div className="grid grid-cols-2 items-end gap-3">
                  <NumberField
                    label="Howlite"
                    value={entries.howlite}
                    min={0}
                    max={1_000_000}
                    onChange={set('howlite')}
                  />
                  <NumberField
                    label="Bloodstone"
                    value={entries.bloodstone}
                    min={0}
                    max={1_000_000}
                    onChange={set('bloodstone')}
                  />
                </div>
              </fieldset>

              <UpgradeList entries={entries} set={set} />
            </div>
          </div>
          {JSON.stringify(toSaved(entries)) !== JSON.stringify(EMPTY_SAVED) && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <CopyPlanLink plan={toSaved(entries)} />
              <button type="button" className={startOverClasses} onClick={() => loadGear(EMPTY)}>
                Start over
              </button>
            </div>
          )}
        </form>
      </CalculatorWorkspace>

      {tonight && <NightTable night={tonight.night} choices={tonight.choices} trapName={trapName} />}
      {result && <PlanSection result={result} />}
    </>
  );
}

// Row keys for the upgrade list. They live beside the saved order rather than in it, so entries saved before
// they existed still load.
let nextRowId = 0;
const freshIds = (count: number) => Array.from({ length: count }, () => nextRowId++);

type MoveDirection = 'up' | 'down';

function UpgradeList({
  entries,
  set,
}: {
  entries: Entries;
  set: <K extends keyof Entries>(key: K) => (value: Entries[K]) => void;
}) {
  const { upgrades, beyondMax } = resolveUpgrades(entries.fort, entries.order);
  // Each entry's upgrade, or undefined for one past the part's top level.
  const resolved: (Upgrade | undefined)[] = [];
  let next = 0;
  entries.order.forEach((_, index) => {
    resolved.push(beyondMax.includes(index) ? undefined : upgrades[next++]);
  });

  // The list can hold the same part more than once, so each row gets an id that follows it when it moves.
  const [ids, setIds] = useState(() => freshIds(entries.order.length));
  let rowIds = ids;
  // The order changed from outside this list, as when saved entries load after the first render.
  if (ids.length !== entries.order.length) {
    rowIds = freshIds(entries.order.length);
    setIds(rowIds);
  }

  const setOrder = set('order');
  const update = (order: Part[], nextIds: number[]) => {
    setIds(nextIds);
    setOrder(order);
  };

  // A moved row's buttons are new to the keyboard user's place, so focus follows the row rather than staying put.
  // A removed row takes its focused button with it, so focus goes to the row that takes its place, or to the first
  // Add button once the list is empty.
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<
    | { kind: 'move'; id: number; direction: MoveDirection }
    | { kind: 'remove'; id: number }
    | { kind: 'add' }
    | undefined
  >(undefined);
  useEffect(() => {
    const pending = pendingFocus.current;
    if (!pending) return;
    pendingFocus.current = undefined;
    if (pending.kind === 'move') {
      const other: MoveDirection = pending.direction === 'up' ? 'down' : 'up';
      const pressed = buttons.current.get(`${pending.id}-${pending.direction}`);
      const target = pressed && !pressed.disabled ? pressed : buttons.current.get(`${pending.id}-${other}`);
      target?.focus();
    } else if (pending.kind === 'remove') {
      buttons.current.get(`${pending.id}-remove`)?.focus();
    } else {
      buttons.current.get(`add-${PARTS[0]}`)?.focus();
    }
  });
  const buttonRef = (key: string) => (element: HTMLButtonElement | null) => {
    if (element) buttons.current.set(key, element);
    else buttons.current.delete(key);
  };

  const move = (index: number, direction: MoveDirection) => {
    const to = direction === 'up' ? index - 1 : index + 1;
    const order = [...entries.order];
    const nextIds = [...rowIds];
    const [part] = order.splice(index, 1);
    const [id] = nextIds.splice(index, 1);
    order.splice(to, 0, part);
    nextIds.splice(to, 0, id);
    pendingFocus.current = { kind: 'move', id, direction };
    update(order, nextIds);
  };

  const remove = (index: number) => {
    const nextIds = rowIds.filter((_, i) => i !== index);
    // The row that slides into this place, or the one above when the last row goes.
    const focusId = nextIds[index] ?? nextIds[index - 1];
    pendingFocus.current = focusId === undefined ? { kind: 'add' } : { kind: 'remove', id: focusId };
    update(
      entries.order.filter((_, i) => i !== index),
      nextIds,
    );
  };

  const clear = () => {
    pendingFocus.current = { kind: 'add' };
    update([], []);
  };

  return (
    <details className={styles.panel}>
      <summary className={clsx(styles.subheading, 'cursor-pointer')}>Upgrade order ({upgrades.length})</summary>
      {entries.order.length > 0 ? (
        <ol className="mt-3 space-y-2">
          {entries.order.map((part, index) => {
            const upgrade = resolved[index];
            const id = rowIds[index];
            return (
              <li key={id} className="flex items-center gap-2 text-sm text-zinc-800 dark:text-zinc-200">
                <span className="w-6 text-right text-zinc-500 tabular-nums dark:text-zinc-400">{index + 1}.</span>
                <span className="min-w-0 flex-1">
                  {upgrade ? (
                    <>
                      {upgrade.name}{' '}
                      <span className={hintClasses}>
                        ({PART_NAME[part]} {upgrade.level})
                      </span>
                    </>
                  ) : (
                    <span className="text-zinc-500 dark:text-zinc-400">{PART_NAME[part]} at max level</span>
                  )}
                </span>
                <button
                  ref={buttonRef(`${id}-up`)}
                  type="button"
                  className={smallButtonClasses}
                  disabled={index === 0}
                  onClick={() => move(index, 'up')}
                  aria-label={`Move ${upgrade?.name ?? PART_NAME[part]} up`}
                >
                  ↑
                </button>
                <button
                  ref={buttonRef(`${id}-down`)}
                  type="button"
                  className={smallButtonClasses}
                  disabled={index === entries.order.length - 1}
                  onClick={() => move(index, 'down')}
                  aria-label={`Move ${upgrade?.name ?? PART_NAME[part]} down`}
                >
                  ↓
                </button>
                <button
                  ref={buttonRef(`${id}-remove`)}
                  type="button"
                  className={smallButtonClasses}
                  onClick={() => remove(index)}
                  aria-label={`Remove ${upgrade?.name ?? PART_NAME[part]}`}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className={clsx('mt-2', mutedClasses)}>Add upgrades in purchase order.</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {PARTS.map((part) => (
          <button
            key={part}
            ref={buttonRef(`add-${part}`)}
            type="button"
            className={smallButtonClasses}
            onClick={() => update([...entries.order, part], [...rowIds, ...freshIds(1)])}
          >
            Add {PART_NAME[part]}
          </button>
        ))}
        {entries.order.length > 0 && (
          <button type="button" className={smallButtonClasses} onClick={clear}>
            Clear
          </button>
        )}
      </div>
    </details>
  );
}

function nightSummary(night: Night) {
  if (night.stall === 'stuck') return <>No progress or wall damage in {night.endedIn}.</>;
  const hunts = (
    <strong className={strongClasses}>
      {whole(night.hunts)} {Math.round(night.hunts) === 1 ? 'hunt' : 'hunts'}
    </strong>
  );
  if (night.reachedDawn) {
    return (
      <>
        Dawn in {hunts} with {whole(night.wallLeft)} wall health left.
      </>
    );
  }
  return (
    <>
      Wall falls in <strong className={strongClasses}>{night.endedIn}</strong> after {hunts}.
      {night.stall === 'pushed-back' && ' Missed Nightmancers stop progress.'}
    </>
  );
}

function Headline({ night, start, result }: { night: Night; start: number; result: Plan | undefined }) {
  if (start <= 0) {
    return <p>Your wall has no health left. Repair it first.</p>;
  }
  return (
    <>
      {night.stall !== 'stuck' && (
        <Metrics
          items={[
            ['Howlite', whole(night.howlite)],
            ['Bloodstone', whole(night.bloodstone)],
          ]}
        />
      )}
      <p>{nightSummary(night)}</p>
      {result && result.upgrades.length > 0 && (
        <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">{planSummary(result)}</p>
      )}
    </>
  );
}

const nights = (count: number) => `${formatNumber(count)} ${count === 1 ? 'night' : 'nights'}`;

function planSummary(result: Plan) {
  if (result.complete) return 'You have the materials for every upgrade.';
  if (result.stall) return `You can’t afford ${result.stall.upgrade.name} with this plan.`;
  const first = result.upgrades[0];
  const firstNight = result.nights.find((night) => night.bought.length);
  if (!result.boughtNow.length && !firstNight) return 'No estimate for the next upgrade.';
  const when = !result.boughtNow.length && firstNight ? 'in ' + nights(firstNight.index) : 'now';
  return (
    `${first.name} ${when}.` + (result.upgrades.length > 1 ? ` All upgrades in ${nights(result.nights.length)}.` : '')
  );
}

function NightTable({
  night,
  choices,
  trapName,
}: {
  night: Night;
  choices: Choices;
  trapName: (trap: Trap) => string;
}) {
  const totals = stageTotals(night.stages);
  const finite = Number.isFinite(night.hunts);
  return (
    <section className="mt-8" aria-labelledby="frox-tonight">
      <h2 id="frox-tonight" className="text-base font-semibold text-zinc-950 dark:text-white">
        Night phases
      </h2>
      <TableRegion label="Night phases" className="mt-4">
        <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Phase
              </th>
              <th scope="col" className={leftThClasses}>
                Weapon
              </th>
              <th scope="col" className={thClasses}>
                Catch rate
              </th>
              <th scope="col" className={thClasses}>
                Wall lost per hunt
              </th>
              <th scope="col" className={thClasses}>
                Hunts
              </th>
              <th scope="col" className={thClasses}>
                Wall lost
              </th>
              <th scope="col" className={thClasses}>
                Howlite
              </th>
              <th scope="col" className={thClasses}>
                Bloodstone
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {STAGES.map((stage) => {
              const run = night.stages.find((entry) => entry.stage === stage);
              const { trap, step } = choices[stage];
              return (
                <tr key={stage}>
                  <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap')}>
                    {stage}
                  </th>
                  <td data-label="Weapon" data-wide="" className="px-3 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                    {trapName(trap)}
                  </td>
                  <td data-label="Catch rate" className={tdClasses}>
                    {percent(step.catchRate)}
                  </td>
                  <td data-label="Wall lost per hunt" className={tdClasses}>
                    {step.damage.toFixed(2)}
                  </td>
                  {run && Number.isFinite(run.hunts) ? (
                    <>
                      <td data-label="Hunts" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                        {whole(run.hunts)}
                      </td>
                      <td data-label="Wall lost" className={tdClasses}>
                        {whole(run.damage)}
                      </td>
                      <td data-label="Howlite" className={tdClasses}>
                        {whole(run.howlite)}
                      </td>
                      <td data-label="Bloodstone" className={tdClasses}>
                        {whole(run.bloodstone)}
                      </td>
                    </>
                  ) : (
                    <td colSpan={4} className={leftTdClasses}>
                      {run ? 'Never ends' : 'Not reached'}
                    </td>
                  )}
                </tr>
              );
            })}
            <tr>
              <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap')}>
                Dawn
              </th>
              <td colSpan={7} className="px-3 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                {night.reachedDawn ? `Reached, with ${whole(night.wallLeft)} wall health left` : 'Not reached'}
              </td>
            </tr>
            {finite && (
              <tr className={totalRowClasses}>
                <th scope="row" className={clsx(firstTdClasses, 'text-left font-semibold')} colSpan={4}>
                  Total
                </th>
                <td data-label="Hunts" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                  {formatNumber(totals.hunts)}
                </td>
                <td data-label="Wall lost" className={tdClasses}>
                  {formatNumber(totals.damage)}
                </td>
                <td data-label="Howlite" className={tdClasses}>
                  {formatNumber(totals.howlite)}
                </td>
                <td data-label="Bloodstone" className={tdClasses}>
                  {formatNumber(totals.bloodstone)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </TableRegion>
      <details className={clsx('mt-3', mutedClasses)}>
        <summary className="cursor-pointer font-semibold text-(--plum)">Trap choice and wall damage</summary>
        <p className="mt-2">
          Each phase uses the trap that costs the least wall health per step. Rates come from{' '}
          <PageLink href="https://www.mhct.win/">MHCT</PageLink>.
        </p>
        <ul className="mt-1 space-y-1">
          <li>
            A miss costs 3 wall health. Theft or no attraction costs 5. A{' '}
            <PageLink href={itemHref(SHIELDING_CHARM)}>Shielding Charm</PageLink> prevents theft.
          </li>
          <li>
            A missed <PageLink href={mouseHref('nightfire_wallbreak')}>Nightfire</PageLink> costs 10 wall health. A{' '}
            <PageLink href={mouseHref('battering_ram_night')}>Battering Ram</PageLink> costs 15, even on a catch.
          </li>
          <li>Each Moat level saves 1 wall health per hit.</li>
          <li>
            A missed <PageLink href={mouseHref('nightmancer')}>Nightmancer</PageLink> moves the night back 3 hunts.
          </li>
        </ul>
      </details>
    </section>
  );
}

const upgradeCount = (count: number) => `${formatNumber(count)} ${count === 1 ? 'upgrade' : 'upgrades'}`;

const upgradeNames = (upgrades: Upgrade[]) => upgrades.map((upgrade) => upgrade.name).join(', ');

function PlanSection({ result }: { result: Plan }) {
  const [everyNight, setEveryNight] = useState(false);
  if (result.upgrades.length === 0) return null;
  const totals = nightTotals(result.nights);
  const stall = result.stall;
  const groups = everyNight
    ? result.nights.map((row) => ({ row, last: row.index, count: 1 }))
    : groupNights(result.nights);
  return (
    <section className="mt-8" aria-labelledby="frox-plan">
      <h2 id="frox-plan" className="text-base font-semibold text-zinc-950 dark:text-white">
        Upgrades
      </h2>
      {result.complete ? (
        <p className={clsx('mt-1', mutedClasses)}>
          After upgrades, you’ll have {formatNumber(Math.floor(result.left.howlite))} Howlite and{' '}
          {formatNumber(Math.floor(result.left.bloodstone))} Bloodstone left.
        </p>
      ) : (
        <>
          <p className={clsx('mt-1', mutedClasses)}>
            You need{' '}
            {[
              [Math.ceil(result.short.howlite - 1e-9), 'Howlite'] as const,
              [Math.ceil(result.short.bloodstone - 1e-9), 'Bloodstone'] as const,
            ]
              .filter(([amount]) => amount > 0)
              .map(([amount, name]) => `${formatNumber(amount)} more ${name}`)
              .join(' and ')}
            .
          </p>
          {result.boughtNow.length > 0 && (
            <p className={clsx('mt-1', mutedClasses)}>You can buy {upgradeNames(result.boughtNow)} now.</p>
          )}
          {stall && (
            <p className={clsx('mt-1 text-sm/6 text-rose-700 dark:text-rose-400')}>
              {stall.short.length > 0
                ? `No ${stall.short.map((item) => (item === 'howlite' ? 'Howlite' : 'Bloodstone')).join(' or ')} drops before the wall falls. Try a stronger trap or a Moat.`
                : stall.night.stall === 'stuck'
                  ? `The night stalls before ${stall.upgrade.name}.`
                  : `${stall.upgrade.name} takes more than ${nights(result.nights.length)}.`}
            </p>
          )}
          {result.nights.length > 0 && (
            <TableRegion label="Nights" className="mt-4">
              <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
                <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                  <tr>
                    <th scope="col" className={firstThClasses}>
                      Night
                    </th>
                    <th scope="col" className={leftThClasses}>
                      Ends
                    </th>
                    <th scope="col" className={thClasses}>
                      Hunts
                    </th>
                    <th scope="col" className={thClasses}>
                      Howlite
                    </th>
                    <th scope="col" className={thClasses}>
                      Bloodstone
                    </th>
                    <th scope="col" className={thClasses}>
                      Repair
                    </th>
                    <th scope="col" className={leftThClasses}>
                      Then buy
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {groups.map(({ row, last, count }) => (
                    <tr key={row.index}>
                      <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap tabular-nums')}>
                        {count > 1 ? (
                          <>
                            Nights {row.index}–{last}
                            <span className={clsx('block', hintClasses)}>{nights(count)}, figures per night</span>
                          </>
                        ) : (
                          row.index
                        )}
                      </th>
                      <td className="px-3 py-3 text-sm whitespace-nowrap text-zinc-600 dark:text-zinc-400">
                        {row.night.reachedDawn ? 'Dawn' : `${row.night.endedIn ?? ''}, wall down`}
                      </td>
                      <td className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>{whole(row.night.hunts)}</td>
                      <td className={tdClasses}>{whole(row.night.howlite)}</td>
                      <td className={tdClasses}>{whole(row.night.bloodstone)}</td>
                      <td className={tdClasses}>{formatNumber(row.repair)}</td>
                      <td className="px-3 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                        {upgradeNames(row.bought) || 'Nothing yet'}
                      </td>
                    </tr>
                  ))}
                  <tr className={totalRowClasses}>
                    <th scope="row" className={clsx(firstTdClasses, 'text-left font-semibold')} colSpan={2}>
                      Total
                    </th>
                    <td className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>{formatNumber(totals.hunts)}</td>
                    <td className={tdClasses}>{formatNumber(totals.howlite)}</td>
                    <td className={tdClasses}>{formatNumber(totals.bloodstone)}</td>
                    <td className={tdClasses}>{formatNumber(totals.repair)}</td>
                    <td className="px-3 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                      {upgradeCount(result.nights.reduce((sum, row) => sum + row.bought.length, 0))}
                    </td>
                  </tr>
                </tbody>
              </table>
            </TableRegion>
          )}
          {groups.length < result.nights.length || everyNight ? (
            <div className="mt-3">
              <Toggle checked={everyNight} onChange={setEveryNight}>
                Show every night
              </Toggle>
            </div>
          ) : null}
          {result.nights.length > 0 && (
            <p className={clsx('mt-3', mutedClasses)}>
              Full repairs cost 1 <PageLink href={itemHref('meteorite_piece_craft_item')}>Meteorite Piece</PageLink> per
              point of wall health. Each night ends at Dawn or when the wall falls.
            </p>
          )}
        </>
      )}
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold text-(--plum)">Upgrade costs</summary>
        <CostTable result={result} />
      </details>
    </section>
  );
}

function CostTable({ result }: { result: Plan }) {
  return (
    <TableRegion label="What the upgrades cost" className="mt-6">
      <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
        <thead className="bg-zinc-50 dark:bg-zinc-800/50">
          <tr>
            <th scope="col" className={firstThClasses}>
              Upgrade
            </th>
            <th scope="col" className={thClasses}>
              <PageLink href="/items/howlite-stat-item">Howlite</PageLink>
            </th>
            <th scope="col" className={thClasses}>
              <PageLink href="/items/blood-stone-stat-item">Bloodstone</PageLink>
            </th>
            <th scope="col" className={thClasses}>
              Gold
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {result.upgrades.map((upgrade) => (
            <tr key={`${upgrade.part}-${upgrade.level}`}>
              <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap')}>
                {upgrade.name}{' '}
                <span className="text-zinc-500 dark:text-zinc-400">
                  ({PART_NAME[upgrade.part]} {upgrade.level})
                </span>
              </th>
              <td className={tdClasses}>{formatNumber(upgrade.howlite)}</td>
              <td className={tdClasses}>{formatNumber(upgrade.bloodstone)}</td>
              <td className={tdClasses}>{formatNumber(upgrade.gold)}</td>
            </tr>
          ))}
          <tr className={totalRowClasses}>
            <th scope="row" className={clsx(firstTdClasses, 'text-left font-semibold')}>
              Total
            </th>
            <td className={tdClasses}>{formatNumber(result.cost.howlite)}</td>
            <td className={tdClasses}>{formatNumber(result.cost.bloodstone)}</td>
            <td className={tdClasses}>{formatNumber(result.cost.gold)}</td>
          </tr>
        </tbody>
      </table>
    </TableRegion>
  );
}
