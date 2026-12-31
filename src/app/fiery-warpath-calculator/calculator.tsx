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
  firstTdClasses,
  gearPrompt,
  hintClasses,
  labelClasses,
  leftThClasses,
  mousePath,
  rowHeaderClasses,
  tdClasses,
  thClasses,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { buildCatalog, type Catalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate, type Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP, cheesesFor } from '@/lib/catch-rate/options';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import { optionalNumber, restoreFields, sameEntries, savedEntries, type SavedEntries } from '@/lib/saved-entries';
import { useStoredPlan } from '@/lib/use-stored-state';
import { formatCount, formatNumber } from '@/utils';

import {
  GROUPS,
  GROUP_CHARMS,
  GROUP_NAME,
  GROUP_POWER,
  MAX_STREAK,
  SUPER_COMMANDER_CHARM,
  SUPPORT_UNTIL,
  WARDENS_TO_CATCH,
  WAVES,
  WAVE_GROUPS,
  charmFor,
  groupsIn,
  oddsFromEstimate,
  runWave,
  runWaveFour,
  streakRemoved,
  waveSize,
  type CharmTier,
  type Group,
  type HuntOdds,
  type WaveFourResult,
  type WaveNumber,
  type WaveResult,
} from './calc';
import { LOCATION, POWER_TYPES, type PowerTrap } from './data';

const STAGES = ['Wave 1', 'Wave 2', 'Wave 3', 'Wave 4'] as const;
type Stage = (typeof STAGES)[number];
const TIERS: readonly CharmTier[] = ['super', 'warpath', 'none'];
const TIER_NAME: Record<CharmTier, string> = {
  super: 'Super Warpath charm',
  warpath: 'Warpath charm',
  none: 'No charm',
};
/** What each weapon is for, in its label. */
const POWER_USE: Record<PowerTrap, string> = {
  physical: 'Physical weapon',
  tactical: 'Tactical weapon (Cavalry)',
  hydro: 'Hydro weapon (Mages)',
  arcane: 'Arcane weapon (Artillery)',
};

interface Entries extends RegionalBonuses {
  physical: string;
  tactical: string;
  hydro: string;
  arcane: string;
  base: string;
  /** The wave to start from: 1 to 4. */
  start: number;
  cheese: Record<Stage, string>;
  /** The charm armed against each group, in every wave it's in. */
  charms: Record<Group, CharmTier>;
  /** Arm a Super Warpath Commander's Charm at this streak; 0 for never. */
  commander: number;
  /** The charm for Wave 4, or '' for none. */
  waveFourCharm: string;
}

const EMPTY: Entries = {
  physical: '',
  tactical: '',
  hydro: '',
  arcane: '',
  base: '',
  goldenShield: true,
  bonuses: [],
  dragonsMight: false,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  umbraFloor: 0,
  start: 1,
  cheese: {
    'Wave 1': 'super_brie_cheese',
    'Wave 2': 'super_brie_cheese',
    'Wave 3': 'super_brie_cheese',
    'Wave 4': 'super_brie_cheese',
  },
  charms: {
    warriors: 'super',
    scouts: 'super',
    archers: 'super',
    cavalry: 'super',
    mages: 'super',
    artillery: 'none',
  },
  commander: 0,
  waveFourCharm: '',
};

type Saved = SavedEntries<Entries>;
const { toSaved, fromSaved } = savedEntries<Entries>();

export const EMPTY_SAVED = toSaved(EMPTY);

const validTier = (group: Group, tier: unknown) =>
  tier === 'none' || ((tier === 'warpath' || tier === 'super') && Boolean(GROUP_CHARMS[group]));

/** Entries saved on an earlier visit or carried by a link, if they still make sense. */
export function parseEntries(saved: unknown): Saved | undefined {
  const fields = restoreFields(saved, EMPTY_SAVED);
  if (!fields) return undefined;
  const entries = fromSaved(fields);
  const valid =
    validBonuses(entries) &&
    [...POWER_TYPES.map((type) => entries[type]), entries.base, entries.waveFourCharm].every(
      (value) => typeof value === 'string',
    ) &&
    [entries.goldenShield, entries.riftstalker].every((value) => typeof value === 'boolean') &&
    [entries.bonusPower, entries.bonusLuck].every(optionalNumber) &&
    STAGES.every((stage) => typeof entries.cheese[stage] === 'string') &&
    GROUPS.every((group) => validTier(group, entries.charms[group])) &&
    Number.isInteger(entries.start) &&
    entries.start >= 1 &&
    entries.start <= 4 &&
    Number.isInteger(entries.commander) &&
    entries.commander >= 0 &&
    entries.commander <= MAX_STREAK;
  if (!valid) return undefined;
  return toSaved(bonusesWithinRange(entries));
}

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const headingClasses = 'text-base font-semibold text-zinc-950 dark:text-white';
const noteClasses = 'mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400';
const totalTdClasses =
  'whitespace-nowrap px-3 py-3 text-right text-sm font-semibold tabular-nums text-zinc-950 dark:text-white';
const leftTdClasses = 'whitespace-nowrap px-3 py-3 text-left text-sm text-zinc-600 dark:text-zinc-400';
/** Averages shown as whole numbers, so a total adds up from the rows a hunter sees. */
const whole = (value: number) => Math.round(value);

/** The entries that change catch rates. */
type Gear = Pick<Entries, PowerTrap | 'base' | 'cheese' | 'charms' | 'waveFourCharm' | keyof RegionalBonuses>;

function setupFor(gear: Gear, stage: Stage, weapon: string, charm: string, guards = false): Setup {
  return {
    ...EMPTY_SETUP,
    location: LOCATION,
    stage,
    cheese: gear.cheese[stage],
    weapon,
    base: gear.base,
    charm,
    goldenShield: gear.goldenShield,
    riftstalker: gear.riftstalker,
    bonuses: gear.bonuses,
    bonusPower: gear.bonusPower ?? 0,
    bonusLuck: gear.bonusLuck ?? 0,
    extras: { dragonsMight: gear.dragonsMight, umbraFloor: gear.umbraFloor, warpathGuards: guards },
  };
}

/** The weapon for a group: its own power type's if there's one, otherwise the Physical weapon. */
const weaponFor = (gear: Gear, group: Group) => gear[GROUP_POWER[group]] || gear.physical;

interface WaveOdds {
  /** The hunt while targeting each group, with its charm. */
  byGroup: Partial<Record<Group, HuntOdds>>;
  /** The hunt with a Super Warpath Commander's Charm, with each group's weapon, where there's data for it. */
  commander: Partial<Record<Group, HuntOdds>>;
  /** Groups whose charm has no attraction data with this cheese, so the no-charm rates stand in. */
  noCharmData: Group[];
}

interface AllOdds {
  waves: Record<WaveNumber, WaveOdds>;
  guarded: HuntOdds | undefined;
  open: HuntOdds | undefined;
}

function oddsFor(catalog: Catalog, gear: Gear): AllOdds | undefined {
  if (!gear.physical || !gear.base) return undefined;
  const run = (setup: Setup) => {
    const result = estimate(setup, catalog);
    return result ? oddsFromEstimate(result) : undefined;
  };
  const waves = {} as Record<WaveNumber, WaveOdds>;
  for (const wave of WAVES) {
    const stage = STAGES[wave - 1];
    const odds: WaveOdds = { byGroup: {}, commander: {}, noCharmData: [] };
    for (const group of groupsIn(wave)) {
      const charm = charmFor(group, gear.charms[group]);
      const hunt = run(setupFor(gear, stage, weaponFor(gear, group), charm));
      if (hunt) odds.byGroup[group] = hunt;
      if (hunt && charm && hunt.charm !== charm) odds.noCharmData.push(group);
      const commander = run(setupFor(gear, stage, weaponFor(gear, group), SUPER_COMMANDER_CHARM));
      if (commander?.charm === SUPER_COMMANDER_CHARM) odds.commander[group] = commander;
    }
    waves[wave] = odds;
  }
  return {
    waves,
    guarded: run(setupFor(gear, 'Wave 4', gear.physical, gear.waveFourCharm, true)),
    open: run(setupFor(gear, 'Wave 4', gear.physical, gear.waveFourCharm, false)),
  };
}

interface Plan {
  waves: WaveResult[];
  waveFour: WaveFourResult | undefined;
  /** Waves with no estimate: no attraction data for the cheese, or a group the trap can't clear. */
  missing: { wave: number; reason: string }[];
  /** Waves where the Commander's Charm has no data with that cheese. */
  noCommanderData: WaveNumber[];
  hunts: number;
  cheese: number;
  charms: Record<string, number>;
}

function planFor(odds: AllOdds, entries: Pick<Entries, 'start' | 'commander'>): Plan {
  const plan: Plan = {
    waves: [],
    waveFour: undefined,
    missing: [],
    noCommanderData: [],
    hunts: 0,
    cheese: 0,
    charms: {},
  };
  const addCharms = (charms: Record<string, number>) => {
    for (const [type, count] of Object.entries(charms)) plan.charms[type] = (plan.charms[type] ?? 0) + count;
  };
  for (const wave of WAVES) {
    if (wave < entries.start) continue;
    const waveOdds = odds.waves[wave];
    const useCommander = entries.commander > 0 && Object.keys(waveOdds.commander).length > 0;
    if (entries.commander > 0 && !useCommander) plan.noCommanderData.push(wave);
    const result = runWave({
      wave,
      oddsFor: (group) => waveOdds.byGroup[group],
      commander: useCommander
        ? { streak: entries.commander, oddsFor: (group) => waveOdds.commander[group] }
        : undefined,
    });
    if (result.stalled) {
      plan.missing.push({
        wave,
        reason: waveOdds.byGroup[result.stalled]
          ? `Wave ${wave} doesn’t end: this trap can’t clear the ${GROUP_NAME[result.stalled].toLowerCase()}.`
          : `No Wave ${wave} attraction data for that cheese.`,
      });
      continue;
    }
    plan.waves.push(result);
    plan.hunts += result.hunts;
    plan.cheese += result.cheese;
    addCharms(result.charms);
  }
  if (!odds.guarded || !odds.open) {
    plan.missing.push({ wave: 4, reason: 'No Wave 4 attraction data for that cheese.' });
  } else {
    const four = runWaveFour(odds.guarded, odds.open);
    if (four.stalled) {
      plan.missing.push({
        wave: 4,
        reason:
          four.stalled === 'warden'
            ? 'This trap can’t catch the Theurgy Wardens.'
            : 'This trap can’t catch the Warmonger.',
      });
    } else {
      plan.waveFour = four;
      plan.hunts += four.hunts;
      plan.cheese += four.cheese;
    }
  }
  return plan;
}

export function FieryWarpathCalculator({ data }: { data: RawCatchRateData }) {
  const catalog = useMemo(() => buildCatalog(data), [data]);
  const [saved, setSaved] = useStoredPlan('mouse.rip:fiery-warpath-calculator', EMPTY_SAVED, parseEntries);
  const entries = useMemo(() => fromSaved(saved), [saved]);
  const setEntries = (update: (current: Entries) => Entries) =>
    setSaved((current) => toSaved(update(fromSaved(current))));
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));
  const setCheese = (stage: Stage) => (value: string) =>
    setEntries((current) => ({ ...current, cheese: { ...current.cheese, [stage]: value } }));
  const setCharm = (group: Group) => (value: CharmTier) =>
    setEntries((current) => ({ ...current, charms: { ...current.charms, [group]: value } }));

  return (
    <Calculator
      catalog={catalog}
      entries={entries}
      set={set}
      setCheese={setCheese}
      setCharm={setCharm}
      loadGear={(changes) => setSaved((current) => toSaved({ ...fromSaved(current), ...changes }))}
    />
  );
}

function Calculator({
  catalog,
  entries,
  set,
  setCheese,
  setCharm,
  loadGear,
}: {
  catalog: Catalog;
  entries: Entries;
  set: <K extends keyof Entries>(key: K) => (value: Entries[K]) => void;
  setCheese: (stage: Stage) => (value: string) => void;
  setCharm: (group: Group) => (value: CharmTier) => void;
  loadGear: (changes: Partial<Entries>) => void;
}) {
  const options = useMemo(() => {
    const picker = (items: Iterable<{ type: string; name: string }>): PickerOption[] =>
      [...items].map((item) => ({ value: item.type, name: item.name, image: itemImageUrl(item.type) }));
    const weapons = Object.fromEntries(
      POWER_TYPES.map((type) => [type, picker([...catalog.weapons.values()].filter((w) => w.powerType === type))]),
    ) as Record<PowerTrap, PickerOption[]>;
    return {
      weapons,
      bases: picker(catalog.bases.values()),
      charms: picker(catalog.charms.values()),
      cheese: Object.fromEntries(STAGES.map((stage) => [stage, cheesesFor(catalog, LOCATION, stage)])) as Record<
        Stage,
        { type: string; name: string }[]
      >,
    };
  }, [catalog]);

  const {
    physical,
    tactical,
    hydro,
    arcane,
    base,
    goldenShield,
    riftstalker,
    bonuses,
    dragonsMight,
    bonusPower,
    umbraFloor,
    bonusLuck,
    cheese,
    charms,
    waveFourCharm,
  } = entries;
  // About 35 estimates, so they only rerun when the gear changes, not the starting wave or the Commander streak.
  const odds = useMemo(
    () =>
      oddsFor(catalog, {
        physical,
        tactical,
        hydro,
        arcane,
        base,
        goldenShield,
        riftstalker,
        bonuses,
        dragonsMight,
        bonusPower,
        umbraFloor,
        bonusLuck,
        cheese,
        charms,
        waveFourCharm,
      }),
    [
      catalog,
      physical,
      tactical,
      hydro,
      arcane,
      base,
      goldenShield,
      riftstalker,
      bonuses,
      dragonsMight,
      bonusPower,
      umbraFloor,
      bonusLuck,
      cheese,
      charms,
      waveFourCharm,
    ],
  );
  const { start, commander } = entries;
  const plan = useMemo(() => odds && planFor(odds, { start, commander }), [odds, start, commander]);

  const cheeseName = (type: string) => catalog.cheeseName.get(type) ?? type;
  const charmName = (type: string) => catalog.charms.get(type)?.name ?? type;
  const mouseName = (type: string) => catalog.mice.get(type)?.name ?? type;
  const gear = { 'a Physical weapon': physical, 'a base': base };
  const complete = plan && plan.missing.length === 0;

  return (
    <>
      <CalculatorWorkspace
        location="fiery-warpath"
        title="Your Warpath run"
        figure={complete ? formatCount(whole(plan.hunts), 'hunt') : undefined}
        message={plan ? plan.missing.map((row) => row.reason).join(' ') : gearPrompt(gear)}
        longForm
        breakdown={plan ? 'Waves, groups, and streaks' : undefined}
        summary={
          <>
            {plan && <Headline plan={plan} start={start} />}
            {!plan && <GearPrompt required={gear} />}
          </>
        }
      >
        <form className="space-y-5" aria-label="Fiery Warpath calculator" onSubmit={(e) => e.preventDefault()}>
          <GearLoader
            entries={entries}
            onChange={loadGear}
            example={{
              physical: 'rhinobot_weapon',
              tactical: 'zugzwang_ultimate_move_weapon',
              hydro: 'oasis_water_node_weapon',
              arcane: 'grand_arcanum_weapon',
              base: 'clockwork_base',
            }}
            accepts={(gear) => catalog.weapons.has(gear.weapon) && catalog.bases.has(gear.base)}
            fromSetup={(gear) => ({
              ...savedGear(gear),
              [catalog.weapons.get(gear.weapon)!.powerType]: gear.weapon,
            })}
          />
          <div className="grid items-start gap-5 md:grid-cols-2">
            <fieldset className={clsx(styles.panel, 'space-y-4')}>
              <legend className={styles.legend}>Your traps</legend>
              {POWER_TYPES.map((type) => (
                <ItemPicker
                  key={type}
                  powerType={type}
                  label={POWER_USE[type]}
                  options={options.weapons[type]}
                  value={entries[type]}
                  onChange={set(type)}
                  clearable={type !== 'physical'}
                  clearLabel={type !== 'physical' ? 'Use the Physical weapon' : undefined}
                  placeholder={type !== 'physical' ? 'Use the Physical weapon' : undefined}
                />
              ))}
              <ItemPicker label="Base" options={options.bases} value={entries.base} onChange={set('base')} />
              <RegionalBonusFields entries={entries} location={LOCATION} powerTypes={POWER_TYPES} onChange={loadGear} />
            </fieldset>

            <div className="space-y-5">
              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Waves</legend>
                <label className={labelClasses}>
                  Start at
                  <NativeSelect value={entries.start} onChange={(e) => set('start')(Number(e.target.value))}>
                    {[1, 2, 3, 4].map((wave) => (
                      <option key={wave} value={wave}>
                        Wave {wave}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {STAGES.map((stage, i) =>
                    i + 1 < entries.start ? null : (
                      <label key={stage} className={labelClasses}>
                        {stage} cheese
                        <NativeSelect value={entries.cheese[stage]} onChange={(e) => setCheese(stage)(e.target.value)}>
                          {options.cheese[stage].map(({ type, name }) => (
                            <option key={type} value={type}>
                              {name}
                            </option>
                          ))}
                        </NativeSelect>
                      </label>
                    ),
                  )}
                </div>
              </fieldset>

              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Charms</legend>
                <div className="grid grid-cols-2 gap-3">
                  {GROUPS.filter((group) => GROUP_CHARMS[group]).map((group) => (
                    <label key={group} className={labelClasses}>
                      {GROUP_NAME[group]}
                      <NativeSelect
                        value={entries.charms[group]}
                        onChange={(e) => setCharm(group)(e.target.value as CharmTier)}
                      >
                        {TIERS.map((tier) => (
                          <option key={tier} value={tier}>
                            {TIER_NAME[tier]}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                  ))}
                </div>
                <p className={hintClasses}>
                  Artillery has no Warpath charm, so Flame Ordnance are hunted with no charm.
                </p>
                <label className={labelClasses}>
                  Super Warpath Commander’s Charm
                  <NativeSelect value={entries.commander} onChange={(e) => set('commander')(Number(e.target.value))}>
                    <option value={0}>Don’t use</option>
                    {Array.from({ length: MAX_STREAK - 1 }, (_, i) => i + 2).map((streak) => (
                      <option key={streak} value={streak}>
                        Arm at a streak of {streak}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <ItemPicker
                  label="Wave 4 charm"
                  options={options.charms}
                  value={entries.waveFourCharm}
                  onChange={set('waveFourCharm')}
                  placeholder="No charm"
                  clearable
                  clearLabel="No charm"
                />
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

      {plan && (plan.waves.length > 0 || plan.waveFour) && (
        <>
          <WaveTable plan={plan} cheeseName={cheeseName} cheese={entries.cheese} />
          <GroupTable plan={plan} odds={odds} mouseName={mouseName} />
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <CharmTable plan={plan} charmName={charmName} />
            <StreakTable plan={plan} />
          </div>
        </>
      )}

      <Notes />
    </>
  );
}

function Headline({ plan, start }: { plan: Plan; start: number }) {
  if (plan.missing.length > 0) {
    return (
      <>
        {plan.missing.map((row) => (
          <p key={row.wave}>{row.reason}</p>
        ))}
        <p className={noteClasses}>Pick another cheese or weapon for {plan.missing.length === 1 ? 'it' : 'them'}.</p>
      </>
    );
  }
  return (
    <>
      <Metrics
        items={[
          ['Estimated hunts', formatNumber(whole(plan.hunts))],
          ['Cheese used', formatNumber(whole(plan.cheese))],
        ]}
      />
      <p>
        {start === 1
          ? 'From Wave 1 to the Warmonger, for one Warpath Victory.'
          : start === 4
            ? 'Wave 4 and the Warmonger.'
            : `From Wave ${start} to the Warmonger.`}
      </p>
      {plan.noCommanderData.length > 0 && (
        <p className={noteClasses}>
          There’s no attraction data for the Super Warpath Commander’s Charm with that cheese in{' '}
          {new Intl.ListFormat('en').format(plan.noCommanderData.map((wave) => `Wave ${wave}`))}, so it isn’t counted
          there.
        </p>
      )}
    </>
  );
}

function WaveTable({
  plan,
  cheeseName,
  cheese,
}: {
  plan: Plan;
  cheeseName: (type: string) => string;
  cheese: Entries['cheese'];
}) {
  const totals = {
    hunts: plan.waves.reduce((sum, wave) => sum + whole(wave.hunts), 0) + whole(plan.waveFour?.hunts ?? 0),
    cheese: plan.waves.reduce((sum, wave) => sum + whole(wave.cheese), 0) + whole(plan.waveFour?.cheese ?? 0),
    retreated: plan.waves.reduce((sum, wave) => sum + whole(wave.streakRetreats + wave.commanderRetreats), 0),
  };
  return (
    <TableRegion label="Waves" className="mt-6">
      <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
        <thead className="bg-zinc-50 dark:bg-zinc-800/50">
          <tr>
            <th scope="col" className={firstThClasses}>
              Wave
            </th>
            <th scope="col" className={leftThClasses}>
              Cheese
            </th>
            <th scope="col" className={thClasses}>
              Mice
            </th>
            <th scope="col" className={thClasses}>
              Hunts
            </th>
            <th scope="col" className={thClasses}>
              Cheese used
            </th>
            <th scope="col" className={thClasses}>
              Retreated
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {plan.waves.map((wave) => (
            <tr key={wave.wave}>
              <th scope="row" className={rowHeaderClasses}>
                Wave {wave.wave}
              </th>
              <td data-label="Cheese" data-wide="" className={leftTdClasses}>
                <PageLink href={itemPath(cheese[STAGES[wave.wave - 1]])}>
                  {cheeseName(cheese[STAGES[wave.wave - 1]])}
                </PageLink>
              </td>
              <td data-label="Mice" className={tdClasses}>
                {formatNumber(waveSize(wave.wave))}
              </td>
              <td data-label="Hunts" className={tdClasses}>
                {formatNumber(whole(wave.hunts))}
              </td>
              <td data-label="Cheese used" className={tdClasses}>
                {formatNumber(whole(wave.cheese))}
              </td>
              <td data-label="Retreated" className={tdClasses}>
                {formatNumber(whole(wave.streakRetreats + wave.commanderRetreats))}
              </td>
            </tr>
          ))}
          {plan.waveFour && (
            <tr>
              <th scope="row" className={rowHeaderClasses}>
                Wave 4
              </th>
              <td data-label="Cheese" data-wide="" className={leftTdClasses}>
                <PageLink href={itemPath(cheese['Wave 4'])}>{cheeseName(cheese['Wave 4'])}</PageLink>
              </td>
              <td data-label="Mice" className={tdClasses}>
                {formatNumber(WARDENS_TO_CATCH + 1)}
              </td>
              <td data-label="Hunts" className={tdClasses}>
                {formatNumber(whole(plan.waveFour.hunts))}
              </td>
              <td data-label="Cheese used" className={tdClasses}>
                {formatNumber(whole(plan.waveFour.cheese))}
              </td>
              <td data-label="Retreated" className={tdClasses}>
                0
              </td>
            </tr>
          )}
          <tr>
            <th scope="row" colSpan={3} className={clsx(firstTdClasses, 'text-left font-semibold')}>
              Total
            </th>
            <td data-label="Hunts" className={totalTdClasses}>
              {formatNumber(totals.hunts)}
            </td>
            <td data-label="Cheese used" className={totalTdClasses}>
              {formatNumber(totals.cheese)}
            </td>
            <td data-label="Retreated" className={totalTdClasses}>
              {formatNumber(totals.retreated)}
            </td>
          </tr>
        </tbody>
      </table>
    </TableRegion>
  );
}

function GroupTable({
  plan,
  odds,
  mouseName,
}: {
  plan: Plan;
  odds: AllOdds | undefined;
  mouseName: (type: string) => string;
}) {
  return (
    <section className="mt-8" aria-labelledby="warpath-groups">
      <h2 id="warpath-groups" className={headingClasses}>
        Each group
      </h2>
      <p className={noteClasses}>
        Groups are hunted down in this order, each with its own charm. Hunts and catch rates are for the hunts spent on
        that group; other groups’ mice caught along the way count toward their own group.
      </p>
      <TableRegion label="Each group" className="mt-3">
        <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Group
              </th>
              <th scope="col" className={leftThClasses}>
                Mouse
              </th>
              <th scope="col" className={thClasses}>
                Mice
              </th>
              <th scope="col" className={thClasses}>
                Catch rate
              </th>
              <th scope="col" className={thClasses}>
                Caught a hunt
              </th>
              <th scope="col" className={thClasses}>
                Hunts
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {plan.waves.flatMap((wave) =>
              wave.groups.map((row) => {
                const noData = odds?.waves[wave.wave].noCharmData.includes(row.group);
                return (
                  <tr key={`${wave.wave}-${row.group}`}>
                    <th scope="row" className={rowHeaderClasses}>
                      Wave {wave.wave} {GROUP_NAME[row.group].toLowerCase()}
                    </th>
                    <td data-label="Mouse" data-wide="" className={leftTdClasses}>
                      <PageLink href={mousePath(row.mouse)}>{mouseName(row.mouse)}</PageLink>
                      {noData && <span className={hintClasses}> (no data for this charm)</span>}
                    </td>
                    <td data-label="Mice" className={tdClasses}>
                      {formatNumber(WAVE_GROUPS[wave.wave][row.group]?.count ?? 0)}
                    </td>
                    <td data-label="Catch rate" className={tdClasses}>
                      {row.hunts > 0 ? percent(row.catchRate) : '–'}
                    </td>
                    <td data-label="Caught a hunt" className={tdClasses}>
                      {row.hunts > 0 ? percent(row.catchPerHunt) : '–'}
                    </td>
                    <td data-label="Hunts" className={tdClasses}>
                      {formatNumber(row.hunts)}
                    </td>
                  </tr>
                );
              }),
            )}
            {plan.waveFour && (
              <>
                <tr>
                  <th scope="row" className={rowHeaderClasses}>
                    Wave 4 wardens
                  </th>
                  <td data-label="Mouse" data-wide="" className={leftTdClasses}>
                    <PageLink href={mousePath('desert_elite_gaurd')}>{mouseName('desert_elite_gaurd')}</PageLink>
                  </td>
                  <td data-label="Mice" className={tdClasses}>
                    {WARDENS_TO_CATCH}
                  </td>
                  <td data-label="Catch rate" className={tdClasses}>
                    {percent(plan.waveFour.wardenCatchRate)}
                  </td>
                  <td data-label="Caught a hunt" className={tdClasses}>
                    {percent(WARDENS_TO_CATCH / plan.waveFour.wardenHunts)}
                  </td>
                  <td data-label="Hunts" className={tdClasses}>
                    {formatNumber(whole(plan.waveFour.wardenHunts))}
                  </td>
                </tr>
                <tr>
                  <th scope="row" className={rowHeaderClasses}>
                    Warmonger
                  </th>
                  <td data-label="Mouse" data-wide="" className={leftTdClasses}>
                    <PageLink href={mousePath('desert_boss')}>{mouseName('desert_boss')}</PageLink>
                  </td>
                  <td data-label="Mice" className={tdClasses}>
                    1
                  </td>
                  <td data-label="Catch rate" className={tdClasses}>
                    {percent(plan.waveFour.warmongerCatchRate)}
                  </td>
                  <td data-label="Caught a hunt" className={tdClasses}>
                    {percent(1 / plan.waveFour.warmongerHunts)}
                  </td>
                  <td data-label="Hunts" className={tdClasses}>
                    {formatNumber(whole(plan.waveFour.warmongerHunts))}
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}

function CharmTable({ plan, charmName }: { plan: Plan; charmName: (type: string) => string }) {
  const rows = Object.entries(plan.charms)
    .map(([type, count]) => ({ type, count: Math.ceil(count - 1e-9) }))
    .filter((row) => row.count > 0);
  return (
    <section aria-labelledby="warpath-charms">
      <h2 id="warpath-charms" className={headingClasses}>
        Charms used
      </h2>
      <p className={noteClasses}>A Warpath charm is used up when it attracts a mouse of its group.</p>
      <TableRegion label="Charms used" className="mt-3">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {rows.length === 0 && (
              <tr>
                <td className={firstTdClasses}>None</td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.type}>
                <th scope="row" className={rowHeaderClasses}>
                  <PageLink href={itemPath(row.type)}>{charmName(row.type)}</PageLink>
                </th>
                <td className={tdClasses}>{formatNumber(row.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}

function StreakTable({ plan }: { plan: Plan }) {
  // Streaks are longest against the group with the best chance a hunt.
  const best = plan.waves
    .flatMap((wave) => wave.groups.map((row) => ({ wave: wave.wave, ...row })))
    .filter((row) => row.hunts > 0)
    .sort((a, b) => b.catchPerHunt - a.catchPerHunt)[0];
  return (
    <section aria-labelledby="warpath-streaks">
      <h2 id="warpath-streaks" className={headingClasses}>
        Streak value
      </h2>
      {best && (
        <p className={noteClasses}>
          Chances are for the Wave {best.wave} {GROUP_NAME[best.group].toLowerCase()}, caught on{' '}
          {percent(best.catchPerHunt)} of hunts.
        </p>
      )}
      <TableRegion label="Streak value" className="mt-3">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Streak
              </th>
              <th scope="col" className={thClasses}>
                Mice removed
              </th>
              {best && (
                <th scope="col" className={thClasses}>
                  Chance to reach
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {[3, 6, 9].map((streak) => (
              <tr key={streak}>
                <th scope="row" className={rowHeaderClasses}>
                  {streak} in a row
                </th>
                <td className={tdClasses}>{streakRemoved(streak)}</td>
                {best && <td className={tdClasses}>{percent(best.catchPerHunt ** streak)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}

function Notes() {
  return (
    <section className="mt-8" aria-labelledby="warpath-notes">
      <h2 id="warpath-notes" className={headingClasses}>
        How the waves work
      </h2>
      <p className={noteClasses}>
        Wave 1 has {waveSize(1)} mice, Wave 2 has {waveSize(2)}, and Wave 3 has {waveSize(3)}. Catching the same mouse
        3, 6, and 9 times in a row makes 2, 4, and 6 more of it retreat. A miss, a hunt that attracts nothing, or any
        other mouse ends the streak. The <PageLink href={mousePath('desert_general')}>Crimson Commander</PageLink> makes
        as many of each group retreat as your streak was long. Missing the{' '}
        <PageLink href={mousePath('desert_supply')}>Caravan Guard</PageLink> adds 1 mouse to each group, which friends
        hunting here can sometimes stop; the estimate counts every one. Both leave once fewer than {SUPPORT_UNTIL[1]},{' '}
        {SUPPORT_UNTIL[2]}, or {SUPPORT_UNTIL[3]} mice are left in Waves 1, 2, and 3. Wave 4 takes {WARDENS_TO_CATCH}{' '}
        Theurgy Wardens before the Warmonger can be caught.
      </p>
      <p className={noteClasses}>
        The <PageLink href={mousePath('desert_beast')}>Gargantuamouse</PageLink> is counted at its average attraction
        rate, though it only shows up at a streak of 7 or more and more often the longer the streak. Mice can steal more
        than one piece of cheese on a miss, so bring a little more than the estimate. The{' '}
        <PageLink href={itemPath('super_flame_march_general_trinket')}>Super Warpath Commander’s Charm</PageLink> is
        counted only where there’s attraction data for it.
      </p>
      <p className={noteClasses}>
        Rules from <PageLink href="https://mhwiki.hitgrab.com/wiki/index.php/Fiery_Warpath">MHWiki</PageLink>.
        Attraction rates from <PageLink href="https://www.mhct.win/">MHCT</PageLink> and{' '}
        <PageLink href="https://github.com/tsitu/MH-Tools">MH-Tools</PageLink>.
      </p>
    </section>
  );
}
