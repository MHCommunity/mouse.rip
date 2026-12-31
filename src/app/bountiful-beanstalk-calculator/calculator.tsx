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
  countWithinRange,
  firstThClasses,
  gearPrompt,
  hintClasses,
  labelClasses,
  mousePath,
  rowHeaderClasses,
  tdClasses,
  thClasses,
  totalRowClasses,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { buildCatalog, type Catalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { EMPTY_SETUP, cheesesFor } from '@/lib/catch-rate/options';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import {
  FABLED_FERTILIZER,
  GOLDEN_GOOSE_EGG,
  ITEM_NAME,
  LEAPING_LAVISH_BEANSTER,
  itemNameFor,
} from '@/lib/beanstalk-items';
import { optionalNumber, restoreFields, sameEntries, savedEntries, type SavedEntries } from '@/lib/saved-entries';
import { useStoredPlan } from '@/lib/use-stored-state';
import { formatCount, formatNumber } from '@/utils';

import { NumberField, Toggle } from '../catch-rate-estimator/fields';
import {
  AREAS,
  AREA_NAME,
  CHASE_HUNTS,
  FEATHER_MULTIPLIER,
  FLOORS,
  FLOOR_RULES,
  GOAL_ITEMS,
  QUALITY_MULTIPLIER,
  cheeseMultiplier,
  LOCATION_ID,
  LOOT_ORDER,
  QUALITIES,
  QUALITY_NAME,
  ROOM_NAME,
  TALL_VINE_COST,
  bossFor,
  huntsPerRoom,
  lootMultiplier,
  planRun,
  roomFor,
  runsFor,
  stageFor,
  tallVineRoutes,
  type Area,
  type AreaLoot,
  type Feather,
  type Plan,
  type Quality,
  type Recipes,
  type RoomType,
  type VineRoute,
} from './calc';
import type { EggPrice } from './data';
import { areaOdds, type AreaOdds } from './odds';

interface Entries extends RegionalBonuses {
  area: Area;
  quality: Quality;
  room: RoomType;
  cheese: string;
  condensedCreativity: boolean;
  feather: Feather;
  /** Rooms before waking the giant; 0 to let the meter fill on its own. */
  rooms: number;
  essence: boolean;
  weapon: string;
  base: string;
  charm: string;
  goal: string;
  wanted: number | undefined;
  have: number | undefined;
  fertilizer: number | undefined;
}

const EMPTY: Entries = {
  area: 'great_hall',
  quality: 'ultimate',
  room: 'egg',
  cheese: 'royal_beanster_cheese',
  condensedCreativity: true,
  feather: 'quill',
  rooms: 0,
  essence: true,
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
  goal: GOLDEN_GOOSE_EGG,
  wanted: 60_000,
  have: undefined,
  fertilizer: undefined,
};

const { toSaved, fromSaved } = savedEntries<Entries>();
export const EMPTY_SAVED = toSaved(EMPTY);

const ROOM_TYPES = Object.keys(ROOM_NAME) as RoomType[];
const FEATHERS: { value: Feather; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'feather', label: 'Golden Goose Feather (×2)' },
  { value: 'quill', label: 'Feather with the Golden Quill (×4)' },
];
const MAX_ROOMS = 10;
const MAX_COUNT = 10_000_000;

/** Entries saved on an earlier visit or carried by a link, if they still make sense. */
export function parseEntries(saved: unknown): SavedEntries<Entries> | undefined {
  const fields = restoreFields(saved, EMPTY_SAVED);
  if (!fields) return undefined;
  const entries = fromSaved(fields);
  const valid =
    validBonuses(entries) &&
    AREAS.includes(entries.area) &&
    QUALITIES.includes(entries.quality) &&
    ROOM_TYPES.includes(entries.room) &&
    FEATHERS.some((option) => option.value === entries.feather) &&
    (GOAL_ITEMS as readonly string[]).includes(entries.goal) &&
    [entries.cheese, entries.weapon, entries.base, entries.charm].every((value) => typeof value === 'string') &&
    [entries.condensedCreativity, entries.essence, entries.goldenShield, entries.riftstalker].every(
      (value) => typeof value === 'boolean',
    ) &&
    Number.isInteger(entries.rooms) &&
    [entries.bonusPower, entries.bonusLuck, entries.wanted, entries.have, entries.fertilizer].every(optionalNumber);
  if (!valid) return undefined;
  return toSaved(
    bonusesWithinRange({
      ...entries,
      rooms: Math.min(MAX_ROOMS, Math.max(0, entries.rooms)),
      wanted: countWithinRange(entries.wanted, MAX_COUNT),
      have: countWithinRange(entries.have, MAX_COUNT),
      fertilizer: countWithinRange(entries.fertilizer, MAX_COUNT),
    }),
  );
}

const hunts = (value: number) => formatNumber(Math.ceil(value - 1e-9));
/** Whole numbers from 100 up, one decimal from 1, and two below that, so a 2% Golden Goose doesn't show as 0. */
const amount = (value: number) => {
  const size = Math.abs(value);
  const places = size >= 100 ? 0 : size >= 1 ? 1 : 2;
  return formatNumber(Math.round(value * 10 ** places) / 10 ** places);
};
const signed = (value: number) => (value < 0 ? `−${amount(-value)}` : amount(value));
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const itemName = (type: string) => ITEM_NAME[type] ?? type;

export function BountifulBeanstalkCalculator({
  data,
  loot,
  recipes,
  prices,
}: {
  data: RawCatchRateData;
  loot: AreaLoot;
  recipes: Recipes;
  prices: EggPrice[];
}) {
  const catalog = useMemo(() => buildCatalog(data), [data]);
  const [saved, setSaved] = useStoredPlan('mouse.rip:bountiful-beanstalk-calculator', EMPTY_SAVED, parseEntries);
  const entries = useMemo(() => fromSaved(saved), [saved]);
  const update = (changes: Partial<Entries>) => setSaved((current) => toSaved({ ...fromSaved(current), ...changes }));
  return (
    <Calculator catalog={catalog} loot={loot} recipes={recipes} prices={prices} entries={entries} update={update} />
  );
}

/** The cheeses an area has attraction data for, with the castle's own first. */
function cheeseOptions(catalog: Catalog, area: Area) {
  return cheesesFor(catalog, LOCATION_ID, stageFor(area)).filter((cheese) => !cheese.type.startsWith('lunar_new_year'));
}

function Calculator({
  catalog,
  loot,
  recipes,
  prices,
  entries,
  update,
}: {
  catalog: Catalog;
  loot: AreaLoot;
  recipes: Recipes;
  prices: EggPrice[];
  entries: Entries;
  update: (changes: Partial<Entries>) => void;
}) {
  const weapons = useMemo<PickerOption[]>(
    () =>
      [...catalog.weapons.values()].map((item) => ({
        value: item.type,
        name: item.name,
        image: itemImageUrl(item.type),
      })),
    [catalog],
  );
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

  const { area } = entries;
  const castle = area !== 'beanstalk';
  const cheeses = useMemo(() => cheeseOptions(catalog, area), [catalog, area]);
  const cheese = cheeses.some((option) => option.type === entries.cheese) ? entries.cheese : 'gouda_cheese';
  const room = roomFor(area, entries.room);

  const { weapon, base, charm, goldenShield, riftstalker, bonuses, dragonsMight, bonusPower, bonusLuck, umbraFloor } =
    entries;
  const gear = useMemo(
    () => ({
      ...EMPTY_SETUP,
      weapon,
      base,
      charm,
      goldenShield,
      riftstalker,
      bonuses,
      extras: { dragonsMight, umbraFloor },
      bonusPower: bonusPower ?? 0,
      bonusLuck: bonusLuck ?? 0,
    }),
    [weapon, base, charm, goldenShield, riftstalker, bonuses, dragonsMight, bonusPower, bonusLuck, umbraFloor],
  );
  // Catch rates for every area with the castle cheese and with Gouda, for the plan and the Tall Vine routes.
  const odds = useMemo(() => {
    const at = (where: Area, type: string) => areaOdds(catalog, { ...gear, cheese: type }, where);
    return {
      plan: at(area, cheese),
      gouda: Object.fromEntries(AREAS.map((where) => [where, at(where, 'gouda_cheese')])) as Record<
        Area,
        AreaOdds | undefined
      >,
      castle: castle
        ? (Object.fromEntries(FLOORS.map((floor) => [floor, at(floor, cheese)])) as Record<Area, AreaOdds | undefined>)
        : undefined,
    };
  }, [catalog, gear, area, cheese, castle]);

  const settings = {
    area,
    room,
    quality: entries.quality,
    cheese,
    condensedCreativity: entries.condensedCreativity,
    feather: castle ? entries.feather : ('none' as Feather),
    rooms: entries.rooms,
    essence: entries.essence,
    loot,
    recipes,
  };
  const plan = odds.plan ? planRun({ ...settings, ...odds.plan }) : undefined;
  const huntsPerRun = plan?.run.hunts.total ?? Infinity;
  const stalled = plan !== undefined && !Number.isFinite(huntsPerRun);
  const progress = plan
    ? runsFor(entries.wanted ?? 0, entries.have ?? 0, plan.net[entries.goal] ?? 0, huntsPerRun)
    : undefined;

  // Tall Vine routes use the castle settings on the Dungeon and Ballroom when you're planning a castle run, and Gouda
  // in Standard rooms when you're planning the Beanstalk. The Beanstalk route uses your Beanstalk cheese or Gouda.
  const routes = (() => {
    if (!odds.plan) return undefined;
    const list: { area: Area; plan: Plan }[] = [];
    const beanstalk = area === 'beanstalk' ? odds.plan : odds.gouda.beanstalk;
    if (beanstalk) {
      list.push({
        area: 'beanstalk',
        plan: planRun({
          ...settings,
          ...beanstalk,
          area: 'beanstalk',
          cheese: area === 'beanstalk' ? cheese : 'gouda_cheese',
          quality: area === 'beanstalk' ? entries.quality : 'standard',
        }),
      });
    }
    for (const floor of ['dungeon', 'ballroom'] as const) {
      const floorOdds = odds.castle ? odds.castle[floor] : odds.gouda[floor];
      if (!floorOdds) continue;
      const plain = odds.castle
        ? {}
        : { cheese: 'gouda_cheese', quality: 'standard' as Quality, condensedCreativity: false };
      list.push({ area: floor, plan: planRun({ ...settings, ...floorOdds, area: floor, rooms: 0, ...plain }) });
    }
    return tallVineRoutes(entries.fertilizer ?? 0, list);
  })();

  const required = { 'a Physical weapon': entries.weapon, 'a base': entries.base };
  const goalName = itemNameFor(entries.goal, 2);
  const unit = castle ? 'run' : 'zone';

  return (
    <>
      <CalculatorWorkspace
        location="bountiful-beanstalk"
        title={castle ? 'Your castle run' : 'Your Beanstalk zone'}
        figure={
          progress && !progress.done && progress.hunts !== undefined
            ? formatCount(Math.ceil(progress.hunts - 1e-9), 'hunt')
            : undefined
        }
        message={!plan ? gearPrompt(required) : stalled ? noCatch(area) : summaryMessage(progress, goalName)}
        longForm
        breakdown={plan && !stalled ? `One ${unit}` : undefined}
        summary={
          !plan ? (
            <GearPrompt required={required} />
          ) : stalled ? (
            <p>{noCatch(area)}</p>
          ) : (
            <>
              <Metrics
                items={[
                  [`Hunts a ${unit}`, hunts(huntsPerRun)],
                  ...(castle ? ([['Rooms before the giant', formatNumber(plan.run.rooms)]] as [string, string][]) : []),
                  [`${goalName} a ${unit}`, signed(plan.net[entries.goal] ?? 0)],
                ]}
              />
              <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
                <GoalSentence progress={progress} goalName={goalName} wanted={entries.wanted ?? 0} unit={unit} />
              </p>
            </>
          )
        }
      >
        <form className="space-y-5" aria-label="Bountiful Beanstalk calculator" onSubmit={(e) => e.preventDefault()}>
          <GearLoader
            entries={entries}
            onChange={update}
            example={{ weapon: 'charming_princebot_weapon', base: 'empyrean_jewel_base' }}
            accepts={(setup) => catalog.weapons.has(setup.weapon) && catalog.bases.has(setup.base)}
            fromSetup={(setup) => ({ ...savedGear(setup), weapon: setup.weapon, charm: setup.charm })}
          />
          <div className="grid items-start gap-5 md:grid-cols-2">
            <div className="space-y-5">
              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Where you hunt</legend>
                <label className={labelClasses}>
                  Area
                  <NativeSelect
                    value={area}
                    onChange={(event) => {
                      const next = event.target.value as Area;
                      update({ area: next, room: roomFor(next, entries.room) });
                    }}
                  >
                    {AREAS.map((option) => (
                      <option key={option} value={option}>
                        {AREA_NAME[option]}
                        {option !== 'beanstalk' && ` (${FLOOR_RULES[option].vine} Vine)`}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                {castle && (
                  <label className={labelClasses}>
                    Room type
                    <NativeSelect value={room} onChange={(event) => update({ room: event.target.value as RoomType })}>
                      {FLOOR_RULES[area].rooms.map((option) => (
                        <option key={option} value={option}>
                          {ROOM_NAME[option]}
                        </option>
                      ))}
                    </NativeSelect>
                  </label>
                )}
                <label className={labelClasses}>
                  {castle ? 'Room quality' : 'Zone'}
                  <NativeSelect
                    value={entries.quality}
                    onChange={(event) => update({ quality: event.target.value as Quality })}
                  >
                    {QUALITIES.map((option) => (
                      <option key={option} value={option}>
                        {QUALITY_NAME[option]}
                      </option>
                    ))}
                  </NativeSelect>
                  {castle && (
                    <span className={hintClasses}>Every room in the run is counted as this type and quality.</span>
                  )}
                </label>
                <label className={labelClasses}>
                  Cheese
                  <NativeSelect value={cheese} onChange={(event) => update({ cheese: event.target.value })}>
                    {cheeses.map((option) => (
                      <option key={option.type} value={option.type}>
                        {option.name}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                {castle && (
                  <>
                    <label className={labelClasses}>
                      Embellishment
                      <NativeSelect
                        value={entries.feather}
                        onChange={(event) => update({ feather: event.target.value as Feather })}
                      >
                        {FEATHERS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                    <label className={labelClasses}>
                      Wake the giant
                      <NativeSelect
                        value={entries.rooms}
                        onChange={(event) => update({ rooms: Number(event.target.value) })}
                      >
                        <option value={0}>When the noise meter fills</option>
                        {Array.from({ length: MAX_ROOMS }, (_, i) => i + 1).map((count) => (
                          <option key={count} value={count}>
                            After {formatCount(count, 'room')}
                          </option>
                        ))}
                      </NativeSelect>
                      <span className={hintClasses}>Golden Harp Strings raise or lower the meter to match.</span>
                    </label>
                  </>
                )}
                <div className="flex flex-col gap-2">
                  <Toggle
                    checked={entries.condensedCreativity}
                    onChange={(value) => update({ condensedCreativity: value })}
                  >
                    Condensed Creativity lit <span className={hintClasses}>(×2 loot)</span>
                  </Toggle>
                  <Toggle checked={entries.essence} onChange={(value) => update({ essence: value })}>
                    Craft cheese with Magic Essence <span className={hintClasses}>(2 pieces a craft)</span>
                  </Toggle>
                </div>
              </fieldset>

              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Goal</legend>
                <label className={labelClasses}>
                  Collect
                  <NativeSelect value={entries.goal} onChange={(event) => update({ goal: event.target.value })}>
                    {GOAL_ITEMS.map((item) => (
                      <option key={item} value={item}>
                        {itemName(item)}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <div className="grid grid-cols-2 items-end gap-3">
                  <NumberField
                    label="How many"
                    value={entries.wanted}
                    min={0}
                    max={MAX_COUNT}
                    onChange={(value) => update({ wanted: value })}
                  />
                  <NumberField
                    label="In your inventory"
                    value={entries.have}
                    min={0}
                    max={MAX_COUNT}
                    onChange={(value) => update({ have: value })}
                  />
                </div>
                {entries.goal === GOLDEN_GOOSE_EGG && <EggPrices prices={prices} />}
                <NumberField
                  label="Fabled Fertilizer in your inventory"
                  value={entries.fertilizer}
                  min={0}
                  max={MAX_COUNT}
                  onChange={(value) => update({ fertilizer: value })}
                />
              </fieldset>
            </div>

            <fieldset className={clsx(styles.panel, 'space-y-4')}>
              <legend className={styles.legend}>Your trap</legend>
              <ItemPicker
                powerType="physical"
                label="Physical weapon"
                options={weapons}
                value={entries.weapon}
                onChange={(value) => update({ weapon: value })}
              />
              <ItemPicker
                label="Base"
                options={bases}
                value={entries.base}
                onChange={(value) => update({ base: value })}
              />
              <ItemPicker
                label="Charm"
                options={charms}
                value={entries.charm}
                onChange={(value) => update({ charm: value })}
                placeholder="No charm"
                clearable
                clearLabel="No charm"
              />
              <RegionalBonusFields
                entries={entries}
                location={LOCATION_ID}
                powerTypes={['physical']}
                onChange={update}
              />
              {odds.plan && (
                <p className={hintClasses}>
                  {percent(odds.plan.catchRate)} catch rate on the {AREA_NAME[area]} mice, and{' '}
                  {percent(odds.plan.boss.catchRate)} on{' '}
                  <PageLink href={mousePath(bossFor(area))}>{catalog.mice.get(bossFor(area))?.name}</PageLink>.
                </p>
              )}
            </fieldset>
          </div>
          <StartOver
            value={entries}
            empty={sameEntries(toSaved(entries), EMPTY_SAVED)}
            onClear={() => update(EMPTY)}
            onRestore={update}
            plan={toSaved(entries)}
          />
        </form>
      </CalculatorWorkspace>

      {plan && !stalled && (
        <>
          <RunTable plan={plan} area={area} />
          <LootTable plan={plan} />
        </>
      )}
      {routes && <TallVineTable routes={routes} have={entries.fertilizer ?? 0} castle={castle} />}
      {plan && !stalled && (
        <Rules
          plan={plan}
          area={area}
          entries={{ ...entries, cheese }}
          cheeseName={catalog.cheeseName.get(cheese) ?? cheese}
        />
      )}
    </>
  );
}

function noCatch(area: Area) {
  return `This trap can't catch ${area === 'beanstalk' ? 'Vinneus Stalkhome' : 'the giant'}. Only Physical traps work in the Bountiful Beanstalk.`;
}

function summaryMessage(progress: ReturnType<typeof runsFor> | undefined, goalName: string) {
  if (!progress) return undefined;
  if (progress.done) return `You already have the ${goalName} you want.`;
  if (progress.runs === undefined) return `This plan doesn't bring in more ${goalName} than it spends.`;
  return undefined;
}

function GoalSentence({
  progress,
  goalName,
  wanted,
  unit,
}: {
  progress: ReturnType<typeof runsFor> | undefined;
  goalName: string;
  wanted: number;
  unit: string;
}) {
  if (!progress) return null;
  if (wanted <= 0) return <>Enter how many {goalName} you want.</>;
  if (progress.done) return <>You already have the {goalName} you want.</>;
  if (progress.runs === undefined) {
    return <>This plan spends more {goalName} on cheese than it brings in. Try a cheaper cheese or another room.</>;
  }
  return (
    <>
      {formatNumber(wanted)} {goalName} takes about {formatCount(progress.runs, unit)} (
      {formatCount(Math.ceil(progress.hunts - 1e-9), 'hunt')}).
    </>
  );
}

function EggPrices({ prices }: { prices: EggPrice[] }) {
  if (prices.length === 0) return null;
  const goose = prices.find((price) => price.type === 'golden_goose_stat_item');
  const gooseEggs = goose?.costs.find((cost) => cost.type === GOLDEN_GOOSE_EGG)?.quantity;
  const rows = prices.filter((price) =>
    [
      'golden_goose_stat_item',
      'royal_ruby_refractor_base',
      'legendary_kingbot_weapon',
      'infinite_dark_magic_mirror_weapon',
    ].includes(price.type),
  );
  return (
    <ul className={clsx(hintClasses, 'space-y-1')}>
      {rows.map((price) => (
        <li key={price.type}>
          <PageLink href={itemPath(price.type)}>{price.name}</PageLink>:{' '}
          {price.costs
            .map((cost) => {
              const eggs =
                cost.type === 'golden_goose_stat_item' && gooseEggs
                  ? ` (${formatNumber(cost.quantity * gooseEggs)} eggs)`
                  : '';
              return `${formatNumber(cost.quantity)} ${itemNameFor(cost.type, cost.quantity)}${eggs}`;
            })
            .join(', ')}
        </li>
      ))}
    </ul>
  );
}

function RunTable({ plan, area }: { plan: Plan; area: Area }) {
  const { run } = plan;
  const castle = area !== 'beanstalk';
  const boss = castle ? FLOOR_RULES[area].giant : 'vinneus_stalkhome';
  const rows = castle
    ? [
        { key: 'rooms', label: `${formatCount(run.rooms, 'room')} until the giant wakes`, hunts: run.hunts.rooms },
        { key: 'chase', label: 'Giant Chase', hunts: run.hunts.chase },
        { key: 'boss', label: 'The giant', hunts: run.hunts.boss, boss },
      ]
    : [
        { key: 'zone', label: 'Zone', hunts: run.hunts.rooms },
        { key: 'boss', label: 'Vinneus Stalkhome', hunts: run.hunts.boss, boss },
      ];
  const harp = run.harp.down + run.harp.up;
  return (
    <div className="mt-6">
      <TableRegion label={`Hunts in one ${castle ? 'run' : 'zone'}`}>
        <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Part
              </th>
              <th scope="col" className={thClasses}>
                Hunts
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row" className={rowHeaderClasses}>
                  {row.boss ? <PageLink href={mousePath(row.boss)}>{row.label}</PageLink> : row.label}
                </th>
                <td data-label="Hunts" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                  {amount(row.hunts)}
                </td>
              </tr>
            ))}
            <tr className={totalRowClasses}>
              <th scope="row" className={clsx(rowHeaderClasses, 'text-left font-semibold')}>
                Total
              </th>
              <td data-label="Hunts" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                {hunts(run.hunts.total)}
              </td>
            </tr>
          </tbody>
        </table>
      </TableRegion>
      <p className="mt-3 text-sm/6 text-zinc-600 dark:text-zinc-400">
        About {formatNumber(Math.round(run.catches))} catches and {hunts(run.cheese)} pieces of cheese.
        {castle && (
          <>
            {' '}
            The meter gains about {amount(run.noisePerHunt)} noise a hunt against a maximum of{' '}
            {formatNumber(FLOOR_RULES[area].maxNoise)}
            {run.naturalRooms !== run.rooms && (
              <>, and fills on its own after {formatCount(run.naturalRooms, 'room')}</>
            )}
            .
            {harp > 0 && (
              <>
                {' '}
                Waking the giant after {formatCount(run.rooms, 'room')} takes about {formatNumber(Math.ceil(harp))}{' '}
                Golden Harp Strings, played {run.harp.up > 0 ? 'to raise' : 'to lower'} the meter.
              </>
            )}
          </>
        )}
      </p>
    </div>
  );
}

function LootTable({ plan }: { plan: Plan }) {
  const { run, cost, net } = plan;
  const perHunt = (value: number) => value / run.hunts.total;
  const spent = (item: string) => (cost[item] ?? 0) + (item === FABLED_FERTILIZER ? run.vineCost : 0);
  const rows = LOOT_ORDER.filter((item) => (run.loot[item] ?? 0) > 0 || spent(item) > 0);
  return (
    <TableRegion label="Loot" className="mt-6">
      <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
        <thead className="bg-zinc-50 dark:bg-zinc-800/50">
          <tr>
            <th scope="col" className={firstThClasses}>
              Item
            </th>
            <th scope="col" className={thClasses}>
              A hunt
            </th>
            <th scope="col" className={thClasses}>
              Looted
            </th>
            <th scope="col" className={thClasses}>
              Spent
            </th>
            <th scope="col" className={thClasses}>
              Net
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {rows.map((item) => (
            <tr key={item}>
              <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap')}>
                <PageLink href={itemPath(item)}>{itemName(item)}</PageLink>
              </th>
              <td data-label="A hunt" className={tdClasses}>
                {run.loot[item] ? amount(perHunt(run.loot[item])) : '—'}
              </td>
              <td data-label="Looted" className={tdClasses}>
                {run.loot[item] ? amount(run.loot[item]) : '—'}
              </td>
              <td data-label="Spent" className={tdClasses}>
                {spent(item) > 0 ? amount(spent(item)) : '—'}
              </td>
              <td
                data-label="Net"
                className={clsx(
                  tdClasses,
                  (net[item] ?? 0) < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-zinc-950 dark:text-white',
                )}
              >
                {signed(net[item] ?? 0)}
              </td>
            </tr>
          ))}
          {(cost.gold ?? 0) > 0 && (
            <tr>
              <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap')}>
                Gold for cheese
              </th>
              <td data-label="A hunt" className={tdClasses}>
                —
              </td>
              <td data-label="Looted" className={tdClasses}>
                —
              </td>
              <td data-label="Spent" className={tdClasses}>
                {formatNumber(Math.round(cost.gold))}
              </td>
              <td data-label="Net" className={tdClasses}>
                —
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </TableRegion>
  );
}

function TallVineTable({ routes, have, castle }: { routes: VineRoute[]; have: number; castle: boolean }) {
  return (
    <section className="mt-8" aria-labelledby="beanstalk-tall-vine">
      <h2 id="beanstalk-tall-vine" className="text-base font-semibold text-zinc-950 dark:text-white">
        Fabled Fertilizer for a Tall Vine
      </h2>
      <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
        A Tall Vine to the Great Hall takes {formatNumber(TALL_VINE_COST)} Fabled Fertilizer
        {have > 0 && <>, and you have {formatNumber(have)}</>}.{' '}
        {castle
          ? 'The Dungeon and Ballroom rows use your cheese, room quality, and embellishment, and let the meter fill on its own. The Beanstalk row uses Gouda in a Standard zone.'
          : 'The Dungeon and Ballroom rows use Gouda in Standard rooms and let the meter fill on its own.'}
      </p>
      <TableRegion label="Routes to a Tall Vine" className="mt-4">
        <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Route
              </th>
              <th scope="col" className={thClasses}>
                Fertilizer a trip
              </th>
              <th scope="col" className={thClasses}>
                Hunts a trip
              </th>
              <th scope="col" className={thClasses}>
                Trips
              </th>
              <th scope="col" className={thClasses}>
                Hunts
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {routes.map((route) => (
              <tr key={route.area}>
                <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap')}>
                  {route.area === 'beanstalk'
                    ? 'Beanstalk zones'
                    : `${FLOOR_RULES[route.area as Exclude<Area, 'beanstalk'>].vine} Vines to the ${AREA_NAME[route.area]}`}
                </th>
                <td data-label="Fertilizer a trip" className={tdClasses}>
                  {signed(route.perRun)}
                </td>
                <td data-label="Hunts a trip" className={tdClasses}>
                  {Number.isFinite(route.huntsPerRun) ? hunts(route.huntsPerRun) : '—'}
                </td>
                <td data-label="Trips" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                  {route.progress.done
                    ? '—'
                    : route.progress.runs === undefined
                      ? 'Never'
                      : formatNumber(route.progress.runs)}
                </td>
                <td data-label="Hunts" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                  {route.progress.done ? '—' : route.progress.hunts === undefined ? '—' : hunts(route.progress.hunts)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}

function Rules({ plan, area, entries, cheeseName }: { plan: Plan; area: Area; entries: Entries; cheeseName: string }) {
  const castle = area !== 'beanstalk';
  const multiplier = lootMultiplier({
    ...entries,
    feather: castle ? entries.feather : 'none',
    cheese: castle ? entries.cheese : '',
  });
  const factors = [
    `${QUALITY_NAME[entries.quality]} ${castle ? 'room' : 'zone'} (×${QUALITY_MULTIPLIER[entries.quality]})`,
    ...(castle ? [`${cheeseName} (×${cheeseMultiplier(entries.cheese)})`] : []),
    ...(castle && entries.feather !== 'none' ? [`embellishment (×${FEATHER_MULTIPLIER[entries.feather]})`] : []),
    ...(entries.condensedCreativity ? ['Condensed Creativity (×2)'] : []),
  ];
  return (
    <section className="mt-8" aria-labelledby="beanstalk-rules">
      <h2 id="beanstalk-rules" className="text-base font-semibold text-zinc-950 dark:text-white">
        How it adds up
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm/6 text-zinc-600 dark:text-zinc-400">
        <li>
          Each catch drops {formatCount(multiplier, castle ? 'item' : 'Magic Bean')}
          {castle && <> of the room&apos;s loot</>}: {listFormat.format(factors)}.
          {castle && <> Catches in the Giant Chase, and the giant itself, drop twice that.</>}
        </li>
        {castle ? (
          <>
            <li>
              A catch makes as much noise as it drops loot. A miss makes room quality × embellishment noise
              {entries.cheese === LEAPING_LAVISH_BEANSTER && <>, times 4 for Leaping Lavish Beanster</>}.
            </li>
            <li>
              A room is {formatCount(huntsPerRoom(entries.cheese), 'hunt')}. The Giant Chase is {CHASE_HUNTS} hunts, and
              the last one meets the giant, who stays until caught.
            </li>
            <li>The vine costs {formatNumber(plan.run.vineCost)} Fabled Fertilizer.</li>
          </>
        ) : (
          <li>
            The zone&apos;s 20th hunt meets Vinneus Stalkhome, who stays until caught and drops 20 Magic Beans and a
            Fabled Fertilizer on top of the zone&apos;s beans.
          </li>
        )}
        <li>
          Ancient Relics, the Condensed Creativity mice drop, and the {castle ? 'giant' : 'boss'}&apos;s random loot are
          MHCT averages, which leave out what Condensed Creativity adds. Cheese costs come from the Bountiful Beanstalk
          Cheese Shoppe.
        </li>
      </ul>
      <p className="mt-3 text-sm/6 text-zinc-600 dark:text-zinc-400">
        Rules from <PageLink href="https://mhwiki.hitgrab.com/wiki/index.php/Bountiful_Beanstalk">MHWiki</PageLink>.
        Attraction and drop rates come from <PageLink href="https://www.mhct.win/">MHCT</PageLink>.
      </p>
    </section>
  );
}

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });
