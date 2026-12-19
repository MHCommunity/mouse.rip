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
import React, { useMemo } from 'react';

import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { PageLink } from '@/components/page-link';
import { CalculatorWorkspace, GearPrompt, Metrics, TableRegion } from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { buildCatalog, type Catalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { itemImageUrl } from '@/lib/image-urls';
import { useStoredState } from '@/lib/use-stored-state';
import { formatNumber } from '@/utils';

import { NumberField, Toggle, fieldClasses, labelClasses, startOverClasses } from '../catch-rate-estimator/fields';
import {
  ACOLYTE,
  BOXES,
  OBELISK_CHARGE,
  PALADIN,
  STEPS,
  boxFor,
  gearOdds,
  plan,
  withLoot,
  type ChargingLoot,
  type Plan,
  type Shortfall,
  type StepKey,
  type StepOdds,
} from './calc';
import { LOCATION, CHAMBERS, type Chamber } from './data';

interface Entries extends RegionalBonuses {
  weapon: string;
  base: string;
  chargeCharm: string;
  drainCharm: string;
  catchCharm: string;
  chamber: Chamber;
  quartz: boolean;
  obelisk: number | undefined;
  acolyteSand: number | undefined;
  sand: number | undefined;
  catches: number | undefined;
  /** Total catches wanted, or 0 for the catch at the end of this run. */
  goal: number;
}

const EMPTY: Entries = {
  weapon: '',
  base: '',
  chargeCharm: 'rift_vacuum_trinket',
  drainCharm: 'rift_vacuum_trinket',
  catchCharm: 'rift_anti_skele_trinket',
  goldenShield: true,
  bonuses: [],
  dragonsMight: false,
  riftstalker: true,
  bonusPower: 0,
  bonusLuck: 0,
  umbraFloor: 0,
  chamber: "Acolyte (Paladin's Bane)",
  quartz: true,
  obelisk: 0,
  acolyteSand: 0,
  sand: 40,
  catches: 0,
  goal: 0,
};

const GOALS = [
  { value: 0, label: 'Catch him this run' },
  ...BOXES.slice(1).map((box) => ({ value: box.from, label: `${box.name} (catch ${formatNumber(box.from)})` })),
];

const optionalNumber = (value: unknown) => value === undefined || (typeof value === 'number' && Number.isFinite(value));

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
  const entries: Entries = { ...EMPTY, ...fromSaved(saved as Saved) };
  const valid =
    validBonuses(entries) &&
    [entries.weapon, entries.base, entries.chargeCharm, entries.drainCharm, entries.catchCharm].every(
      (value) => typeof value === 'string',
    ) &&
    [entries.goldenShield, entries.riftstalker, entries.quartz].every((value) => typeof value === 'boolean') &&
    [entries.bonusPower, entries.bonusLuck, entries.obelisk, entries.acolyteSand, entries.sand, entries.catches].every(
      optionalNumber,
    ) &&
    CHAMBERS.some((chamber) => chamber.stage === entries.chamber) &&
    GOALS.some((goal) => goal.value === entries.goal);
  return valid ? toSaved(entries) : undefined;
}

const itemHref = (type: string) => `/items/${type.replaceAll('_', '-')}`;
const mouseHref = (type: string) => `/mice/${type.replaceAll('_', '-')}`;

const thClasses = 'px-3 py-3 text-right text-sm font-semibold text-zinc-950 dark:text-white';
const leftThClasses = 'px-3 py-3 text-left text-sm font-semibold text-zinc-950 dark:text-white';
const firstThClasses = 'py-3 pr-3 pl-4 text-left text-sm font-semibold text-zinc-950 sm:pl-6 dark:text-white';
const tdClasses = 'whitespace-nowrap px-3 py-3 text-right text-sm tabular-nums text-zinc-600 dark:text-zinc-400';
const firstTdClasses = 'py-3 pr-3 pl-4 text-sm text-zinc-950 sm:pl-6 dark:text-white';
/** A row's first cell, marked up as its header. */
const rowHeaderClasses = `${firstTdClasses} text-left font-normal`;
const strongClasses = 'font-semibold text-zinc-950 dark:text-white';
const mutedClasses = 'mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400';

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
/** A chance that rounds to 100.0% isn't certain, so it says so. */
const chance = (value: number) => (value > 0.999 && value < 1 ? 'over 99.9%' : percent(value));
const ordinal = (n: number) => {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
  return `${formatNumber(n)}${suffix}`;
};

const STEP_NAME: Record<StepKey, string> = {
  charge: 'Charge the Obelisk',
  drain: 'Drain the Absolute Acolyte',
  catch: 'Catch the Absolute Acolyte',
};

const CHARM_KEY: Record<StepKey, 'chargeCharm' | 'drainCharm' | 'catchCharm'> = {
  charge: 'chargeCharm',
  drain: 'drainCharm',
  catch: 'catchCharm',
};

export function SandCalculator({ data, loot }: { data: RawCatchRateData; loot: ChargingLoot }) {
  const catalog = useMemo(() => buildCatalog(data), [data]);
  const [saved, setSaved] = useStoredState('mouse.rip:bristle-woods-sand-calculator', EMPTY_SAVED, parseEntries);
  const entries = useMemo(() => fromSaved(saved), [saved]);
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setSaved((current) => toSaved({ ...fromSaved(current), [key]: value }));

  return (
    <Calculator
      catalog={catalog}
      loot={loot}
      entries={entries}
      set={set}
      loadGear={(changes) => setSaved((current) => toSaved({ ...fromSaved(current), ...changes }))}
    />
  );
}

function Calculator({
  loadGear,
  catalog,
  loot,
  entries,
  set,
}: {
  catalog: Catalog;
  loot: ChargingLoot;
  entries: Entries;
  loadGear: (changes: Partial<Entries>) => void;
  set: <K extends keyof Entries>(key: K) => (value: Entries[K]) => void;
}) {
  const options = useMemo(() => {
    const toOptions = (items: Iterable<{ type: string; name: string }>): PickerOption[] =>
      [...items].map((item) => ({ value: item.type, name: item.name, image: itemImageUrl(item.type) }));
    return {
      weapons: toOptions(catalog.weapons.values()),
      bases: toOptions(catalog.bases.values()),
      charms: toOptions(catalog.charms.values()),
    };
  }, [catalog]);

  // Nine estimates, so they only rerun when the gear changes, not the progress, the sand, or the goal.
  const {
    weapon,
    base,
    chargeCharm,
    drainCharm,
    catchCharm,
    goldenShield,
    riftstalker,
    bonuses,
    dragonsMight,
    bonusPower,
    bonusLuck,
    umbraFloor,
    chamber,
  } = entries;
  const odds = useMemo(
    () =>
      gearOdds(catalog, {
        weapon,
        base,
        charms: { charge: chargeCharm, drain: drainCharm, catch: catchCharm },
        goldenShield,
        riftstalker,
        bonuses,
        dragonsMight,
        bonusPower: bonusPower ?? 0,
        bonusLuck: bonusLuck ?? 0,
        umbraFloor: umbraFloor ?? 0,
        chamber,
      }),
    [
      catalog,
      weapon,
      base,
      chargeCharm,
      drainCharm,
      catchCharm,
      goldenShield,
      riftstalker,
      bonuses,
      dragonsMight,
      bonusPower,
      bonusLuck,
      umbraFloor,
      chamber,
    ],
  );
  const steps = useMemo(
    () => (odds ? withLoot(odds, loot, entries.quartz, chargeCharm) : undefined),
    [odds, loot, entries.quartz, chargeCharm],
  );

  const { obelisk, acolyteSand, sand, catches, goal } = entries;
  const result = useMemo(() => {
    if (!steps) return undefined;
    const caught = Math.max(0, catches ?? 0);
    return plan({
      steps,
      progress: { obelisk: obelisk ?? 0, acolyteSand: acolyteSand ?? 0 },
      sand: sand ?? 0,
      catches: caught,
      goal: goal > 0 ? goal : caught + 1,
    });
  }, [steps, obelisk, acolyteSand, sand, catches, goal]);

  const charmName = (step: StepKey) => catalog.charms.get(entries[CHARM_KEY[step]])?.name;
  const charging = (obelisk ?? 0) < OBELISK_CHARGE;

  return (
    <>
      <CalculatorWorkspace
        location="bristle-woods-rift"
        title="Your sand estimate"
        figure={result?.status === 'ok' ? formatNumber(result.totalHunts) + ' hunts' : undefined}
        longForm
        breakdown={steps ? 'Hunts by step' : undefined}
        summary={
          <>
            {result ? <Headline result={result} sand={Math.max(0, Math.floor(sand ?? 0))} /> : null}
            {!result && <GearPrompt required={{ 'a Rift weapon': entries.weapon, 'a base': entries.base }} />}
          </>
        }
      >
        <form className="space-y-5" aria-label="Sand calculator" onSubmit={(e) => e.preventDefault()}>
          <GearLoader
            entries={entries}
            onChange={loadGear}
            example={{ weapon: 'multi_crystal_laser_weapon', base: 'clockwork_base' }}
            accepts={(gear) => catalog.weapons.has(gear.weapon) && catalog.bases.has(gear.base)}
            fromSetup={(gear) => ({
              ...savedGear(gear),
              weapon: gear.weapon,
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
                <RegionalBonusFields entries={entries} location={LOCATION} powerTypes={['rift']} onChange={loadGear} />
              </fieldset>

              <fieldset className={clsx(styles.panel, 'space-y-4')}>
                <legend className={styles.legend}>Charms</legend>
                {STEPS.map((step) => (
                  <ItemPicker
                    key={step}
                    label={`Charm to ${STEP_NAME[step].charAt(0).toLowerCase()}${STEP_NAME[step].slice(1)}`}
                    options={options.charms}
                    value={entries[CHARM_KEY[step]]}
                    onChange={set(CHARM_KEY[step])}
                    placeholder="No charm"
                    clearable
                    clearLabel="No charm"
                  />
                ))}
                <Toggle checked={entries.quartz} onChange={set('quartz')}>
                  Quantum Quartz on while charging
                </Toggle>
              </fieldset>
            </div>

            <fieldset className={clsx(styles.panel, 'space-y-4 self-start')}>
              <legend className={styles.legend}>Your run</legend>
              <label className={labelClasses}>
                Acolyte Chamber
                <select
                  className={fieldClasses}
                  value={entries.chamber}
                  onChange={(event) => set('chamber')(event.target.value as Chamber)}
                >
                  {CHAMBERS.map((option) => (
                    <option key={option.stage} value={option.stage}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 items-end gap-3">
                <NumberField
                  label="Obelisk charge"
                  hint="%"
                  value={entries.obelisk}
                  min={0}
                  max={OBELISK_CHARGE}
                  onChange={set('obelisk')}
                />
                <NumberField
                  label="Absolute Acolyte's sand"
                  value={entries.acolyteSand}
                  min={0}
                  max={10_000}
                  onChange={set('acolyteSand')}
                />
                <NumberField
                  label="Your Time Sand"
                  value={entries.sand}
                  min={0}
                  max={1_000_000}
                  onChange={set('sand')}
                />
                <NumberField
                  label="Absolute Acolyte catches"
                  value={entries.catches}
                  min={0}
                  max={1_000_000}
                  onChange={set('catches')}
                />
              </div>
              <label className={labelClasses}>
                Goal
                <select
                  className={fieldClasses}
                  value={entries.goal}
                  onChange={(event) => set('goal')(Number(event.target.value))}
                >
                  {GOALS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>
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

      {result?.status === 'ok' && <RunTable result={result} charmName={charmName} />}
      {steps && <StepTable steps={steps} charging={charging} />}

      <p className="mt-6 text-sm/6 text-zinc-600 dark:text-zinc-400">
        Each hunt costs one <PageLink href={itemHref('rift_hourglass_sand_stat_item')}>Time Sand</PageLink>. A missed{' '}
        <PageLink href={mouseHref(PALADIN)}>Portal Paladin</PageLink> steals one more. The estimate excludes sand you
        find in the chamber or on your way back. It uses the same average Rift loot per catch for every mouse, from{' '}
        <PageLink href="https://www.mhct.win/">MHCT</PageLink> hunts with{' '}
        <PageLink href={itemHref('runic_string_cheese')}>Runic String Cheese</PageLink>. Once the{' '}
        <PageLink href={mouseHref(ACOLYTE)}>Absolute Acolyte</PageLink> runs out of sand, the estimate assumes a 50%
        chance to attract him with a{' '}
        <PageLink href={itemHref('rift_anti_skele_trinket')}>Rift Antiskele Charm</PageLink> and 40% without. The{' '}
        <PageLink href="/guides/bristle-woods-rift">Bristle Woods Rift guide</PageLink> explains the chamber.
      </p>
    </>
  );
}

/** What the sand does in the run it can't finish, as a clause that follows "it". */
function where(shortfall: Shortfall): React.ReactNode {
  if (shortfall.step === 'charge') return <>runs out with the Obelisk at about {shortfall.obelisk}%</>;
  if (shortfall.step === 'drain') {
    return <>runs out with about {formatNumber(shortfall.acolyteSand)} of the Absolute Acolyte's sand left</>;
  }
  if (shortfall.huntsLeft <= 0) return <>runs out just as the Absolute Acolyte's sand is gone</>;
  return (
    <>
      pays for about {formatNumber(shortfall.huntsLeft)} {shortfall.huntsLeft === 1 ? 'hunt' : 'hunts'} at the Absolute
      Acolyte. The chance to catch him with it is{' '}
      <strong className={strongClasses}>{chance(shortfall.catchChance)}</strong>
    </>
  );
}

const STALL: Record<StepKey, string> = {
  charge: 'This setup catches nothing while charging the Obelisk.',
  drain: 'This setup catches nothing while draining the Absolute Acolyte.',
  catch: "This setup can't catch the Absolute Acolyte.",
};

function Headline({ result, sand }: { result: Plan; sand: number }) {
  if (result.status === 'done') {
    return (
      <p>
        You've caught the Absolute Acolyte <strong className={strongClasses}>{formatNumber(result.catches)}</strong>{' '}
        times, enough for the {boxFor(result.goal).name}.
      </p>
    );
  }
  if (result.status === 'stalled') {
    return (
      <>
        <p>
          <strong className={strongClasses}>{STALL[result.step]}</strong>
        </p>
        <p className={mutedClasses}>Try a stronger weapon or more luck.</p>
      </>
    );
  }

  const box = boxFor(result.goal);
  const tier = result.goal >= BOXES[1].from && result.goal === box.from;
  return (
    <>
      <Metrics
        items={
          result.totalHunts === result.totalSand
            ? [['Estimated hunts and Time Sand', formatNumber(result.totalHunts)]]
            : [
                ['Estimated hunts', formatNumber(result.totalHunts)],
                ['Time Sand', formatNumber(result.totalSand)],
              ]
        }
      />
      {tier && (
        <p>
          Your {ordinal(result.goal)} catch earns the first {box.name}.
        </p>
      )}
      {result.fullRun && result.moreRuns > 0 && (
        <p>
          After this run, plan on {formatNumber(result.moreRuns)} more at about {formatNumber(result.fullRun.sand)} sand
          each.
        </p>
      )}
      <p className="mt-1">
        {result.short === 0 ? (
          <>
            Your {formatNumber(sand)} Time Sand covers the expected cost
            {sand > result.totalSand && <>, with {formatNumber(sand - result.totalSand)} left over</>}.
            {result.atCatch && (
              <>
                {' '}
                That's {formatNumber(result.atCatch.hunts)} {result.atCatch.hunts === 1 ? 'hunt' : 'hunts'} at the
                Absolute Acolyte. The chance to catch him is{' '}
                <strong className={strongClasses}>{chance(result.atCatch.catchChance)}</strong>.
              </>
            )}
          </>
        ) : sand === 0 ? (
          <>
            You need about <strong className={strongClasses}>{formatNumber(result.short)}</strong> Time Sand.
          </>
        ) : result.reached === result.catches ? (
          <>
            Your {formatNumber(sand)} Time Sand is about{' '}
            <strong className={strongClasses}>{formatNumber(result.short)}</strong> short of the expected cost.
            {result.shortfall && <> It {where(result.shortfall)}.</>}
          </>
        ) : (
          <>
            Your {formatNumber(sand)} Time Sand covers {formatNumber(result.reached - result.catches)}{' '}
            {result.catches > 0 && 'more '}
            {result.reached - result.catches === 1 ? 'catch' : 'catches'} and is about{' '}
            <strong className={strongClasses}>{formatNumber(result.short)}</strong> short of the expected cost
            {tier && <> of the {box.name}</>}.{result.shortfall && <> In the next run, it {where(result.shortfall)}.</>}
          </>
        )}
      </p>
    </>
  );
}

function RunTable({
  result,
  charmName,
}: {
  result: Extract<Plan, { status: 'ok' }>;
  charmName: (step: StepKey) => string | undefined;
}) {
  const rows = result.thisRun.rows.filter((row) => row.hunts > 0);
  const more = result.moreRuns;
  const full = result.fullRun;
  return (
    <TableRegion label="Steps" className="mt-6">
      <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
        <thead className="bg-zinc-50 dark:bg-zinc-800/50">
          <tr>
            <th scope="col" className={firstThClasses}>
              Step
            </th>
            <th scope="col" className={leftThClasses}>
              Charm
            </th>
            <th scope="col" className={thClasses}>
              Hunts
            </th>
            <th scope="col" className={thClasses}>
              Time Sand
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {rows.map((row, index) => {
            const charm = charmName(row.step);
            return (
              <tr key={row.step}>
                <th scope="row" className={rowHeaderClasses}>
                  <span className="mr-2 text-zinc-500 tabular-nums dark:text-zinc-400">{index + 1}.</span>
                  {STEP_NAME[row.step]}
                </th>
                <td data-label="Charm" data-wide="" className="px-3 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                  {charm ?? 'None'}
                </td>
                <td data-label="Hunts" className={tdClasses}>
                  {formatNumber(row.hunts)}
                </td>
                <td data-label="Time Sand" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                  {formatNumber(row.sand)}
                </td>
              </tr>
            );
          })}
          {more > 0 && full && (
            <tr>
              <th scope="row" className={rowHeaderClasses}>
                <span className="mr-2 text-zinc-500 tabular-nums dark:text-zinc-400">{rows.length + 1}.</span>
                {formatNumber(more)} more {more === 1 ? 'run' : 'runs'} from an empty Obelisk
              </th>
              <td data-label="Charm" data-wide="" className="px-3 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                As above
              </td>
              <td data-label="Hunts" className={tdClasses}>
                {formatNumber(more * full.hunts)}
              </td>
              <td data-label="Time Sand" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                {formatNumber(more * full.sand)}
              </td>
            </tr>
          )}
          <tr>
            <th scope="row" colSpan={2} className={clsx(firstTdClasses, 'text-left font-semibold')}>
              Total
            </th>
            <td data-label="Hunts" className={clsx(tdClasses, strongClasses)}>
              {formatNumber(result.totalHunts)}
            </td>
            <td data-label="Time Sand" className={clsx(tdClasses, strongClasses)}>
              {formatNumber(result.totalSand)}
            </td>
          </tr>
        </tbody>
      </table>
    </TableRegion>
  );
}

function StepTable({ steps, charging }: { steps: Record<StepKey, StepOdds>; charging: boolean }) {
  const stolen = STEPS.some((step) => steps[step].paladinMisses > 0);
  // The catching step counts the Absolute Acolyte, the only catch that moves it on.
  const acolyteChance = steps.catch.acolyteChance ?? 0;
  const gain: Record<StepKey, string> = {
    charge: `${(steps.charge.catches * (steps.charge.lootPerCatch ?? 0)).toFixed(2)}% charge`,
    drain: `${steps.drain.catches.toFixed(2)} sand`,
    catch: acolyteChance > 0 ? `1 in ${(1 / acolyteChance).toFixed(1)} hunts` : 'None',
  };
  return (
    <section className="mt-8" aria-labelledby="bwr-sand-steps">
      <h2 id="bwr-sand-steps" className="text-base font-semibold text-zinc-950 dark:text-white">
        Your trap in each step
      </h2>
      <TableRegion label="Your trap in each step" className="mt-4">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Step
              </th>
              <th scope="col" className={thClasses}>
                Catch rate
              </th>
              <th scope="col" className={thClasses}>
                Progress per hunt
              </th>
              {stolen && (
                <th scope="col" className={thClasses}>
                  Sand stolen per hunt
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {STEPS.filter((step) => step !== 'charge' || charging).map((step) => (
              <tr key={step}>
                <th scope="row" className={clsx(rowHeaderClasses, 'whitespace-nowrap')}>
                  {STEP_NAME[step]}
                </th>
                <td className={tdClasses}>{percent(step === 'catch' ? acolyteChance : steps[step].catches)}</td>
                <td className={tdClasses}>{gain[step]}</td>
                {stolen && <td className={tdClasses}>{steps[step].paladinMisses.toFixed(2)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}
