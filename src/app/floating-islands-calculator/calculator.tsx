'use client';

import clsx from 'clsx';
import React, { type ChangeEvent } from 'react';

import { useStoredState } from '@/lib/use-stored-state';

import { Input } from '@/components/input';
import { PageLink } from '@/components/page-link';
import { HEADLINE_PANEL } from '@/components/panel';
import { SectionHeading } from '@/components/section-heading';

import { formatNumber } from '@/utils';

import {
  averageRerolls,
  bossCatchRate,
  FOUR_SHRINE_GOALS,
  HUNTS,
  islandRates,
  OCULUS_LEVELS,
  SHRINE_GOALS,
  simulate,
  TILE_LABELS,
  TILES,
  type Boss,
  type Drops,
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

const labelClasses = 'flex flex-col gap-1.5 text-sm font-medium text-zinc-950 dark:text-white';

const selectClasses =
  'w-full rounded-lg border border-zinc-950/45 bg-white px-3 py-2.5 text-base/6 text-zinc-950 shadow-sm hover:border-zinc-950/60 focus:border-pink-500 focus:outline-hidden focus:ring-2 focus:ring-pink-500 sm:py-1.5 sm:text-sm/6 dark:border-white/35 dark:bg-white/5 dark:text-white dark:scheme-dark dark:hover:border-white/45';

const checkboxClasses =
  'size-4 shrink-0 rounded border-zinc-300 accent-pink-600 text-pink-600 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-2 dark:border-zinc-700 dark:focus-visible:ring-offset-zinc-900';

const checkboxLabelClasses = 'flex min-h-6 items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300';

const tableBoxClasses =
  'mt-4 overflow-x-auto rounded-2xl shadow-xs ring-1 ring-zinc-200 bg-white focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:ring-zinc-800 dark:bg-zinc-900';
const firstThClasses = 'py-3 pr-3 pl-4 text-left text-sm font-semibold text-zinc-950 sm:pl-6 dark:text-white';
const thClasses = 'px-3 py-3 text-right text-sm font-semibold text-zinc-950 dark:text-white';
const firstTdClasses = 'py-3 pr-3 pl-4 text-sm font-medium whitespace-nowrap text-zinc-950 sm:pl-6 dark:text-white';
const tdClasses = 'whitespace-nowrap px-3 py-3 text-right text-sm tabular-nums text-zinc-600 dark:text-zinc-400';
const strongClasses = 'font-semibold text-zinc-950 dark:text-white';

const DROPS: { key: keyof Drops; name: string; href: string }[] = [
  { key: 'glass', name: 'Sky Glass', href: '/items/floating-islands-cloud-gem-stat-item' },
  { key: 'ore', name: 'Sky Ore', href: '/items/floating-islands-sky-ore-stat-item' },
  { key: 'cloudCurd', name: 'Cloud Curd', href: '/items/cloud-curd-crafting-item' },
  { key: 'corsairsCurd', name: "Corsair's Curd", href: '/items/sky-pirate-cheese-curd-crafting-item' },
];

const phaseLabel = (phase: Phase, boss: string, bossInText: string) =>
  ({ island: 'Island', warden: boss, 'past-warden': `Past the ${bossInText}`, treasure: 'Treasure' })[phase];

/** The boss's names as links: "Paragon of the Lawless", or the four wardens joined with "or". */
function BossNames({ boss }: { boss: Boss }) {
  return (
    <>
      {boss.mice.map((mouse, i) => (
        <React.Fragment key={mouse.type}>
          {i > 0 && (i < boss.mice.length - 1 ? ', ' : boss.mice.length > 2 ? ', or ' : ' or ')}
          <PageLink href={`/mice/${mouse.type.replaceAll('_', '-')}`}>{mouse.name}</PageLink>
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

const EMPTY: Entries = {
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

const DECIMAL = /^\d*\.?\d*$/;

/** Digits and one decimal point. A comma counts as the point, as many locales write "72,5". */
const decimalInput = (value: string) => {
  const [whole, ...rest] = value
    .replaceAll(',', '.')
    .replace(/[^0-9.]/g, '')
    .split('.');
  return rest.length > 0 ? `${whole}.${rest.join('')}` : whole;
};

/** Entries saved on an earlier visit, if they still make sense. */
function parseEntries(saved: unknown): Entries | undefined {
  if (!saved || typeof saved !== 'object') return undefined;
  const entries = { ...EMPTY, ...saved } as Entries;
  // The boss catch-rate field once let through a second decimal point. Lose that one field, not the whole setup.
  if (typeof entries.wardenRate !== 'string' || !DECIMAL.test(entries.wardenRate)) entries.wardenRate = '';
  const valid =
    typeof entries.powerType === 'string' &&
    Array.isArray(entries.tiles) &&
    entries.tiles.length === 4 &&
    entries.tiles.every(isTile) &&
    [entries.power, entries.luck].every((value) => typeof value === 'string' && DECIMAL.test(value)) &&
    [entries.highAltitude, entries.windBefore, entries.windAfter].every((value) => typeof value === 'boolean') &&
    [1, 2, 3, 4].includes(entries.shrines) &&
    (OCULUS_LEVELS as readonly number[]).includes(entries.oculus);
  return valid ? entries : undefined;
}

const percent = (value: number, digits = 1) => `${(value * 100).toFixed(digits)}%`;
const amount = (value: number) => value.toFixed(2);

function RetreatRow({ name, retreat }: { name: string; retreat: Retreat }) {
  return (
    <tr>
      <th scope="row" className={firstTdClasses}>
        {name}
      </th>
      <td className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
        {retreat.hunts === null ? '—' : formatNumber(retreat.hunts)}
      </td>
      {DROPS.map(({ key }) => (
        <td key={key} className={tdClasses}>
          {retreat.hunts === null ? (
            '—'
          ) : (
            <>
              <span className="text-zinc-950 dark:text-white">{amount(retreat.total[key])}</span>
              <span className="block text-xs">{amount(retreat.perHunt[key])} a hunt</span>
            </>
          )}
        </td>
      ))}
    </tr>
  );
}

export function FloatingIslandsCalculator({ islands }: { islands: Island[] }) {
  const [entries, setEntries] = useStoredState('mouse.rip:floating-islands-calculator', EMPTY, parseEntries);
  const { powerType, highAltitude, tiles, power, luck, wardenRate, windBefore, windAfter, shrines, oculus } = entries;
  const set =
    <K extends keyof Entries>(key: K) =>
    (value: Entries[K]) =>
      setEntries((current) => ({ ...current, [key]: value }));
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
  // 0% is a real answer (a boss the trap can't catch), so only a blank or unreadable field falls back.
  const enteredWarden = parseFloat(wardenRate);
  const entered = Number.isFinite(enteredWarden);
  const wardenCatchRate = entered ? Math.min(enteredWarden, 100) / 100 : computedWarden;

  const result =
    ready && wardenCatchRate !== undefined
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
      <form className="space-y-5" aria-label="Floating Islands calculator" onSubmit={(e) => e.preventDefault()}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClasses}>
            Island type
            <select
              className={selectClasses}
              value={island?.powerType}
              onChange={(e) => set('powerType')(e.target.value)}
            >
              {islands.map((i) => (
                <option key={i.powerType} value={i.powerType}>
                  {i.label}
                </option>
              ))}
            </select>
          </label>

          <label className={labelClasses}>
            Altitude
            <select
              className={selectClasses}
              value={highAltitude ? 'high' : 'low'}
              onChange={(e) => set('highAltitude')(e.target.value === 'high')}
            >
              <option value="low">Low altitude</option>
              <option value="high">High altitude (double loot)</option>
            </select>
          </label>

          <label className={labelClasses}>
            Trap power
            <Input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="e.g. 17631"
              value={power}
              onChange={(e: ChangeEvent<HTMLInputElement>) => set('power')(e.target.value.replace(/[^0-9]/g, ''))}
            />
          </label>

          <label className={labelClasses}>
            Trap luck
            <Input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="e.g. 82"
              value={luck}
              onChange={(e: ChangeEvent<HTMLInputElement>) => set('luck')(e.target.value.replace(/[^0-9]/g, ''))}
            />
          </label>
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-zinc-950 dark:text-white">Board, first tile to last</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {tiles.map((tile, index) => (
              <label key={index} className={clsx(labelClasses, 'font-normal text-zinc-600 dark:text-zinc-400')}>
                Tile {index + 1}
                <select className={selectClasses} value={tile} onChange={(e) => setTile(index, e.target.value as Tile)}>
                  {TILES.map((t) => (
                    <option key={t} value={t}>
                      {TILE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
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

          <label className={labelClasses}>
            {bossName} catch rate (%)
            <Input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={computedWarden !== undefined ? (computedWarden * 100).toFixed(1) : 'e.g. 50'}
              value={wardenRate}
              onChange={(e: ChangeEvent<HTMLInputElement>) => set('wardenRate')(decimalInput(e.target.value))}
            />
            <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
              Leave blank to work it out from your power and luck.
            </span>
          </label>
        </div>
      </form>

      {/* Stays mounted while empty so screen readers announce the first result. */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className={result ? `mt-6 p-5 text-base/7 text-zinc-700 dark:text-zinc-300 ${HEADLINE_PANEL}` : undefined}
      >
        {result && headline && milestones ? (
          <>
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
                      {bossName} caught after <strong className={strongClasses}>{huntCount(milestones.defeat)}</strong>
                    </>
                  )}{' '}
                  ({Number.isFinite(result.wardenAttempts) && <>about {huntCount(result.wardenAttempts)} </>}
                  at {percent(wardenCatchRate ?? 0)})
                </li>
              )}
              <li>
                {milestones.treasure === null ? (
                  <strong className={strongClasses}>Treasure not reached on an average run</strong>
                ) : (
                  <>
                    Treasure reached after <strong className={strongClasses}>{huntCount(milestones.treasure)}</strong>
                  </>
                )}
              </li>
            </ul>
            <p>
              {headline === result.treasureRetreat ? (
                <>
                  Retreating at the treasure after{' '}
                  <strong className={strongClasses}>{huntCount(headline.hunts ?? 0)}</strong>
                </>
              ) : (
                <>
                  An average run doesn&apos;t reach the treasure in {HUNTS} hunts. Hunting all{' '}
                  <strong className={strongClasses}>{HUNTS} hunts</strong>
                </>
              )}{' '}
              brings in about <strong className={strongClasses}>{amount(headline.total.glass)} Sky Glass</strong> and{' '}
              <strong className={strongClasses}>{amount(headline.total.ore)} Sky Ore</strong>
              {headline.total.cloudCurd > 0 && <>, {amount(headline.total.cloudCurd)} Cloud Curd</>}
              {headline.total.corsairsCurd > 0 && <>, {amount(headline.total.corsairsCurd)} Corsair&apos;s Curd</>}.
            </p>
            <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
              Catch rate {percent(rates.catchRate)}, resource mice caught {percent(rates.resourceCatchRate)} of hunts,{' '}
              {boss ? <BossNames boss={boss} /> : bossLower} {percent(wardenCatchRate ?? 0)}
              {entered && ' (entered)'}.
            </p>
          </>
        ) : null}
      </div>

      {result && (
        <>
          <div
            // A box that scrolls sideways has to take focus to be scrolled from the keyboard; the lint rule doesn't
            // know that case.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            role="region"
            aria-label="Drops by retreat"
            className={tableBoxClasses}
          >
            <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
              {/* White, not zinc-50: the header's links fall short of 4.5:1 contrast on the tint. */}
              <thead className="bg-white dark:bg-zinc-800/50">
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
          </div>

          <section aria-labelledby="fi-mice-heading" className="mt-10">
            <SectionHeading id="fi-mice-heading">
              {island?.label} {highAltitude ? 'high' : 'low'} altitude mice
            </SectionHeading>
            <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
              On Cloud Cheesecake with no charm, with {/^[aeiou]/i.test(island?.label ?? '') ? 'an' : 'a'}{' '}
              {island?.label} trap.
              {!highAltitude && ' Daydreamer and Kite Flyer don’t drop Sky Glass or Sky Ore.'}
            </p>
            <div
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              tabIndex={0}
              role="region"
              aria-label="Island mice"
              className={tableBoxClasses}
            >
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
                        <PageLink href={`/mice/${mouse.type.replaceAll('_', '-')}`}>{mouse.name}</PageLink>
                      </th>
                      <td className={tdClasses}>{percent(mouse.rate)}</td>
                      <td className={clsx(tdClasses, 'text-zinc-950 dark:text-white')}>
                        {percent(rates.mice[i].catchRate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <details className="group mt-10">
            <summary className="cursor-pointer text-lg/7 font-semibold text-zinc-900 marker:text-zinc-400 dark:text-white">
              Hunt by hunt
            </summary>
            <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
              Average steps and drops each hunt, from where the hunt starts. Red steps are the misses that bring the{' '}
              {bossLower} closer; each failed attempt at the {bossLower} knocks you back a step.
            </p>
            <div
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              tabIndex={0}
              role="region"
              aria-label="Hunt by hunt"
              className={clsx(tableBoxClasses, 'max-h-[32rem] overflow-y-auto')}
            >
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
            </div>
          </details>
        </>
      )}

      <section aria-labelledby="fi-rerolls-heading" className="mt-10">
        <SectionHeading id="fi-rerolls-heading">Board reroll odds</SectionHeading>
        <p className="mt-1 text-sm/6 text-zinc-600 dark:text-zinc-400">
          The chance a new board fits each goal, from 15,000 boards per setup generated by the sheet. Boards needed
          counts the first board, so subtract one for rerolls. Your Oculus level is the{' '}
          <PageLink href="/items/oculus-stat-item">Skyfarer&apos;s Oculus</PageLink> upgrade.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className={labelClasses}>
            Shrines
            <select className={selectClasses} value={shrines} onChange={(e) => set('shrines')(Number(e.target.value))}>
              {[4, 3, 2, 1].map((count) => (
                <option key={count} value={count}>
                  {count === 4 ? '4 (high altitude)' : count}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClasses}>
            Oculus level
            <select className={selectClasses} value={oculus} onChange={(e) => set('oculus')(Number(e.target.value))}>
              {OCULUS_LEVELS.map((level) => (
                <option key={level} value={level}>
                  Level {level}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          role="region"
          aria-label="Board reroll odds"
          className={tableBoxClasses}
        >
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
                      className={clsx(firstTdClasses, 'whitespace-normal font-normal text-zinc-700 dark:text-zinc-300')}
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
        </div>
      </section>
    </>
  );
}
