'use client';

import clsx from 'clsx';
import React, { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import {
  CalculatorWorkspace,
  Metrics,
  TableRegion,
  checkboxClasses,
  firstThClasses,
  hintClasses,
  labelClasses,
  rowHeaderClasses,
  tdClasses,
  thClasses,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { useRevealFields } from '@/components/field-guide/use-reveal-fields';
import { StartOver } from '@/components/field-guide/start-over';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { percent } from '@/lib/catch-rate/percent';
import { sameEntries } from '@/lib/saved-entries';
import { useStoredPlan } from '@/lib/use-stored-state';
import type { ValourRiftData } from '@/lib/valour-rift-mice';
import {
  BANDS,
  MAX_SIPHON,
  MAX_SPEED,
  MAX_SYNC,
  NORMAL_FLOOR_TYPES,
  floorAt,
  siphonHunts,
  syncHunts,
} from '@/lib/valour-rift-tower';
import { WHOLE_NUMBERS_ONLY, useWholeNumbers } from '@/lib/whole-number';
import { formatNumber } from '@/utils';

import { catchRates, simulate, type CacheBoosts, type RunOptions, type Summary } from './calc';
import { EMPTY, FIRE_MODES, ULTIMATE_MODES, parseEntries, runFrom, type Entries, type Problem } from './entries';
import type { Reply, Request } from './simulate.worker';

/** Enough runs that a chance moves by well under a point between seeds, and quick enough to rerun as you type. */
export const RUNS = 5000;

const levels = (max: number) => Array.from({ length: max }, (_, i) => i + 1);
const one = (value: number, digits = 1) => value.toLocaleString('en-US', { maximumFractionDigits: digits });

/** Runs the simulation in a worker so typing stays responsive, or on the page when workers aren't available. */
function useSimulation(options: RunOptions | undefined, data: ValourRiftData, boosts: CacheBoosts) {
  const worker = useRef<Worker | null>(null);
  const latest = useRef(0);
  const [result, setResult] = useState<{ key: string; summary: Summary }>();
  const key = options ? JSON.stringify([options, boosts]) : '';

  useEffect(() => {
    try {
      worker.current = new Worker(new URL('./simulate.worker.ts', import.meta.url));
    } catch {
      worker.current = null;
    }
    return () => worker.current?.terminate();
  }, []);

  useEffect(() => {
    if (!options) return;
    const id = ++latest.current;
    const local = () => setResult({ key, summary: simulate(options, data, RUNS, boosts) });
    const current = worker.current;
    if (!current) {
      const timer = setTimeout(local, 0);
      return () => clearTimeout(timer);
    }
    const onMessage = ({ data: reply }: MessageEvent<Reply>) => {
      if (reply.id === latest.current) setResult({ key, summary: reply.summary });
    };
    const onError = () => {
      worker.current = null;
      if (id === latest.current) local();
    };
    current.addEventListener('message', onMessage);
    current.addEventListener('error', onError);
    current.postMessage({ id, options, data, runs: RUNS, boosts } satisfies Request);
    return () => {
      current.removeEventListener('message', onMessage);
      current.removeEventListener('error', onError);
    };
    // The key covers options and boosts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, data]);

  return { summary: options ? result?.summary : undefined, pending: Boolean(options) && result?.key !== key };
}

function WholeField({
  label,
  hint,
  value,
  placeholder,
  invalid,
  error,
  onChange,
}: {
  label: string;
  hint?: ReactNode;
  value: string;
  placeholder?: string;
  invalid?: boolean;
  error?: string;
  onChange: (value: string) => void;
}) {
  const { refused, accept } = useWholeNumbers();
  return (
    <label className={labelClasses}>
      {label}
      <Input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(event) => accept(event.target.value, onChange)}
      />
      {hint && <span className={hintClasses}>{hint}</span>}
      {invalid && error && (
        <span role="alert" className="text-xs font-normal text-destructive">
          {error}
        </span>
      )}
      {refused && (
        <span role="alert" className="text-xs font-normal text-destructive">
          {WHOLE_NUMBERS_ONLY}
        </span>
      )}
    </label>
  );
}

function Check({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-6 items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className={checkboxClasses}
      />
      {children}
    </label>
  );
}

const MESSAGES: Record<Problem, string> = {
  stats: 'Enter your trap’s power and luck.',
  power: 'Enter a power of at most 10,000,000.',
  luck: 'Enter a luck of at most 10,000.',
  step: 'Enter a step count from the tower’s first 40 laps.',
  hunts: 'Enter at least 1 hunt left.',
  retreat: 'Enter a retreat floor of at most 320.',
  speedUps: 'List Eclipse numbers from 1 to 40, separated by commas.',
  syncUps: 'List Eclipse numbers from 1 to 40, separated by commas.',
};

export function ValourRiftSimulator({ data }: { data: ValourRiftData }) {
  const [entries, setEntries] = useStoredPlan('mouse.rip:valour-rift-simulator', EMPTY, parseEntries);
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));
  const eclipseRef = useRevealFields(Boolean(entries.eclipsePower || entries.eclipseLuck));
  const runRef = useRevealFields(
    Boolean(
      entries.step || entries.hunts || entries.retreat || entries.speedUps || entries.syncUps || entries.noSiphon,
    ),
  );
  const { options, problems } = runFrom(entries);
  const boosts = useMemo(
    () => ({ sigilHunter: entries.sigilHunter, secretResearch: entries.secretResearch }),
    [entries.sigilHunter, entries.secretResearch],
  );
  const { summary, pending } = useSimulation(options, data, boosts);
  const rates = options ? catchRates(options, data) : undefined;

  const eclipseName = entries.umbra ? 'Total Eclipse' : 'Shade of the Eclipse';
  const lootName = entries.umbra ? 'Cores of the Eclipse' : 'Fragments of the Eclipse';
  const startFloor = options ? floorAt(options.startStep) : 1;
  const likely = summary?.eclipses.reduce((best, row) => (row.exactly > best.exactly ? row : best));
  const message = problems.length > 0 ? MESSAGES[problems[0]] : 'Simulating runs…';
  const has = (problem: Problem) => problems.includes(problem);

  return (
    <>
      <CalculatorWorkspace
        title="Eclipse odds"
        location="valour-rift"
        longForm
        figure={likely ? percent(likely.exactly * 100) + ' finish with ' + likely.value + ' passed' : undefined}
        message={message}
        breakdown={summary ? 'Chance by Eclipse' : undefined}
        summary={
          summary ? (
            <div aria-busy={pending}>
              {likely && (
                <p>
                  {likely.value === 0
                    ? 'The most common finish is before the first Eclipse'
                    : `The most common finish is past Eclipse ${likely.value}, the ${eclipseName} on floor ${likely.value * 8}`}{' '}
                  ({percent(likely.exactly * 100)} of runs).
                </p>
              )}
              <Metrics
                items={[
                  ['Floor', one(summary.floor)],
                  ['Eclipses passed', one(summary.eclipse)],
                  ['Hunts', formatNumber(Math.round(summary.hunts))],
                  [entries.umbra ? 'Cores' : 'Fragments', one(summary.loot)],
                ]}
              />
              <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
                From {formatNumber(RUNS)} simulated runs starting on floor {formatNumber(startFloor)}.
                {pending && ' Updating…'}
              </p>
            </div>
          ) : (
            <p>{message}</p>
          )
        }
      >
        <form
          className={clsx(styles.panel, 'space-y-6 wrap-anywhere [&_fieldset]:min-w-0')}
          aria-label="Valour Rift run simulator"
          onSubmit={(e) => e.preventDefault()}
        >
          <fieldset className="space-y-3">
            <legend className={styles.legend}>Upgrades</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className={labelClasses}>
                Speed
                <NativeSelect value={entries.speed} onChange={(e) => set('speed')(Number(e.target.value))}>
                  {levels(MAX_SPEED).map((value) => (
                    <option key={value} value={value}>
                      Level {value} ({value} {value === 1 ? 'step' : 'steps'})
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className={labelClasses}>
                Sync
                <NativeSelect value={entries.sync} onChange={(e) => set('sync')(Number(e.target.value))}>
                  {levels(MAX_SYNC).map((value) => (
                    <option key={value} value={value}>
                      Level {value} ({syncHunts(value)} hunts)
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className={labelClasses}>
                Siphon
                <NativeSelect value={entries.siphon} onChange={(e) => set('siphon')(Number(e.target.value))}>
                  {levels(MAX_SIPHON).map((value) => (
                    <option key={value} value={value}>
                      Level {value} ({siphonHunts(value)} hunts)
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className={styles.legend}>Augmentations</legend>
            <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
              <Check checked={entries.umbra} onChange={set('umbra')}>
                Ultimate Umbra (misses push you back)
              </Check>
              <Check checked={entries.superSiphon} onChange={set('superSiphon')}>
                Super Siphon (double Siphon)
              </Check>
              <Check checked={entries.stringStepping} onChange={set('stringStepping')}>
                String Stepping (Terrified Adventurer gives 4× Speed)
              </Check>
              <Check checked={entries.sigilHunter} onChange={set('sigilHunter')}>
                Sigil Hunter (+50% cache sigils)
              </Check>
              <Check checked={entries.secretResearch} onChange={set('secretResearch')}>
                Secret Research (+50% cache secrets)
              </Check>
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className={styles.legend}>Trap</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <WholeField
                label="Power"
                placeholder="e.g. 11100"
                value={entries.power}
                invalid={has('power')}
                error={MESSAGES.power}
                onChange={set('power')}
              />
              <WholeField
                label="Luck"
                placeholder="e.g. 39"
                value={entries.luck}
                invalid={has('luck')}
                error={MESSAGES.luck}
                onChange={set('luck')}
              />
              <label className={labelClasses}>
                Champion’s Fire
                <NativeSelect value={entries.fire} onChange={(e) => set('fire')(e.target.value as Entries['fire'])}>
                  {Object.entries(FIRE_MODES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className={labelClasses}>
                Ultimate Charm
                <NativeSelect
                  value={entries.ultimate}
                  onChange={(e) => set('ultimate')(e.target.value as Entries['ultimate'])}
                >
                  {Object.entries(ULTIMATE_MODES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </div>
            <p className="text-sm text-(--muted)">
              Use the Rift power and luck the game shows in the tower. Only Rift traps catch Valour Rift mice.
            </p>
            <details ref={eclipseRef}>
              <summary className="cursor-pointer font-semibold text-(--plum)">Different setup for the Eclipse</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <WholeField
                  label="Eclipse power"
                  placeholder={entries.power || 'Same as above'}
                  value={entries.eclipsePower}
                  onChange={set('eclipsePower')}
                />
                <WholeField
                  label="Eclipse luck"
                  placeholder={entries.luck || 'Same as above'}
                  value={entries.eclipseLuck}
                  onChange={set('eclipseLuck')}
                />
              </div>
            </details>
          </fieldset>

          <details ref={runRef} className="space-y-3">
            <summary className="cursor-pointer font-semibold text-(--plum)">
              Run in progress, upgrades and retreat
            </summary>
            <div className="grid gap-4 sm:grid-cols-3">
              <WholeField
                label="Steps"
                placeholder="0"
                value={entries.step}
                hint={entries.step ? `Floor ${formatNumber(startFloor)}` : 'From the HUD'}
                invalid={has('step')}
                error={MESSAGES.step}
                onChange={set('step')}
              />
              <WholeField
                label="Hunts left"
                placeholder={String(syncHunts(entries.sync))}
                value={entries.hunts}
                invalid={has('hunts')}
                error={MESSAGES.hunts}
                onChange={set('hunts')}
              />
              <WholeField
                label="Retreat at floor"
                placeholder="None"
                value={entries.retreat}
                invalid={has('retreat')}
                error={MESSAGES.retreat}
                onChange={set('retreat')}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClasses}>
                Buy Speed after Eclipses
                <Input
                  type="text"
                  autoComplete="off"
                  placeholder="e.g. 2, 4"
                  value={entries.speedUps}
                  aria-invalid={has('speedUps') || undefined}
                  onChange={(e) => set('speedUps')(e.target.value.replace(/[^\d, ]/g, '').slice(0, 60))}
                />
                {has('speedUps') && (
                  <span role="alert" className="text-xs font-normal text-destructive">
                    {MESSAGES.speedUps}
                  </span>
                )}
              </label>
              <label className={labelClasses}>
                Buy Sync after Eclipses
                <Input
                  type="text"
                  autoComplete="off"
                  placeholder="e.g. 5"
                  value={entries.syncUps}
                  aria-invalid={has('syncUps') || undefined}
                  onChange={(e) => set('syncUps')(e.target.value.replace(/[^\d, ]/g, '').slice(0, 60))}
                />
                {has('syncUps') && (
                  <span role="alert" className="text-xs font-normal text-destructive">
                    {MESSAGES.syncUps}
                  </span>
                )}
              </label>
            </div>
            <Check checked={entries.noSiphon} onChange={set('noSiphon')}>
              Exclude Siphon hunts from Eclipses
            </Check>
            <p className="text-sm text-(--muted)">
              For a new run, leave Steps and Hunts left blank. List each Eclipse once per upgrade, up to twice.
            </p>
          </details>

          <StartOver
            value={entries}
            empty={sameEntries(entries, EMPTY)}
            onClear={() => setEntries(EMPTY)}
            onRestore={setEntries}
            plan={options ? entries : undefined}
          />
        </form>
      </CalculatorWorkspace>

      {summary && (
        <>
          <TableRegion label="Chance by Eclipse" className="mt-6">
            <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
              <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                <tr>
                  <th scope="col" className={firstThClasses}>
                    Eclipse passed
                  </th>
                  <th scope="col" className={thClasses}>
                    Floor
                  </th>
                  <th scope="col" className={thClasses}>
                    Exactly
                  </th>
                  <th scope="col" className={thClasses}>
                    At least
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {summary.eclipses.map((row) => (
                  <tr key={row.value} className={clsx(row === likely && 'bg-(--blush)')}>
                    <th scope="row" className={rowHeaderClasses}>
                      {row.value === 0 ? 'None' : `Eclipse ${row.value}`}
                    </th>
                    <td data-label="Floor" className={tdClasses}>
                      {row.value === 0 ? '1–8' : `${row.value * 8 + 1}–${row.value * 8 + 8}`}
                    </td>
                    <td data-label="Exactly" className={tdClasses}>
                      {percent(row.exactly * 100)}
                    </td>
                    <td data-label="At least" className={tdClasses}>
                      {percent(row.atLeast * 100)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>

          <h2 className={clsx(styles.subheading, 'mt-8')}>Loot and supplies per run</h2>
          <TableRegion label="Loot and supplies per run" className="mt-3">
            <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
              <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                <tr>
                  <th scope="col" className={firstThClasses}>
                    Item
                  </th>
                  <th scope="col" className={thClasses}>
                    Average
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {(
                  [
                    [lootName, summary.loot],
                    ['Tower Sigils from the floor cache', summary.sigils],
                    ['Tower Secrets from the floor cache', summary.secrets],
                    ['Gauntlet String Cheese', summary.hunts],
                    ...(entries.fire === 'off' ? [] : [['Champion’s Fire', summary.fire]]),
                    ...(entries.ultimate === 'none' ? [] : [['Ultimate Charms', summary.ultimate]]),
                    ['Terrified Adventurer catches', summary.terrified],
                    ...(entries.umbra ? [['Bulwark of Ascent misses', summary.bulwarkMisses]] : []),
                  ] as [string, number][]
                ).map(([label, value]) => (
                  <tr key={label}>
                    <th scope="row" className={rowHeaderClasses}>
                      {label}
                    </th>
                    <td data-label="Average" className={tdClasses}>
                      {one(value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>
          <p className="mt-2 text-sm text-(--muted)">
            Burn Champion’s Fire on an Eclipse for one extra {entries.umbra ? 'Core' : 'Fragment'}. Sigils and secrets
            include mouse drops and floor caches.
          </p>

          <details className="mt-8">
            <summary className="cursor-pointer font-semibold text-(--plum)">Chance by floor</summary>
            <TableRegion label="Chance by floor" className="mt-3">
              <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
                <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                  <tr>
                    <th scope="col" className={firstThClasses}>
                      Floor
                    </th>
                    <th scope="col" className={thClasses}>
                      Exactly
                    </th>
                    <th scope="col" className={thClasses}>
                      At least
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {summary.floors.map((row) => (
                    <tr key={row.value}>
                      <th scope="row" className={rowHeaderClasses}>
                        {formatNumber(row.value)}
                        {row.value % 8 === 0 && ' (Eclipse)'}
                      </th>
                      <td data-label="Exactly" className={tdClasses}>
                        {percent(row.exactly * 100)}
                      </td>
                      <td data-label="At least" className={tdClasses}>
                        {percent(row.atLeast * 100)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableRegion>
          </details>
        </>
      )}

      {rates && options?.ultimate !== 'all' && (
        <details className="mt-4">
          <summary className="cursor-pointer font-semibold text-(--plum)">Catch rates used</summary>
          <TableRegion label="Catch rates used" className="mt-3">
            <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
              <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                <tr>
                  <th scope="col" className={firstThClasses}>
                    Floor type
                  </th>
                  {BANDS.map((band) => (
                    <th key={band} scope="col" className={thClasses}>
                      {band}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {NORMAL_FLOOR_TYPES.map((name, type) => (
                  <tr key={name}>
                    <th scope="row" className={rowHeaderClasses}>
                      {name}
                    </th>
                    {BANDS.map((band, i) => (
                      <td key={band} data-label={band} className={tdClasses}>
                        {percent(rates.bands[i][type] * 100)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row" className={rowHeaderClasses}>
                    {eclipseName}
                  </th>
                  <td colSpan={BANDS.length} data-label="Every Eclipse" className={tdClasses}>
                    {percent(rates.eclipse * 100)}
                  </td>
                </tr>
              </tbody>
            </table>
          </TableRegion>
          <p className="mt-2 text-sm text-(--muted)">
            Rates are weighted by each mouse’s attraction on that floor (MH-Tools).
          </p>
        </details>
      )}
    </>
  );
}
