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
import { checkboxClasses } from '@/components/ui/checkbox-classes';
import styles from '@/components/field-guide/calculator.module.css';
import { buildCatalog, type Catalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate, type Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP, cheesesFor } from '@/lib/catch-rate/options';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import { optionalNumber, restoreFields, sameEntries, savedEntries, type SavedEntries } from '@/lib/saved-entries';
import { useStoredPlan } from '@/lib/use-stored-state';
import { formatCount, formatNumber } from '@/utils';

import { NumberField } from '../catch-rate-estimator/fields';
import {
  BANDS,
  BRILLIANT_WATER_JET,
  DIVE_COST,
  JET_METRES,
  ULTIMATE_ANCHOR,
  ZONES,
  ZONE_STEP,
  ZONE_TYPES,
  ZONE_TYPE_NAME,
  bandRates,
  dive,
  huntsPerStep,
  zoneHunt,
  zonesIn,
  type BandRates,
  type Dive,
  type Zone,
  type ZoneHunt,
  type ZoneLoot,
  type ZoneType,
  TREASURE,
} from './calc';
import { LOCATION } from './data';

export const MAX_CANISTERS = 100_000;

interface Entries extends RegionalBonuses {
  weapon: string;
  base: string;
  cheese: string;
  canisters: number | undefined;
  /** The charm while travelling through zones you don't stop in. */
  travelCharm: string;
  /** The charm in the zones you stop in. */
  stopCharm: string;
  stopIn: ZoneType[];
}

const EMPTY: Entries = {
  weapon: '',
  base: '',
  goldenShield: true,
  bonuses: [],
  dragonsMight: false,
  riftstalker: false,
  bonusPower: 0,
  bonusLuck: 0,
  umbraFloor: 0,
  cheese: 'gouda_cheese',
  canisters: 200,
  travelCharm: 'water_jet_trinket',
  stopCharm: 'anchor_trinket',
  stopIn: ['treasure'],
};

type Saved = SavedEntries<Entries>;
const { toSaved, fromSaved } = savedEntries<Entries>();

export const EMPTY_SAVED = toSaved(EMPTY);

/** Entries saved on an earlier visit or carried by a link, if they still make sense. */
export function parseEntries(saved: unknown): Saved | undefined {
  const fields = restoreFields(saved, EMPTY_SAVED);
  if (!fields) return undefined;
  const entries = fromSaved(fields);
  const valid =
    validBonuses(entries) &&
    [entries.weapon, entries.base, entries.cheese, entries.travelCharm, entries.stopCharm].every(
      (value) => typeof value === 'string',
    ) &&
    [entries.goldenShield, entries.riftstalker].every((value) => typeof value === 'boolean') &&
    [entries.bonusPower, entries.bonusLuck, entries.canisters].every(optionalNumber) &&
    Array.isArray(entries.stopIn) &&
    entries.stopIn.every((type) => (ZONE_TYPES as readonly string[]).includes(type));
  if (!valid) return undefined;
  return toSaved(
    bonusesWithinRange({
      ...entries,
      stopIn: ZONE_TYPES.filter((type) => entries.stopIn.includes(type)),
      canisters: countWithinRange(entries.canisters, MAX_CANISTERS),
    }),
  );
}

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const metres = (value: number) => `${formatNumber(Math.round(value))} m`;
const headingClasses = 'text-base font-semibold text-zinc-950 dark:text-white';
const noteClasses = 'mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400';
const leftTdClasses = 'px-3 py-3 text-left text-sm text-zinc-600 dark:text-zinc-400';
const totalTdClasses =
  'whitespace-nowrap px-3 py-3 text-right text-sm font-semibold tabular-nums text-zinc-950 dark:text-white';

const depthRange = (zone: Pick<Zone, 'from' | 'to'>) =>
  Number.isFinite(zone.to)
    ? `${formatNumber(zone.from)}–${formatNumber(zone.to)} m`
    : `${formatNumber(zone.from)} m and deeper`;

/** The entries that change catch rates. */
type Gear = Pick<
  Entries,
  'weapon' | 'base' | 'cheese' | 'travelCharm' | 'stopCharm' | 'stopIn' | keyof RegionalBonuses
>;

const charmIn = (gear: Pick<Gear, 'travelCharm' | 'stopCharm' | 'stopIn'>, zone: Zone) =>
  gear.stopIn.includes(zone.type) ? gear.stopCharm : gear.travelCharm;

function setupFor(gear: Gear, zone: Zone): Setup {
  return {
    ...EMPTY_SETUP,
    location: LOCATION,
    stage: zone.stage,
    cheese: gear.cheese,
    weapon: gear.weapon,
    base: gear.base,
    charm: charmIn(gear, zone),
    goldenShield: gear.goldenShield,
    riftstalker: gear.riftstalker,
    bonuses: gear.bonuses,
    bonusPower: gear.bonusPower ?? 0,
    bonusLuck: gear.bonusLuck ?? 0,
    extras: { dragonsMight: gear.dragonsMight, umbraFloor: gear.umbraFloor },
  };
}

interface Plan {
  /** Each zone's hunt with its charm, using its loot over every band, for the zones table. */
  zones: (ZoneHunt & { mice: string[] })[];
  /** Zones with no attraction data for the cheese. */
  missing: string[];
  rates: BandRates[] | undefined;
}

function planFor(catalog: Catalog, gear: Gear, loot: ZoneLoot): Plan | undefined {
  if (!gear.weapon || !gear.base) return undefined;
  const odds = new Map<string, { attraction: number; catches: number; mice: string[] }>();
  const missing: string[] = [];
  for (const zone of ZONES) {
    const result = estimate(setupFor(gear, zone), catalog);
    if (!result) {
      missing.push(zone.stage);
      continue;
    }
    odds.set(zone.stage, {
      attraction: result.overall.attraction / 100,
      catches: result.overall.catches / 100,
      mice: result.mice.map((mouse) => mouse.type),
    });
  }
  const huntIn = (zone: Zone, band?: string) => {
    const zoneOdds = odds.get(zone.stage);
    if (!zoneOdds) return undefined;
    const drops = (band && loot[zone.stage]?.[band]) || loot[zone.stage]?.all || {};
    return zoneHunt(zone, charmIn(gear, zone), zoneOdds, drops);
  };
  const zones = ZONES.flatMap((zone) => {
    const hunt = huntIn(zone);
    return hunt ? [{ ...hunt, mice: odds.get(zone.stage)!.mice }] : [];
  });
  let rates: BandRates[] | undefined = [];
  for (const band of BANDS) {
    const hunts = zonesIn(band).map((zone) => huntIn(zone, band.key));
    const rate = hunts.every(Boolean) ? bandRates(band, hunts as ZoneHunt[]) : undefined;
    if (!rate) {
      rates = undefined;
      break;
    }
    rates.push(rate);
  }
  return { zones, missing, rates };
}

export function SunkenCityCalculator({ data, loot }: { data: RawCatchRateData; loot: ZoneLoot }) {
  const catalog = useMemo(() => buildCatalog(data), [data]);
  const [saved, setSaved] = useStoredPlan('mouse.rip:sunken-city-calculator', EMPTY_SAVED, parseEntries);
  const entries = useMemo(() => fromSaved(saved), [saved]);
  const setEntries = (update: (current: Entries) => Entries) =>
    setSaved((current) => toSaved(update(fromSaved(current))));
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));
  const toggleStop = (type: ZoneType) => (on: boolean) =>
    setEntries((current) => ({
      ...current,
      stopIn: ZONE_TYPES.filter((t) => (t === type ? on : current.stopIn.includes(t))),
    }));

  return (
    <Calculator
      catalog={catalog}
      loot={loot}
      entries={entries}
      set={set}
      toggleStop={toggleStop}
      loadGear={(changes) => setSaved((current) => toSaved({ ...fromSaved(current), ...changes }))}
    />
  );
}

function Calculator({
  catalog,
  loot,
  entries,
  set,
  toggleStop,
  loadGear,
}: {
  catalog: Catalog;
  loot: ZoneLoot;
  entries: Entries;
  set: <K extends keyof Entries>(key: K) => (value: Entries[K]) => void;
  toggleStop: (type: ZoneType) => (on: boolean) => void;
  loadGear: (changes: Partial<Entries>) => void;
}) {
  const options = useMemo(() => {
    const picker = (items: Iterable<{ type: string; name: string }>): PickerOption[] =>
      [...items].map((item) => ({ value: item.type, name: item.name, image: itemImageUrl(item.type) }));
    return {
      weapons: picker(catalog.weapons.values()),
      bases: picker(catalog.bases.values()),
      charms: picker(catalog.charms.values()),
      cheese: cheesesFor(catalog, LOCATION, 'Murky Depths'),
    };
  }, [catalog]);

  const {
    weapon,
    base,
    cheese,
    travelCharm,
    stopCharm,
    stopIn,
    goldenShield,
    riftstalker,
    bonuses,
    dragonsMight,
    bonusPower,
    umbraFloor,
    bonusLuck,
    canisters,
  } = entries;
  // 22 estimates, so they only rerun when the gear or charms change, not the canisters.
  const plan = useMemo(
    () =>
      planFor(
        catalog,
        {
          weapon,
          base,
          cheese,
          travelCharm,
          stopCharm,
          stopIn,
          goldenShield,
          riftstalker,
          bonuses,
          dragonsMight,
          bonusPower,
          umbraFloor,
          bonusLuck,
        },
        loot,
      ),
    [
      catalog,
      loot,
      weapon,
      base,
      cheese,
      travelCharm,
      stopCharm,
      stopIn,
      goldenShield,
      riftstalker,
      bonuses,
      dragonsMight,
      bonusPower,
      umbraFloor,
      bonusLuck,
    ],
  );
  const result = useMemo(
    () => (plan?.rates ? dive(Math.max(0, canisters ?? 0), plan.rates) : undefined),
    [plan, canisters],
  );

  const cheeseName = (type: string) => catalog.cheeseName.get(type) ?? type;
  const charmName = (type: string) => (type ? (catalog.charms.get(type)?.name ?? type) : 'No charm');
  const mouseName = (type: string) => catalog.mice.get(type)?.name ?? type;
  const gear = { 'a Hydro weapon': weapon, 'a base': base };
  const brilliant = travelCharm === BRILLIANT_WATER_JET || stopCharm === BRILLIANT_WATER_JET;
  const problem = !plan
    ? gearPrompt(gear)
    : brilliant
      ? 'The Brilliant Water Jet Charm moves you to the end of the zone, and zone lengths vary, so a dive with it can’t be estimated.'
      : plan.missing.length > 0
        ? `No attraction data for ${cheeseName(cheese)} in ${new Intl.ListFormat('en').format(plan.missing)}.`
        : result?.tooFew
          ? `A dive takes at least ${DIVE_COST} Oxygen Canisters.`
          : !result
            ? 'This trap can’t move through every zone.'
            : undefined;
  const figure = result && !problem ? (result.endless ? 'no limit' : metres(result.depth)) : undefined;

  return (
    <>
      <CalculatorWorkspace
        location="sunken-city"
        title="Your dive"
        figure={figure}
        message={problem}
        longForm
        breakdown={plan ? 'Treasure and zones' : undefined}
        summary={
          <>
            {plan && <Headline result={problem ? undefined : result} problem={problem} />}
            {!plan && <GearPrompt required={gear} />}
          </>
        }
      >
        <form className="space-y-5" aria-label="Sunken City calculator" onSubmit={(e) => e.preventDefault()}>
          <GearLoader
            entries={entries}
            onChange={loadGear}
            example={{ weapon: 'oasis_water_node_weapon', base: 'clockwork_base' }}
            accepts={(gear) => catalog.weapons.has(gear.weapon) && catalog.bases.has(gear.base)}
            fromSetup={(gear) => ({ ...savedGear(gear), weapon: gear.weapon })}
          />
          <div className="grid items-start gap-5 md:grid-cols-2">
            <fieldset className={clsx(styles.panel, 'space-y-4')}>
              <legend className={styles.legend}>Your trap</legend>
              <ItemPicker
                powerType="hydro"
                label="Hydro weapon"
                options={options.weapons}
                value={entries.weapon}
                onChange={set('weapon')}
              />
              <ItemPicker label="Base" options={options.bases} value={entries.base} onChange={set('base')} />
              <label className={labelClasses}>
                Cheese
                <NativeSelect value={entries.cheese} onChange={(e) => set('cheese')(e.target.value)}>
                  {options.cheese.map(({ type, name }) => (
                    <option key={type} value={type}>
                      {name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <RegionalBonusFields entries={entries} location={LOCATION} powerTypes={['hydro']} onChange={loadGear} />
              {entries.base && entries.base !== 'depth_charge_base' && (
                <p className={hintClasses}>
                  The <PageLink href={itemPath('depth_charge_base')}>Depth Charge Base</PageLink> adds 1,000 power on a
                  dive.
                </p>
              )}
            </fieldset>

            <div className="space-y-5">
              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Dive</legend>
                <NumberField
                  label="Oxygen Canisters"
                  value={entries.canisters}
                  min={0}
                  max={MAX_CANISTERS}
                  onChange={set('canisters')}
                />
                <ItemPicker
                  label="Charm while travelling"
                  options={options.charms}
                  value={entries.travelCharm}
                  onChange={set('travelCharm')}
                  placeholder="No charm"
                  clearable
                  clearLabel="No charm"
                />
                <ItemPicker
                  label="Charm in the zones you stop in"
                  options={options.charms}
                  value={entries.stopCharm}
                  onChange={set('stopCharm')}
                  placeholder="No charm"
                  clearable
                  clearLabel="No charm"
                />
              </fieldset>
              <fieldset className={clsx(styles.panel, 'space-y-2')}>
                <legend className={styles.legend}>Zones you stop in</legend>
                {ZONE_TYPES.map((type) => (
                  <label
                    key={type}
                    className="flex min-h-6 cursor-pointer items-start gap-2 text-sm text-zinc-800 dark:text-zinc-200"
                  >
                    <input
                      type="checkbox"
                      checked={entries.stopIn.includes(type)}
                      onChange={(event) => toggleStop(type)(event.target.checked)}
                      className={clsx(checkboxClasses, 'mt-0.5')}
                    />
                    <span>
                      {ZONE_TYPE_NAME[type]}{' '}
                      <span className={hintClasses}>
                        (
                        {new Intl.ListFormat('en').format(
                          ZONES.filter((zone) => zone.type === type).map((zone) => zone.stage),
                        )}
                        )
                      </span>
                    </span>
                  </label>
                ))}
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

      {plan && result && !problem && (
        <>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <TreasureTable result={result} />
            <DepthTable result={result} charmName={charmName} />
          </div>
        </>
      )}
      {plan && plan.zones.length > 0 && <ZoneTable plan={plan} charmName={charmName} mouseName={mouseName} />}

      <Notes />
    </>
  );
}

function Headline({ result, problem }: { result: Dive | undefined; problem: string | undefined }) {
  if (problem || !result) return <p>{problem}</p>;
  if (result.endless) {
    return (
      <p>
        More Oxygen Canisters come in than the dive uses, so it doesn’t run out. Use the Return button when you want to
        stop.
      </p>
    );
  }
  return (
    <>
      <Metrics
        items={[
          ['Depth reached', metres(result.depth)],
          ['Hunts', formatNumber(Math.round(result.hunts))],
        ]}
      />
      {result.oxygenFound >= 1 && (
        <p className={noteClasses}>
          Includes about {formatCount(Math.round(result.oxygenFound), 'Oxygen Canister')} found on the way.
        </p>
      )}
    </>
  );
}

function TreasureTable({ result }: { result: Dive }) {
  const rows = TREASURE.map((item) => ({ ...item, amount: result.loot[item.type] ?? 0 })).filter(
    (row) => row.amount >= 0.05,
  );
  return (
    <section aria-labelledby="sunken-treasure">
      <h2 id="sunken-treasure" className={headingClasses}>
        Treasure for one dive
      </h2>
      <TableRegion label="Treasure for one dive" className="mt-3">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {rows.map((row) => (
              <tr key={row.type}>
                <th scope="row" className={rowHeaderClasses}>
                  <PageLink href={itemPath(row.type)}>{row.name}</PageLink>
                </th>
                <td className={tdClasses}>
                  {row.amount < 1 ? row.amount.toFixed(1) : formatNumber(Math.floor(row.amount))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}

function DepthTable({ result, charmName }: { result: Dive; charmName: (type: string) => string }) {
  const charms = Object.entries(result.charms)
    .map(([type, count]) => ({ type, count: Math.ceil(count - 1e-9) }))
    .filter((row) => row.count > 0);
  return (
    <section aria-labelledby="sunken-depth">
      <h2 id="sunken-depth" className={headingClasses}>
        Hunts by depth
      </h2>
      <TableRegion label="Hunts by depth" className="mt-3">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Depth
              </th>
              <th scope="col" className={thClasses}>
                Metres
              </th>
              <th scope="col" className={thClasses}>
                Hunts
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {result.bands.map((row) => (
              <tr key={row.band.key}>
                <th scope="row" className={rowHeaderClasses}>
                  {depthRange(row.band)}
                </th>
                <td className={tdClasses}>{formatNumber(Math.round(row.metres))}</td>
                <td className={tdClasses}>{formatNumber(Math.round(row.hunts))}</td>
              </tr>
            ))}
            {charms.map((row) => (
              <tr key={row.type}>
                <th scope="row" colSpan={2} className={clsx(firstTdClasses, 'text-left font-normal')}>
                  <PageLink href={itemPath(row.type)}>{charmName(row.type)}</PageLink>
                  {row.type === ULTIMATE_ANCHOR ? ' used, at most' : ' used'}
                </th>
                <td className={totalTdClasses}>{formatNumber(row.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}

function ZoneTable({
  plan,
  charmName,
  mouseName,
}: {
  plan: Plan;
  charmName: (type: string) => string;
  mouseName: (type: string) => string;
}) {
  return (
    <section className="mt-8" aria-labelledby="sunken-zones">
      <h2 id="sunken-zones" className={headingClasses}>
        Zones
      </h2>
      <TableRegion label="Zones" className="mt-3">
        <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Zone
              </th>
              <th scope="col" className={leftThClasses}>
                Depth
              </th>
              <th scope="col" className={leftThClasses}>
                Mice
              </th>
              <th scope="col" className={leftThClasses}>
                Charm
              </th>
              <th scope="col" className={thClasses}>
                Catch rate
              </th>
              <th scope="col" className={thClasses}>
                Metres a hunt
              </th>
              <th scope="col" className={thClasses}>
                Hunts per {ZONE_STEP} m
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {plan.zones.map((row) => {
              const step = huntsPerStep(row);
              return (
                <tr key={row.zone.stage}>
                  <th scope="row" className={rowHeaderClasses}>
                    {row.zone.stage}
                  </th>
                  <td data-label="Depth" className={clsx(leftTdClasses, 'whitespace-nowrap')}>
                    {depthRange(row.zone)}
                  </td>
                  <td data-label="Mice" data-wide="" className={leftTdClasses}>
                    {row.mice.map((type, i) => (
                      <React.Fragment key={type}>
                        {i > 0 && ', '}
                        <PageLink href={mousePath(type)}>{mouseName(type).replace(/ Mouse$/, '')}</PageLink>
                      </React.Fragment>
                    ))}
                  </td>
                  <td data-label="Charm" className={clsx(leftTdClasses, 'whitespace-nowrap')}>
                    {row.charm ? <PageLink href={itemPath(row.charm)}>{charmName(row.charm)}</PageLink> : 'No charm'}
                  </td>
                  <td data-label="Catch rate" className={tdClasses}>
                    {percent(row.attraction > 0 ? row.catches / row.attraction : 0)}
                  </td>
                  <td data-label="Metres a hunt" className={tdClasses}>
                    {row.metresPerHunt === undefined ? '–' : row.metresPerHunt.toFixed(1)}
                  </td>
                  <td data-label={`Hunts per ${ZONE_STEP} m`} className={tdClasses}>
                    {step === undefined ? '–' : step.toFixed(1)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}

function Notes() {
  return (
    <section className="mt-8" aria-labelledby="sunken-notes">
      <h2 id="sunken-notes" className={headingClasses}>
        How a dive works
      </h2>
      <p className={noteClasses}>
        A dive costs {DIVE_COST} Oxygen Canisters to start and 1 each hunt. A catch moves you 30 m, 10 m with an anchor
        charm, and {JET_METRES} m with a <PageLink href={itemPath('water_jet_trinket')}>Water Jet Charm</PageLink> or{' '}
        <PageLink href={itemPath('smart_water_jet_trinket')}>Smart Water Jet Charm</PageLink>. A missed catch moves you
        10 m, and a hunt that attracts nothing doesn’t move you. A Water Jet is used up only on a catch; the Smart Water
        Jet then disarms, and the estimate assumes you arm another. Anchor charms (Empowered, Festive, Golden, Spiked,
        and Ultimate) are used up on each mouse they attract, though the{' '}
        <PageLink href={itemPath(ULTIMATE_ANCHOR)}>Ultimate Anchor Charm</PageLink> is sometimes kept. The{' '}
        <PageLink href={itemPath('oxygen_burst_trinket')}>Oxygen Burst Charm</PageLink> adds a canister when a mouse
        drops some, and the <PageLink href={itemPath('golden_anchor_trinket')}>Golden Anchor Charm</PageLink> adds a
        Sand Dollar when a mouse drops some.
      </p>
      <p className={noteClasses}>
        Zones are drawn at random, each a multiple of {ZONE_STEP} m long. The game doesn’t say how often each zone comes
        up, so the estimate counts every zone open at a depth as equally common. Each hunt that attracts a mouse uses a
        piece of cheese, and mice can steal more on a miss.
      </p>
      <p className={noteClasses}>
        Rules from <PageLink href="https://mhwiki.hitgrab.com/wiki/index.php/Sunken_City">MHWiki</PageLink>. Attraction
        rates and loot from <PageLink href="https://www.mhct.win/">MHCT</PageLink> and{' '}
        <PageLink href="https://github.com/tsitu/MH-Tools">MH-Tools</PageLink>.
      </p>
    </section>
  );
}
