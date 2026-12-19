'use client';

import { CopyPlanLink } from '@/components/field-guide/copy-plan-link';
import clsx from 'clsx';
import React, { type ChangeEvent } from 'react';

import { useStoredState } from '@/lib/use-stored-state';

import { Input } from '@/components/input';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { pumpIcon } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { formatNumber } from '@/utils';

import {
  labelClasses,
  selectClasses,
  checkboxClasses,
  CalculatorWorkspace,
  Metrics,
  TableRegion,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { startOverClasses } from '../catch-rate-estimator/fields';
import {
  CHEESE_NAMES,
  bestStrategy,
  calculateStrategies,
  effectivePumpRate,
  NEXT_PUMP_NACHORE,
  PUMP_CHARMS,
  PUMP_LEVELS,
  type PumpCharm,
  type PumpOptions,
} from './calc';

const thClasses = 'px-3 py-3 text-right text-sm font-semibold text-zinc-950 dark:text-white';
const tdClasses = 'whitespace-nowrap px-3 py-3 text-right text-sm tabular-nums text-zinc-600 dark:text-zinc-400';

interface Entries {
  river: string;
  plains: string;
  quarry: string;
  overrides: string[];
  nachore: string;
  pumpLevel: number;
  useMagicEssence: boolean;
  useOesb: boolean;
  useQpc: boolean;
  pumpCharm: PumpCharm;
}

const DEFAULT_RATES = { river: '', plains: '', quarry: '', overrides: Array<string>(9).fill('') };
const EMPTY: Entries = {
  ...DEFAULT_RATES,
  nachore: '',
  pumpLevel: 1,
  useMagicEssence: false,
  useOesb: false,
  useQpc: false,
  pumpCharm: 'pump',
};

/** Entries saved on an earlier visit, if they still make sense. */
function parseEntries(saved: unknown): Entries | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const entries = { ...EMPTY, ...saved } as Entries;
  const valid =
    typeof entries.nachore === 'string' &&
    /^\d*$/.test(entries.nachore) &&
    Array.isArray(entries.overrides) &&
    entries.overrides.length === 9 &&
    [entries.river, entries.plains, entries.quarry, ...entries.overrides].every(validRate) &&
    Number.isInteger(entries.pumpLevel) &&
    entries.pumpLevel >= 1 &&
    entries.pumpLevel <= PUMP_LEVELS.length &&
    [entries.useMagicEssence, entries.useOesb, entries.useQpc].every((value) => typeof value === 'boolean') &&
    entries.pumpCharm in PUMP_CHARMS;
  return valid ? entries : undefined;
}

function validRate(value: unknown) {
  return typeof value === 'string' && (value === '' || (/^(?:\d+\.?\d*|\.\d+)$/.test(value) && Number(value) <= 100));
}
function Rate({
  label,
  value,
  change,
  placeholder = '100',
}: {
  label: string;
  value: string;
  change: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className={labelClasses}>
      {label}
      <Input
        type="text"
        inputMode="decimal"
        invalid={!validRate(value)}
        placeholder={placeholder}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}

export default function QuesoPumpCalculator() {
  const [entries, setEntries] = useStoredState('mouse.rip:queso-pump-calculator', EMPTY, parseEntries);
  const { nachore, pumpLevel, useMagicEssence, useOesb, useQpc, pumpCharm } = entries;
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));
  const setNachore = set('nachore');
  const setPumpLevel = set('pumpLevel');
  const setUseMagicEssence = set('useMagicEssence');
  const setUseOesb = set('useOesb');

  const { river, plains, quarry, overrides } = entries;
  const valid = [river, plains, quarry, ...overrides].every(validRate);
  const custom = [river, plains, quarry, ...overrides].some((v) => v !== '');
  const override = (index: number) => (value: string) =>
    setEntries((current) => ({ ...current, overrides: current.overrides.map((v, i) => (i === index ? value : v)) }));
  const options: PumpOptions = {
    rates: {
      river: Number(river || 100),
      plains: overrides.slice(0, 4).map((v) => Number(v || plains || 100)),
      quarry: overrides.slice(4).map((v) => Number(v || quarry || 100)),
    },
    nachore: /^\d+$/.test(nachore) ? parseInt(nachore, 10) : 0,
    pumpLevel,
    useMagicEssence,
    useOesb,
    useQpc,
    pumpCharm,
  };

  const strategies = valid && Number.isSafeInteger(options.nachore) ? calculateStrategies(options) : [];
  const best = bestStrategy(strategies);

  const perfect = best && custom ? calculateStrategies({ ...options, rates: undefined })[best.tier] : undefined;
  const basePump = PUMP_LEVELS[pumpLevel - 1];
  const boostedPump = effectivePumpRate(options);
  const nextNachore = NEXT_PUMP_NACHORE[pumpLevel - 1];

  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Queso pump calculator' }]}
      />
      <PageHeader
        {...pumpIcon}
        title="Queso pump calculator"
        description={
          <>
            Compare cheeses for mining Nachore in <PageLink href="/locations/cantera-quarry">Cantera Quarry</PageLink>{' '}
            for your next <PageLink href="/locations/queso-river">Queso River</PageLink> pump upgrade.
          </>
        }
      />

      <CalculatorWorkspace
        title={best ? `Use ${best.name}` : 'Fastest cheese'}
        location="queso-river"
        figure={best ? formatNumber(best.hunts) + ' hunts' : undefined}
        breakdown={best ? 'Compare cheeses' : undefined}
        summary={
          best ? (
            <>
              <Metrics
                items={[
                  ['Estimated hunts', formatNumber(best.hunts)],
                  ['Bland Queso', formatNumber(best.blandQueso)],
                ]}
              />
              <p>
                {formatNumber(best.pumping)} hunts pumping
                {best.farming > 0 && <>, {formatNumber(best.farming)} hunts farming leaves</>} and{' '}
                {formatNumber(best.mining)} hunts mining for {formatNumber(options.nachore)} Nachore.
              </p>
              {!custom && (
                <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
                  Assumes you catch every mouse. Enter your catch rates for a closer estimate.
                </p>
              )}
              {perfect && (
                <p>
                  At 100% catch rates, {best.name} takes {formatNumber(perfect.hunts)} hunts.
                </p>
              )}
              {strategies.length < CHEESE_NAMES.length && (
                <p>Only cheeses you can farm and mine with these rates are shown.</p>
              )}
              {useMagicEssence && best.magicEssence > 0 && (
                <p>You’ll need {formatNumber(best.magicEssence)} Magic Essence.</p>
              )}
              {useQpc && (
                <p>
                  Bring {formatNumber(best.pumpCharms)} {PUMP_CHARMS[pumpCharm].name}
                  {best.pumpCharms === 1 ? '' : 's'}.
                </p>
              )}
              {best.essenceSavedHunts > 0 && (
                <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
                  Magic Essence {useMagicEssence ? 'saves' : 'would save'} {formatNumber(best.essenceSavedHunts)}{' '}
                  {best.essenceSavedHunts === 1 ? 'hunt' : 'hunts'} ({best.essenceSavedPercent.toFixed(2)}%).
                </p>
              )}
            </>
          ) : !/^\d*$/.test(nachore) ? (
            <p role="alert">Enter a whole number of Nachore, such as 1000.</p>
          ) : !valid ? (
            <p role="alert">Enter catch rates from 0 to 100%.</p>
          ) : options.nachore > 0 ? (
            <p role="alert">No cheese can reach this goal. Check your catch rates and Nachore target.</p>
          ) : (
            <p>Enter a Nachore goal{nextNachore !== null && <> or use the cost of your next pump upgrade</>}.</p>
          )
        }
      >
        <form
          className={clsx(styles.panel, 'space-y-5')}
          aria-label="Queso pump calculator"
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <label className={labelClasses}>
              Pump level
              <select
                className={selectClasses}
                value={pumpLevel}
                onChange={(e) => setPumpLevel(Number(e.target.value))}
              >
                {PUMP_LEVELS.map((amount, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    Level {idx + 1} ({amount} per catch)
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClasses}>
              Nachore wanted
              <Input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                placeholder="e.g. 1000"
                value={nachore}
                invalid={!/^\d*$/.test(nachore)}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setNachore(e.target.value.trim())}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-(--muted)">
            <span>
              {boostedPump} Bland Queso per catch{boostedPump !== basePump && <> (up from {basePump})</>}.
            </span>
            {nextNachore === null ? (
              <span>Your pump is at its maximum level.</span>
            ) : (
              <button type="button" className={styles.inlineAction} onClick={() => setNachore(String(nextNachore))}>
                Use level {pumpLevel + 1} cost ({formatNumber(nextNachore)} Nachore)
              </button>
            )}
          </div>
          <fieldset className="space-y-3">
            <legend className={styles.legend}>Catch rates (%)</legend>
            <div className="grid grid-cols-3 gap-3">
              <Rate label="River" value={river} change={set('river')} />
              <Rate label="Plains" value={plains} change={set('plains')} />
              <Rate label="Quarry" value={quarry} change={set('quarry')} />
            </div>
            <p className="text-sm text-(--muted)">
              Use catches per 100 hunts. Allow one piece of cheese per hunt, including misses.
            </p>
            <details open={overrides.some((v) => v !== '') || undefined}>
              <summary className="cursor-pointer font-semibold text-(--plum)">Rates by cheese</summary>
              <p className="mt-2 text-sm text-(--muted)">Leave a rate blank to use the location rate.</p>
              <div className="mt-3 grid grid-cols-2 gap-x-4">
                {(['plains', 'quarry'] as const).map((area) => (
                  <fieldset key={area} className="min-w-0 space-y-2">
                    <legend className="font-semibold">{area === 'plains' ? 'Prickly Plains' : 'Cantera Quarry'}</legend>
                    {CHEESE_NAMES.slice(0, area === 'plains' ? 4 : 5).map((label, i) => {
                      const index = i + (area === 'plains' ? 0 : 4);
                      return (
                        <Rate
                          key={label}
                          label={label}
                          placeholder={entries[area] || '100'}
                          value={overrides[index]}
                          change={override(index)}
                        />
                      );
                    })}
                  </fieldset>
                ))}
              </div>
            </details>
            {custom && (
              <button
                type="button"
                className={styles.inlineAction}
                onClick={() => setEntries((current) => ({ ...current, ...DEFAULT_RATES }))}
              >
                Reset catch rates
              </button>
            )}
          </fieldset>
          <fieldset className="flex flex-col gap-y-3">
            <legend className={styles.legend}>Boosts</legend>
            <label className="flex min-h-6 items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={useMagicEssence}
                onChange={(e) => setUseMagicEssence(e.target.checked)}
                className={checkboxClasses}
              />
              Magic Essence (doubles cheese per craft)
            </label>
            <label className="flex min-h-6 items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={useOesb}
                onChange={(e) => setUseOesb(e.target.checked)}
                className={checkboxClasses}
              />
              Overgrown Ember Stone Base (+50% pump)
            </label>
            <label className={labelClasses}>
              Pump charm
              <select
                className={selectClasses}
                value={useQpc ? pumpCharm : ''}
                onChange={(e) => {
                  const charm = e.target.value;
                  setEntries((current) => ({
                    ...current,
                    useQpc: charm !== '',
                    pumpCharm: charm in PUMP_CHARMS ? (charm as PumpCharm) : current.pumpCharm,
                  }));
                }}
              >
                <option value="">None</option>
                {Object.entries(PUMP_CHARMS).map(([id, charm]) => (
                  <option key={id} value={id}>
                    {charm.name} (+{charm.extra} {charm.extra === 1 ? 'pump' : 'pumps'} per catch)
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
          {JSON.stringify(entries) !== JSON.stringify(EMPTY) && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <CopyPlanLink plan={entries} />
              <button type="button" className={startOverClasses} onClick={() => setEntries(EMPTY)}>
                Start over
              </button>
            </div>
          )}
        </form>
      </CalculatorWorkspace>

      {best && (
        <TableRegion label="Hunts by cheese" className="mt-6">
          <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
            <thead className="bg-zinc-50 dark:bg-zinc-800/50">
              <tr>
                <th
                  scope="col"
                  className="py-3 pr-3 pl-4 text-left text-sm font-semibold text-zinc-950 sm:pl-6 dark:text-white"
                >
                  Cheese
                </th>
                <th scope="col" className={thClasses}>
                  Total hunts
                </th>
                <th scope="col" className={thClasses}>
                  Bland Queso
                </th>
                {useMagicEssence && (
                  <th scope="col" className={thClasses}>
                    Magic Essence
                  </th>
                )}
                {useQpc && (
                  <th scope="col" className={thClasses}>
                    Pump Charms
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {strategies.map((s) => {
                const isBest = s.tier === best.tier;

                return (
                  <tr key={s.tier} className={clsx(isBest && 'bg-(--blush)')}>
                    <th
                      scope="row"
                      className="py-3 pr-3 pl-4 text-left text-sm font-medium text-zinc-950 sm:pl-6 dark:text-white"
                    >
                      {s.name}
                      {isBest && (
                        <span className="ml-2 rounded-md bg-pink-600 px-1.5 py-0.5 text-xs font-semibold text-white">
                          Best
                        </span>
                      )}
                    </th>
                    <td data-label="Total hunts" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                      {formatNumber(s.hunts)}
                    </td>
                    <td data-label="Bland Queso" className={tdClasses}>
                      {formatNumber(s.blandQueso)}
                    </td>
                    {useMagicEssence && (
                      <td data-label="Magic Essence" className={tdClasses}>
                        {s.magicEssence > 0 ? formatNumber(s.magicEssence) : '—'}
                      </td>
                    )}
                    {useQpc && (
                      <td data-label="Pump Charms" className={tdClasses}>
                        {formatNumber(s.pumpCharms)}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableRegion>
      )}
      <footer className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
        <PageLink href="/locations/cantera-quarry">Mice and loot</PageLink>
        <span>Based on fysh’s Queso Canyon Resource Calculator</span>
      </footer>
    </>
  );
}
