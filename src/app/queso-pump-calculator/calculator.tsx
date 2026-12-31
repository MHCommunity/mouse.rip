'use client';

import { NativeSelect } from '@/components/ui/native-select';
import { StartOver } from '@/components/field-guide/start-over';
import clsx from 'clsx';
import React, { useState, type ChangeEvent } from 'react';

import { decimalInput, validRate } from '@/lib/decimal-input';
import { sameEntries } from '@/lib/saved-entries';
import { useStoredPlan } from '@/lib/use-stored-state';
import { WHOLE_NUMBERS_ONLY, useWholeNumbers } from '@/lib/whole-number';

import { Input } from '@/components/ui/input';

import { formatCount, formatNumber } from '@/utils';

import {
  labelClasses,
  checkboxClasses,
  CalculatorWorkspace,
  Metrics,
  TableRegion,
  firstThClasses,
  tdClasses,
  thClasses,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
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
import { DEFAULT_RATES, EMPTY, parseEntries, type Entries } from './entries';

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
        aria-invalid={!validRate(value)}
        placeholder={placeholder}
        value={value}
        // Digits and one decimal point. A comma counts as the point, as many locales write "72,5".
        onChange={(e) => change(decimalInput(e.target.value, 'percent'))}
      />
    </label>
  );
}

export function QuesoPumpCalculator() {
  const [entries, setEntries] = useStoredPlan('mouse.rip:queso-pump-calculator', EMPTY, parseEntries);
  const { nachore, pumpLevel, useMagicEssence, useOesb, useQpc, pumpCharm } = entries;
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));
  const setNachore = set('nachore');
  const { refused, accept } = useWholeNumbers();
  // Whether "Rates by cheese" has been opened. It also opens for rates saved on an earlier visit, but it never
  // closes because the last rate in it was emptied: that would hide the field being typed in.
  const [ratesOpen, setRatesOpen] = useState(false);
  const setPumpLevel = set('pumpLevel');
  const setUseMagicEssence = set('useMagicEssence');
  const setUseOesb = set('useOesb');

  const { river, plains, quarry, overrides } = entries;
  const validGoal = Number.isSafeInteger(Number(nachore));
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

  const strategies = valid && validGoal ? calculateStrategies(options) : [];
  const best = bestStrategy(strategies);

  const perfect =
    best && custom
      ? calculateStrategies({ ...options, rates: undefined }).find((s) => s.tier === best.tier)
      : undefined;
  const basePump = PUMP_LEVELS[pumpLevel - 1];
  const boostedPump = effectivePumpRate(options);
  const nextNachore = NEXT_PUMP_NACHORE[pumpLevel - 1];
  // What the result says when there is no cheese to recommend.
  const noResult = !validGoal
    ? 'Enter a smaller Nachore goal.'
    : !valid
      ? 'Enter catch rates from 0 to 100%.'
      : options.nachore > 0
        ? 'No cheese can reach this goal. Check your catch rates and Nachore target.'
        : `Enter a Nachore goal${nextNachore === null ? '' : ' or use the cost of your next pump upgrade'}.`;

  return (
    <>
      <CalculatorWorkspace
        title={best ? `Use ${best.name}` : 'Fastest cheese'}
        location="queso-river"
        figure={best ? formatCount(best.hunts, 'hunt') : undefined}
        message={noResult}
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
                {formatCount(best.pumping, 'hunt')} pumping
                {best.farming > 0 && <>, {formatCount(best.farming, 'hunt')} farming leaves,</>} and{' '}
                {formatCount(best.mining, 'hunt')} mining for {formatNumber(options.nachore)} Nachore.
              </p>
              {!custom && (
                <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
                  Assumes you catch every mouse. Enter your catch rates for a closer estimate.
                </p>
              )}
              {perfect && (
                <p>
                  At 100% catch rates, {best.name} takes {formatCount(perfect.hunts, 'hunt')}.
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
          ) : (
            // Read out by the workspace's own status, once it has stopped changing.
            <p>{noResult}</p>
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
              <NativeSelect value={pumpLevel} onChange={(e) => setPumpLevel(Number(e.target.value))}>
                {PUMP_LEVELS.map((amount, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    Level {idx + 1} ({amount} per catch)
                  </option>
                ))}
              </NativeSelect>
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
                aria-invalid={!validGoal}
                aria-describedby={!validGoal ? 'nachore-error' : undefined}
                // Takes "1,000" as the game shows it, and refuses anything that is not a whole number.
                onChange={(e: ChangeEvent<HTMLInputElement>) => accept(e.target.value, setNachore)}
              />
              {!validGoal && (
                <span id="nachore-error" role="alert" className="text-xs font-normal text-destructive">
                  Enter at most {formatNumber(Number.MAX_SAFE_INTEGER)} Nachore.
                </span>
              )}
              {refused && (
                <span role="alert" className="text-xs font-normal text-destructive">
                  {WHOLE_NUMBERS_ONLY}
                </span>
              )}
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
              Use catches per 100 hunts. The estimate counts one piece of cheese for every hunt, including misses.
            </p>
            <details
              open={ratesOpen || overrides.some((v) => v !== '')}
              onToggle={(event) => setRatesOpen(event.currentTarget.open)}
            >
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
              <NativeSelect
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
                    {charm.name} ({charm.total}× Bland Queso per catch)
                  </option>
                ))}
              </NativeSelect>
            </label>
          </fieldset>
          <StartOver
            value={entries}
            empty={sameEntries(entries, EMPTY)}
            onClear={() => setEntries(EMPTY)}
            onRestore={setEntries}
            plan={valid && validGoal ? entries : undefined}
          />
        </form>
      </CalculatorWorkspace>

      {best && (
        <TableRegion label="Hunts by cheese" className="mt-6">
          <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
            <thead className="bg-zinc-50 dark:bg-zinc-800/50">
              <tr>
                <th scope="col" className={firstThClasses}>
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
                    Pump charms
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
                        <span className="ml-2 rounded-md bg-accent px-1.5 py-0.5 text-xs font-semibold text-accent-foreground">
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
                      <td data-label="Pump charms" className={tdClasses}>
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
    </>
  );
}
