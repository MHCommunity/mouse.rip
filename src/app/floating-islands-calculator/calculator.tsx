'use client';

import { NativeSelect } from '@/components/ui/native-select';
import { StartOver } from '@/components/field-guide/start-over';
import { GearLoader } from '@/components/field-guide/saved-setups';
import { loadCatchRateData } from '@/lib/client-index';
import { buildCatalog } from '@/lib/catch-rate/data';
import { trapStats } from '@/lib/catch-rate/engine';
import clsx from 'clsx';
import React, { useState, type ChangeEvent } from 'react';

import { ISLAND_TYPES } from './island-data';
import { decimalInput, validRate } from '@/lib/decimal-input';
import { restoreFields, sameEntries } from '@/lib/saved-entries';
import { useStoredPlan } from '@/lib/use-stored-state';
import { WHOLE_NUMBERS_ONLY, useWholeNumbers } from '@/lib/whole-number';

import { StatIcon } from '@/components/trap-stat';
import { ItemPicker } from '@/components/item-picker';
import { Input } from '@/components/ui/input';
import { PageLink } from '@/components/page-link';
import {
  labelClasses,
  checkboxClasses,
  CalculatorWorkspace,
  Metrics,
  TableRegion,
  firstThClasses,
  mousePath,
  strongClasses,
  tdClasses,
  thClasses,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { SectionHeading } from '@/components/section-heading';

import { formatNumber } from '@/utils';

import {
  averageRerolls,
  bossCatchRate,
  DROPS,
  FOUR_SHRINE_GOALS,
  HUNTS,
  islandRates,
  OCULUS_LEVELS,
  SHRINE_GOALS,
  simulate,
  TILE_LABELS,
  TILES,
  type Boss,
  type IslandMouse,
  type Phase,
  type Retreat,
  type Tile,
} from './calc';

export interface Island {
  powerType: string;
  label: string;
  low: IslandMouse[];
  high: IslandMouse[];
  lowBoss?: Boss;
  highBoss?: Boss;
}

const checkboxLabelClasses = 'flex min-h-6 items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300';

const firstTdClasses =
  'py-3 pr-3 pl-4 text-left text-sm font-medium whitespace-nowrap text-zinc-950 sm:pl-6 dark:text-white';

const phaseLabel = (phase: Phase, boss: string, bossInText: string) =>
  ({ island: 'Island', warden: boss, 'past-warden': `Past the ${bossInText}`, treasure: 'Treasure' })[phase];

/** The boss's names as links: "Paragon of the Lawless", or the four wardens joined with "or". */
function BossNames({ boss }: { boss: Boss }) {
  return (
    <>
      {boss.mice.map((mouse, i) => (
        <React.Fragment key={mouse.type}>
          {i > 0 && (i < boss.mice.length - 1 ? ', ' : boss.mice.length > 2 ? ', or ' : ' or ')}
          <PageLink href={mousePath(mouse.type)}>{mouse.name}</PageLink>
        </React.Fragment>
      ))}
    </>
  );
}

const huntCount = (hunts: number) => `${formatNumber(hunts)} ${hunts === 1 ? 'hunt' : 'hunts'}`;

type Board = [Tile, Tile, Tile, Tile];

interface Entries {
  powerType: string;
  highAltitude: boolean;
  tiles: Board;
  power: string;
  luck: string;
  /** Blank to use the wardens' catch rate with this power and luck. */
  wardenRate: string;
  windBefore: boolean;
  windAfter: boolean;
  shrines: number;
  oculus: number;
}

export const EMPTY: Entries = {
  powerType: 'arcane',
  highAltitude: false,
  tiles: ['shrine', 'glass', 'ore', 'cache'],
  power: '',
  luck: '',
  wardenRate: '',
  windBefore: false,
  windAfter: false,
  shrines: 4,
  oculus: 1,
};

const isTile = (value: unknown): value is Tile => TILES.includes(value as Tile);

const validStat = (value: string) => /^\d*$/.test(value) && Number.isSafeInteger(Number(value));

/**
 * Entries saved on an earlier visit or carried by a link, if they still make sense. A typed number that doesn't
 * (the boss catch-rate field once let through a second decimal point) is left blank and the rest of the setup is kept.
 */
export function parseEntries(saved: unknown): Entries | undefined {
  const entries = restoreFields(saved, EMPTY);
  if (!entries) return undefined;
  for (const key of ['power', 'luck'] as const) {
    if (typeof entries[key] !== 'string' || !validStat(entries[key])) entries[key] = '';
  }
  if (!validRate(entries.wardenRate)) entries.wardenRate = '';
  const valid =
    ISLAND_TYPES.some((type) => type === entries.powerType) &&
    Array.isArray(entries.tiles) &&
    entries.tiles.length === 4 &&
    entries.tiles.every(isTile) &&
    [entries.highAltitude, entries.windBefore, entries.windAfter].every((value) => typeof value === 'boolean') &&
    [1, 2, 3, 4].includes(entries.shrines) &&
    (OCULUS_LEVELS as readonly number[]).includes(entries.oculus);
  return valid ? entries : undefined;
}

/** What the result says, on the page and in its status, until there is a trap power to estimate from. */
const NO_ESTIMATE = 'Enter your trap power to see the loot estimate. Leave luck blank for zero.';

const percent = (value: number, digits = 1) => `${(value * 100).toFixed(digits)}%`;
const amount = (value: number) => value.toFixed(2);

function RetreatRow({ name, retreat }: { name: string; retreat: Retreat }) {
  return (
    <tr>
      <th scope="row" className={firstTdClasses}>
        {name}
      </th>
      <td data-label="Hunts" className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
        {retreat.hunts === null ? '—' : formatNumber(retreat.hunts)}
      </td>
      {DROPS.map(({ key, name: item, href }) => (
        <td key={key} className={tdClasses}>
          <span className="block text-xs sm:hidden">
            <PageLink href={href}>{item}</PageLink>
          </span>
          {retreat.hunts === null ? (
            '—'
          ) : (
            <>
              <span className="text-zinc-950 dark:text-white">{amount(retreat.total[key])}</span>
              <span className="block text-xs">{amount(retreat.perHunt[key])} per hunt</span>
            </>
          )}
        </td>
      ))}
    </tr>
  );
}

export function FloatingIslandsCalculator({ islands }: { islands: Island[] }) {
  const [gearVersion, resetGear] = useState(0);
  const [entries, setEntries] = useStoredPlan('mouse.rip:floating-islands-calculator', EMPTY, parseEntries);
  const { powerType, highAltitude, tiles, power, luck, wardenRate, windBefore, windAfter, shrines, oculus } = entries;
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));
  const { refused, refuse, accept } = useWholeNumbers();
  const editStat = (key: 'power' | 'luck', input: string) =>
    accept(input, (digits) => (validStat(digits) ? set(key)(digits) : refuse()));
  const setTile = (index: number, tile: Tile) =>
    setEntries((current) => {
      const next = [...current.tiles] as Board;
      next[index] = tile;
      return { ...current, tiles: next };
    });

  const island = islands.find((i) => i.powerType === powerType) ?? islands[0];
  const mice = island ? (highAltitude ? island.high : island.low) : [];

  const trapPower = parseFloat(power);
  const trapLuck = parseFloat(luck) || 0;
  const ready = Number.isFinite(trapPower) && trapPower > 0 && mice.length > 0;

  const rates = islandRates(mice, ready ? trapPower : 0, trapLuck);
  const boss = highAltitude ? island?.highBoss : island?.lowBoss;
  const bossName = highAltitude ? 'Paragon' : 'Warden';
  const bossLower = highAltitude ? 'Paragon' : 'warden';
  const computedWarden = boss && ready ? bossCatchRate(boss, trapPower, trapLuck) : undefined;
  const entered = wardenRate !== '';
  const valid = validRate(wardenRate);
  const wardenCatchRate = entered ? Number(wardenRate) / 100 : computedWarden;
  const message = valid ? NO_ESTIMATE : 'Enter a catch rate from 0 to 100%.';

  const result =
    ready && valid && wardenCatchRate !== undefined
      ? simulate({
          tiles,
          highAltitude,
          catchRate: rates.catchRate,
          wardenCatchRate,
          resourceCatchRate: rates.resourceCatchRate,
          windBeforeTreasure: windBefore,
          windAfterTreasure: windAfter,
        })
      : null;

  const headline = result?.treasureRetreat.hunts != null ? result.treasureRetreat : result?.noRetreat;
  const milestones = result?.milestones;
  const retreats = result
    ? [
        { name: 'At the treasure', retreat: result.treasureRetreat },
        { name: `After the ${bossLower}`, retreat: result.wardenRetreat },
        { name: 'No retreat', retreat: result.noRetreat },
      ].filter(({ retreat }) => retreat.hunts !== null)
    : [];

  return (
    <>
      <CalculatorWorkspace
        location="floating-islands"
        title="Expected loot"
        figure={headline && amount(headline.total.glass) + ' Sky Glass'}
        message={message}
        breakdown={result ? 'Compare retreat points' : undefined}
        summary={
          <>
            {result && headline && milestones ? (
              <>
                <Metrics
                  items={[
                    ['Sky Glass', amount(headline.total.glass)],
                    ['Sky Ore', amount(headline.total.ore)],
                  ]}
                />
                <ul className="mb-3 space-y-0.5 text-sm/6">
                  <li>
                    {milestones.encounter === null ? (
                      <strong className={strongClasses}>{bossName} not reached</strong>
                    ) : (
                      <>
                        {bossName} comes out after{' '}
                        <strong className={strongClasses}>{huntCount(milestones.encounter)}</strong>
                      </>
                    )}
                  </li>
                  {milestones.encounter !== null && (
                    <li>
                      {milestones.defeat === null ? (
                        <strong className={strongClasses}>{bossName} not caught</strong>
                      ) : (
                        <>
                          {bossName} caught after{' '}
                          <strong className={strongClasses}>{huntCount(milestones.defeat)}</strong>
                        </>
                      )}{' '}
                      ({Number.isFinite(result.wardenAttempts) && <>about {huntCount(result.wardenAttempts)} </>}
                      at {percent(wardenCatchRate ?? 0)})
                    </li>
                  )}
                  <li>
                    {milestones.treasure === null ? (
                      <strong className={strongClasses}>Treasure not reached</strong>
                    ) : (
                      <>
                        Retreat at the treasure after{' '}
                        <strong className={strongClasses}>{huntCount(milestones.treasure)}</strong>
                      </>
                    )}
                  </li>
                </ul>
                <p>
                  {headline !== result.treasureRetreat && <>Loot for all {HUNTS} hunts.</>}
                  {headline.total.cloudCurd > 0 && <> Expect {amount(headline.total.cloudCurd)} Cloud Curd.</>}
                  {headline.total.corsairsCurd > 0 && (
                    <> Expect {amount(headline.total.corsairsCurd)} Corsair's Curd.</>
                  )}
                </p>
                <ul className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
                  <li>Catch rate: {percent(rates.catchRate)}</li>
                  <li>Resource mice caught: {percent(rates.resourceCatchRate)} of hunts</li>
                  <li>
                    {boss ? <BossNames boss={boss} /> : bossLower[0].toUpperCase() + bossLower.slice(1)} catch rate:{' '}
                    {percent(wardenCatchRate ?? 0)}
                    {entered && ' (entered)'}
                  </li>
                </ul>
              </>
            ) : null}
            {!result && <p>{message}</p>}
          </>
        }
      >
        <form className="space-y-5" aria-label="Floating Islands calculator" onSubmit={(e) => e.preventDefault()}>
          <GearLoader
            key={gearVersion}
            label="Load saved trap stats"
            entries={entries}
            example={{ powerType: 'arcane', power: '17631', luck: '82', wardenRate: '' }}
            note="Power and luck exclude cheese bonuses."
            onChange={(changes) => setEntries((current) => ({ ...current, ...changes }))}
            fromSetup={async (gear) => {
              const trap = trapStats(
                { ...gear, location: 'floating_islands', stage: '-', cheese: '', empowered: false },
                buildCatalog(await loadCatchRateData()),
              );
              if (!trap || !islands.some((i) => i.powerType === trap.powerType)) {
                return 'This trap has no matching island.';
              }
              return { powerType: trap.powerType, power: String(trap.power), luck: String(trap.luck), wardenRate: '' };
            }}
          />
          <div className="grid items-start gap-5 md:grid-cols-2">
            <fieldset className={clsx(styles.panel, 'space-y-4')}>
              <legend className={styles.legend}>Your trap</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <ItemPicker
                  label="Island type"
                  required
                  value={island?.powerType ?? ''}
                  onChange={set('powerType')}
                  options={islands.map(({ powerType, label }) => ({
                    value: powerType,
                    name: label,
                    image: `/images/power-types/${powerType}.png`,
                  }))}
                />

                <label className={labelClasses}>
                  Altitude
                  <NativeSelect
                    value={highAltitude ? 'high' : 'low'}
                    onChange={(e) => set('highAltitude')(e.target.value === 'high')}
                  >
                    <option value="low">Low altitude</option>
                    <option value="high">High altitude (double loot)</option>
                  </NativeSelect>
                </label>

                <label className={labelClasses}>
                  <span>
                    <StatIcon stat="power" /> Trap power
                  </span>
                  <Input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="e.g. 17,631"
                    value={power}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => editStat('power', e.target.value)}
                  />
                </label>

                <label className={labelClasses}>
                  <span>
                    <StatIcon stat="luck" /> Trap luck
                  </span>
                  <Input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="e.g. 82"
                    value={luck}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => editStat('luck', e.target.value)}
                  />
                </label>
              </div>
              {refused && (
                <p role="alert" className="mt-1 text-xs text-destructive">
                  {WHOLE_NUMBERS_ONLY} Enter up to {formatNumber(Number.MAX_SAFE_INTEGER)}.
                </p>
              )}
              <label className={labelClasses}>
                {bossName} catch rate (%)
                <Input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={computedWarden !== undefined ? (computedWarden * 100).toFixed(1) : 'e.g. 50'}
                  value={wardenRate}
                  aria-invalid={!valid}
                  aria-describedby={!valid ? 'boss-rate-error' : undefined}
                  // Digits and one decimal point. A comma counts as the point, as many locales write "72,5".
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    set('wardenRate')(decimalInput(e.target.value, 'percent'))
                  }
                />
                {!valid && (
                  <span id="boss-rate-error" role="alert" className="text-xs text-destructive">
                    {message}
                  </span>
                )}
                <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                  Leave blank to calculate it from your power and luck.
                </span>
              </label>
            </fieldset>
            <fieldset className={clsx(styles.panel, 'space-y-4')}>
              <legend className={styles.legend}>Your run</legend>
              <fieldset>
                <legend className="text-sm font-medium text-zinc-950 dark:text-white">Board, first tile to last</legend>
                <div className="mt-1.5 grid grid-cols-2 gap-4">
                  {tiles.map((tile, index) => (
                    <label key={index} className={clsx(labelClasses, 'font-normal text-zinc-600 dark:text-zinc-400')}>
                      Tile {index + 1}
                      <NativeSelect value={tile} onChange={(e) => setTile(index, e.target.value as Tile)}>
                        {TILES.map((t) => (
                          <option key={t} value={t}>
                            {TILE_LABELS[t]}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="flex flex-col gap-y-2">
                <legend className="mb-1.5 text-sm font-medium text-zinc-950 dark:text-white">
                  <PageLink href="/items/bottled-wind-stat-item">Bottled Wind</PageLink>
                </legend>
                <label className={checkboxLabelClasses}>
                  <input
                    type="checkbox"
                    checked={windBefore}
                    onChange={(e) => set('windBefore')(e.target.checked)}
                    className={checkboxClasses}
                  />
                  Before the treasure
                </label>
                <label className={checkboxLabelClasses}>
                  <input
                    type="checkbox"
                    checked={windAfter}
                    onChange={(e) => set('windAfter')(e.target.checked)}
                    className={checkboxClasses}
                  />
                  At the treasure
                </label>
              </fieldset>
            </fieldset>
          </div>
          <StartOver
            value={entries}
            empty={sameEntries(entries, EMPTY)}
            onClear={() => {
              // Also discard a pending load, even when all the trap fields were already empty.
              resetGear((version) => version + 1);
              setEntries(EMPTY);
            }}
            onRestore={setEntries}
            plan={valid ? entries : undefined}
          />
        </form>
      </CalculatorWorkspace>

      {result && (
        <>
          <TableRegion label="Drops by retreat" className="mt-4">
            <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
              {/* White, not zinc-50: the header's links fall short of 4.5:1 contrast on the tint. */}
              <thead className="hidden bg-white sm:table-header-group dark:bg-zinc-800/50">
                <tr>
                  <th scope="col" className={firstThClasses}>
                    Retreat
                  </th>
                  <th scope="col" className={thClasses}>
                    Hunts
                  </th>
                  {DROPS.map(({ key, name, href }) => (
                    <th key={key} scope="col" className={thClasses}>
                      <PageLink href={href}>{name}</PageLink>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {retreats.map(({ name, retreat }) => (
                  <RetreatRow key={name} name={name} retreat={retreat} />
                ))}
              </tbody>
            </table>
          </TableRegion>

          <section aria-labelledby="fi-mice-heading" className="mt-10">
            <SectionHeading id="fi-mice-heading">
              {island?.label} {highAltitude ? 'high' : 'low'} altitude mice
            </SectionHeading>
            <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
              Rates assume Cloud Cheesecake, {/^[aeiou]/i.test(island?.label ?? '') ? 'an' : 'a'} {island?.label} trap,
              and no charm.
              {!highAltitude && " Daydreamer and Kite Flyer don't drop Sky Glass or Sky Ore."}
            </p>
            <TableRegion label="Island mice" className="mt-4">
              <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
                <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                  <tr>
                    <th scope="col" className={firstThClasses}>
                      Mouse
                    </th>
                    <th scope="col" className={thClasses}>
                      Attraction
                    </th>
                    <th scope="col" className={thClasses}>
                      Catch rate
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {mice.map((mouse, i) => (
                    <tr key={mouse.type}>
                      <th scope="row" className={firstTdClasses}>
                        <PageLink href={mousePath(mouse.type)}>{mouse.name}</PageLink>
                      </th>
                      <td className={tdClasses}>{percent(mouse.rate)}</td>
                      <td className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                        {percent(rates.mice[i].catchRate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableRegion>
          </section>

          <details className="group mt-10">
            <summary className="cursor-pointer text-lg/7 font-semibold text-zinc-900 marker:text-zinc-400 dark:text-white">
              Hunt by hunt
            </summary>
            <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
              Each row shows your starting position for that hunt. Steps and drops are averages. Misses add red steps
              and bring the {bossLower} closer. Missing the {bossLower} moves you back a step.
            </p>
            <TableRegion label="Hunt by hunt" className="mt-4 max-h-[32rem] overflow-y-auto">
              <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
                <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-800">
                  <tr>
                    <th scope="col" className={firstThClasses}>
                      Hunt
                    </th>
                    <th scope="col" className={thClasses}>
                      Stage
                    </th>
                    <th scope="col" className={thClasses}>
                      Steps
                    </th>
                    <th scope="col" className={thClasses}>
                      Red steps
                    </th>
                    {DROPS.map(({ key, name }) => (
                      <th key={key} scope="col" className={thClasses}>
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {result.rows.map((row) => (
                    <tr key={row.hunt}>
                      <th scope="row" className={clsx(firstTdClasses, 'tabular-nums')}>
                        {row.hunt + 1}
                      </th>
                      <td className={tdClasses}>
                        {phaseLabel(row.phase, bossName, bossLower)}
                        {row.phase === 'island' && `, tile ${row.tile}`}
                      </td>
                      <td className={tdClasses}>{amount(row.steps)}</td>
                      <td className={tdClasses}>{amount(row.redSteps)}</td>
                      {DROPS.map(({ key }) => (
                        <td key={key} className={tdClasses}>
                          {amount(row[key])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableRegion>
          </details>
        </>
      )}

      <section aria-labelledby="fi-rerolls-heading" className="mt-10">
        <SectionHeading id="fi-rerolls-heading">Board reroll odds</SectionHeading>
        <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
          Choose your <PageLink href="/items/oculus-stat-item">Skyfarer's Oculus</PageLink> level. “Boards needed”
          includes the first board, so subtract one for rerolls. The Floating Islands Sim generated 15,000 boards per
          setup to estimate these odds.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className={labelClasses}>
            Shrines
            <NativeSelect value={shrines} onChange={(e) => set('shrines')(Number(e.target.value))}>
              {[4, 3, 2, 1].map((count) => (
                <option key={count} value={count}>
                  {count === 4 ? '4 (high altitude)' : count}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className={labelClasses}>
            Oculus level
            <NativeSelect value={oculus} onChange={(e) => set('oculus')(Number(e.target.value))}>
              {OCULUS_LEVELS.map((level) => (
                <option key={level} value={level}>
                  Level {level}
                </option>
              ))}
            </NativeSelect>
          </label>
        </div>
        <TableRegion label="Board reroll odds" className="mt-4">
          <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
            <thead className="bg-zinc-50 dark:bg-zinc-800/50">
              <tr>
                <th scope="col" className={firstThClasses}>
                  Goal
                </th>
                <th scope="col" className={thClasses}>
                  Chance
                </th>
                <th scope="col" className={thClasses}>
                  Boards needed
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {[
                ...(shrines === 4
                  ? FOUR_SHRINE_GOALS.map((goal) => ({ id: goal.id, label: goal.label, chance: goal.chance }))
                  : []),
                ...SHRINE_GOALS.map((goal) => ({
                  id: goal.id,
                  label: goal.label,
                  chance: goal.chance[shrines as 1 | 2 | 3 | 4],
                })),
              ].map((goal) => {
                const chance = goal.chance[oculus - 1];
                const boards = averageRerolls(chance);
                return (
                  <tr key={goal.id}>
                    <th
                      scope="row"
                      className={clsx(firstTdClasses, 'font-normal whitespace-normal text-zinc-700 dark:text-zinc-300')}
                    >
                      {goal.label}
                    </th>
                    <td className={tdClasses}>{percent(chance)}</td>
                    <td className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                      {boards === null ? 'Never' : boards.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableRegion>
      </section>
    </>
  );
}
