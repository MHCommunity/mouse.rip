'use client';

import clsx from 'clsx';
import React, { useDeferredValue, useMemo, useState } from 'react';

import { ChoiceGroup } from '@/components/field-guide/choice-group';
import {
  CalculatorWorkspace,
  Metrics,
  TableRegion,
  bonusesWithinRange,
  firstTdClasses,
  firstThClasses,
  gearPrompt,
  hintClasses,
  labelClasses,
  leftThClasses,
  mousePath,
  tdClasses,
  thClasses,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { GearLoader } from '@/components/field-guide/saved-setups';
import { StartOver } from '@/components/field-guide/start-over';
import { GameImage } from '@/components/game-image';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { Link } from '@/components/site-link';
import { Textarea } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { parseOwned } from '@/lib/hunt-setup/best-setup-link';
import type { Catalog } from '@/lib/catch-rate/data';
import { EMPTY_SETUP, setupToParams } from '@/lib/hunt-setup/options';
import { useSaved } from '@/lib/hunt-setup/saved';
import { pickerStage } from '@/lib/catch-rate/stages';
import {
  CROWNS,
  CROWN_KEYS,
  bestSpotByMouse,
  closestCrowns,
  crownByKey,
  crownTotals,
  groupByLocation,
  huntableMice,
  indexMice,
  needsFor,
  parseCatches,
  rankSpots,
  setupFor,
  spotRates,
  type CrownGear,
  type CrownKey,
  type CrownSort,
  type RankedSpot,
} from '@/lib/crown-planner';
import regions from '@/data/locations.json';
import { LOCATION_ALIASES, isOpenNow } from '@/lib/event-locations';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { attractionNote } from '@/lib/attraction';
import { formatHunts } from '@/lib/map-plan';
import { optionalNumber, restoreFields, sameEntries, savedEntries, type SavedEntries } from '@/lib/saved-entries';
import { useStoredState } from '@/lib/use-stored-state';
import { formatCount, formatNumber } from '@/utils';

import {
  RegionalBonusFields,
  savedGear,
  validBonuses,
  type RegionalBonuses,
} from '../catch-rate-estimator/regional-bonuses';
import { CatalogStatus, Toggle, useCatchRateCatalog, useItemOptions } from '../catch-rate-estimator/fields';

const STORAGE_KEY = 'mouse.rip:crown-planner';
/** Best Setup's list of owned gear. */
const OWNED_KEY = 'mouse.rip:owned-items';
/** Enough weapons for one of each power type and a few special ones. Each weapon is estimated at every spot. */
export const MAX_WEAPONS = 12;
const MAX_TEXT = 200_000;
const LOCATIONS_SHOWN = 10;
const SPOTS_SHOWN = 3;
const MICE_SHOWN = 5;
/** Location pages by the catch rate data's location names. */
const PAGE_IDS = new Map(regions.flatMap((region) => region.locations.map((place) => [place.name, place.id])));
const pageId = (name: string) => PAGE_IDS.get(LOCATION_ALIASES[name] ?? name);

/** No location, so no charm is marked as having its own attraction data. */
const OPTIONS_SETUP = { ...EMPTY_SETUP, location: '' };

export interface Entries extends RegionalBonuses {
  catches: string;
  target: CrownKey;
  /** Count huntable mice missing from the list at 0 catches. */
  missing: boolean;
  /** Include event areas that weren't open at the last data update. */
  closed: boolean;
  sort: CrownSort;
  weapons: string[];
  base: string;
  charm: string;
}

export const EMPTY: Entries = {
  catches: '',
  target: 'silver',
  missing: false,
  closed: false,
  sort: 'catches',
  weapons: [],
  base: '',
  charm: '',
  goldenShield: true,
  riftstalker: false,
  bonuses: [],
  dragonsMight: false,
  bonusPower: 0,
  bonusLuck: 0,
  umbraFloor: 0,
};

const { toSaved, fromSaved } = savedEntries<Entries>();
const EMPTY_SAVED = toSaved(EMPTY);

/** Entries saved on an earlier visit, if they still make sense. */
export function parseEntries(saved: unknown): SavedEntries<Entries> | undefined {
  const fields = restoreFields(saved, EMPTY_SAVED);
  if (!fields) return undefined;
  const entries = fromSaved(fields);
  const valid =
    validBonuses(entries) &&
    typeof entries.catches === 'string' &&
    entries.catches.length <= MAX_TEXT &&
    CROWN_KEYS.includes(entries.target) &&
    (entries.sort === 'catches' || entries.sort === 'crowns') &&
    Array.isArray(entries.weapons) &&
    entries.weapons.every((weapon) => typeof weapon === 'string') &&
    [entries.base, entries.charm].every((value) => typeof value === 'string') &&
    [entries.missing, entries.closed, entries.goldenShield, entries.riftstalker].every(
      (value) => typeof value === 'boolean',
    ) &&
    [entries.bonusPower, entries.bonusLuck].every(optionalNumber);
  if (!valid) return undefined;
  return toSaved(bonusesWithinRange({ ...entries, weapons: [...new Set(entries.weapons)].slice(0, MAX_WEAPONS) }));
}

export const EXAMPLE_CATCHES = [
  'Glazy Mouse\t96',
  'Abominable Snow Mouse\t482',
  'Bionic Mouse\t7',
  'Burglar Mouse\t1,204',
  'Diamond Mouse\t2,468',
  'Gold Mouse\t88',
  'Granite Mouse\t312',
  'Steel Mouse\t9',
  'Zombie Mouse\t61',
].join('\n');

export const EXAMPLE_GEAR: Partial<Entries> = {
  weapons: [
    'dark_magic_mirror_weapon',
    'event_horizon_weapon',
    'chrome_school_of_sharks_weapon',
    'charming_princebot_weapon',
    'geyser_draconic_weapon',
    'floating_forgotten_upgraded_weapon',
    'floating_tactical_upgraded_weapon',
    'claw_machine_weapon',
    'celestial_dissonance_weapon',
  ],
  base: 'clockwork_base',
  charm: '',
};

const smallButtonClasses =
  'rounded-lg px-2 py-1 text-sm font-medium text-zinc-700 ring-1 ring-zinc-300 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-200 dark:ring-zinc-700 dark:hover:bg-zinc-800';
const leftTdClasses = 'px-3 py-3 text-left text-sm text-zinc-600 dark:text-zinc-400';
const sectionHeadingClasses = 'text-base font-semibold text-zinc-950 dark:text-white';

const per100 = (perHunt: number) => {
  const value = perHunt * 100;
  return value >= 10 ? value.toFixed(1) : value >= 0.1 ? value.toFixed(2) : value.toFixed(3);
};

export function CrownPlanner() {
  const { data: catalog, failed, retry } = useCatchRateCatalog();
  const [saved, setSaved] = useStoredState(STORAGE_KEY, EMPTY_SAVED, parseEntries);
  const entries = useMemo(() => fromSaved(saved), [saved]);
  const change = (changes: Partial<Entries>) => setSaved((current) => toSaved({ ...fromSaved(current), ...changes }));
  if (!catalog) return <CatalogStatus failed={failed} retry={retry} />;
  return <Planner catalog={catalog} entries={entries} change={change} reset={(next) => setSaved(toSaved(next))} />;
}

export function Planner({
  catalog,
  entries,
  change,
  reset,
}: {
  catalog: Catalog;
  entries: Entries;
  change: (changes: Partial<Entries>) => void;
  reset: (entries: Entries) => void;
}) {
  const index = useMemo(() => indexMice(catalog.mice.values()), [catalog]);
  const huntable = useMemo(() => huntableMice(catalog), [catalog]);
  const catchesText = useDeferredValue(entries.catches);
  const parsed = useMemo(() => parseCatches(catchesText, index), [catchesText, index]);

  const { weapons, base, charm, goldenShield, riftstalker, bonuses, dragonsMight, bonusPower, bonusLuck, umbraFloor } =
    entries;
  const gear = useMemo<CrownGear>(
    () => ({
      weapons,
      base,
      charm,
      goldenShield,
      riftstalker,
      bonuses,
      dragonsMight,
      bonusPower: bonusPower ?? 0,
      bonusLuck: bonusLuck ?? 0,
      umbraFloor: umbraFloor ?? 0,
    }),
    [weapons, base, charm, goldenShield, riftstalker, bonuses, dragonsMight, bonusPower, bonusLuck, umbraFloor],
  );
  // Every weapon at every spot, so this only reruns when the trap changes.
  const deferredGear = useDeferredValue(gear);
  const allSpots = useMemo(() => spotRates(catalog, deferredGear), [catalog, deferredGear]);
  const spots = useMemo(
    () =>
      entries.closed ? allSpots : allSpots.filter((spot) => isOpenNow(catalog.locationName.get(spot.location) ?? '')),
    [allSpots, entries.closed, catalog],
  );

  const universe = entries.missing ? huntable : undefined;
  const needs = useMemo(
    () => needsFor(parsed.counts, entries.target, universe),
    [parsed.counts, entries.target, universe],
  );
  const ranked = useMemo(() => rankSpots(spots, needs, entries.sort), [spots, needs, entries.sort]);
  const groups = useMemo(() => groupByLocation(ranked, entries.sort), [ranked, entries.sort]);
  const bestByMouse = useMemo(() => bestSpotByMouse(spots), [spots]);
  const closest = useMemo(() => closestCrowns(needs, bestByMouse), [needs, bestByMouse]);
  const totals = useMemo(() => crownTotals(parsed.counts, universe), [parsed.counts, universe]);

  const target = crownByKey(entries.target);
  const required = { 'a weapon': weapons.length ? 'yes' : '', 'a base': base };
  const hasCatches = parsed.counts.size > 0 || entries.missing;
  const best = ranked[0];
  const note = best && attractionNote(best.sample);
  const computing = deferredGear !== gear;

  const options = useItemOptions(catalog, OPTIONS_SETUP);
  const { bases, charms } = options;
  const weaponOptions = useMemo(
    () => options.weapons.filter((option) => !weapons.includes(option.value)),
    [options.weapons, weapons],
  );
  const storedOwned = useSaved(OWNED_KEY);
  const owned = useMemo(() => strongestOwned(catalog, storedOwned), [catalog, storedOwned]);
  const powerTypes = useMemo(
    () => [...new Set(weapons.map((weapon) => catalog.weapons.get(weapon)?.powerType).filter(Boolean) as string[])],
    [catalog, weapons],
  );

  const message = !hasCatches
    ? 'Paste your catch counts.'
    : !weapons.length || !base
      ? gearPrompt(required)
      : !needs.size
        ? `Every mouse has a ${target.name} crown.`
        : !best
          ? 'No spot catches the mice short of a ' + target.name + ' crown with this trap.'
          : undefined;
  const figure = !message && best ? catalog.locationName.get(best.location) : undefined;
  const targetTotal = totals.find((total) => total.crown.key === entries.target)!;

  return (
    <>
      <CalculatorWorkspace
        location={(best && pageId(catalog.locationName.get(best.location) ?? '')) ?? ''}
        title="Best spot for crowns"
        figure={figure}
        message={message}
        breakdown={best ? 'Where to hunt' : undefined}
        longForm
        summary={
          message ? (
            <p>{message}</p>
          ) : (
            best && (
              <>
                <p>
                  <strong className="text-(--ink)">{spotName(catalog, best)}</strong> and{' '}
                  {catalog.weapons.get(best.weapon)?.name}: {per100(best.catches)} catches per 100 hunts of mice short
                  of a {target.name} crown.{note && ' ' + note + '.'}
                </p>
                <Metrics
                  items={[
                    [
                      target.name + ' crowns',
                      formatNumber(targetTotal.earned) + ' of ' + formatNumber(targetTotal.earned + targetTotal.short),
                    ],
                    ['Mice short', formatNumber(targetTotal.short)],
                    ['Catches left', formatNumber(targetTotal.catchesLeft)],
                  ]}
                />
              </>
            )
          )
        }
      >
        <form className="space-y-5" aria-label="Crown planner" onSubmit={(event) => event.preventDefault()}>
          <div className="grid items-start gap-5 md:grid-cols-2">
            <fieldset className={clsx(styles.panel, 'space-y-4')}>
              <legend className={styles.legend}>Your catches</legend>
              <label className={labelClasses}>
                Catch counts
                <Textarea
                  rows={8}
                  maxLength={MAX_TEXT}
                  value={entries.catches}
                  spellCheck={false}
                  placeholder={'Glazy Mouse\t96\nAbominable Snow Mouse\t482'}
                  onChange={(event) => change({ catches: event.target.value })}
                />
                <span className={hintClasses}>
                  Paste a King’s Crowns export from MouseHunt Improved, tsitu’s Crown Solver list, or one mouse and
                  count per line.
                </span>
              </label>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.inlineAction}
                  onClick={() => change({ catches: EXAMPLE_CATCHES })}
                >
                  Use example catches
                </button>
              </div>
              <ReadStatus
                text={entries.catches}
                read={parsed.counts.size}
                unknown={parsed.unknown}
                uncounted={parsed.uncounted}
              />
              <div className={labelClasses}>
                <span>Target crown</span>
                <ChoiceGroup
                  label="Target crown"
                  value={entries.target}
                  onChange={(target) => change({ target })}
                  options={CROWNS.map((crown) => ({
                    value: crown.key,
                    label: crown.name + ' (' + formatNumber(crown.catches) + ')',
                  }))}
                />
              </div>
              <Toggle checked={entries.missing} onChange={(missing) => change({ missing })}>
                Count mice missing from my list as 0 catches
              </Toggle>
            </fieldset>

            <fieldset className={clsx(styles.panel, 'space-y-4')}>
              <legend className={styles.legend}>Your trap</legend>
              <GearLoader
                entries={entries}
                onChange={change}
                example={EXAMPLE_GEAR}
                accepts={(setup) => catalog.weapons.has(setup.weapon) && catalog.bases.has(setup.base)}
                fromSetup={(setup) => ({
                  ...savedGear(setup),
                  weapons: weapons.includes(setup.weapon) ? weapons : [...weapons, setup.weapon].slice(-MAX_WEAPONS),
                  charm: setup.charm,
                })}
              />
              <WeaponList
                catalog={catalog}
                weapons={weapons}
                options={weaponOptions}
                owned={owned}
                onChange={(next) => change({ weapons: next })}
              />
              <ItemPicker label="Base" options={bases} value={base} onChange={(value) => change({ base: value })} />
              <ItemPicker
                label="Charm"
                options={charms}
                value={charm}
                onChange={(value) => change({ charm: value })}
                placeholder="No charm"
                clearable
                clearLabel="No charm"
              />
              <RegionalBonusFields entries={entries} location="" powerTypes={powerTypes} onChange={change} />
            </fieldset>
          </div>
          <StartOver
            value={entries}
            empty={sameEntries(entries, EMPTY)}
            onClear={() => reset(EMPTY)}
            onRestore={reset}
          />
        </form>
      </CalculatorWorkspace>

      {best && (
        <div aria-busy={computing}>
          <ClosestCrowns catalog={catalog} closest={closest} gear={deferredGear} />
          <WhereToHunt
            catalog={catalog}
            gear={deferredGear}
            groups={groups}
            sort={entries.sort}
            closed={entries.closed}
            onSort={(sort) => change({ sort })}
            onClosed={(closed) => change({ closed })}
          />
        </div>
      )}
      {hasCatches && <CrownTotals totals={totals} />}
    </>
  );
}

function ReadStatus({
  text,
  read,
  unknown,
  uncounted,
}: {
  text: string;
  read: number;
  unknown: string[];
  uncounted: string[];
}) {
  if (!text.trim()) return null;
  const list = (names: string[]) => {
    const shown = names.slice(0, 5);
    if (names.length > 5) shown.push(formatNumber(names.length - 5) + ' more');
    return new Intl.ListFormat('en').format(shown);
  };
  return (
    <div role="status" className="space-y-1 text-sm text-(--muted)">
      <p>Read catches for {formatCount(read, 'mouse', 'mice')}.</p>
      {unknown.length > 0 && <p>No mouse matches {list(unknown)}.</p>}
      {uncounted.length > 0 && <p>No count for {list(uncounted)}.</p>}
    </div>
  );
}

/** The strongest owned weapon of each power type from Best Setup's item list, by power and then luck. */
function strongestOwned(catalog: Catalog, stored: string | null): string[] {
  if (!stored) return [];
  const items = parseOwned(stored)?.items;
  if (!items) return [];
  const byType = new Map<string, { type: string; power: number; luck: number }>();
  for (const type of items.weapons) {
    const item = catalog.weapons.get(type);
    if (!item?.powerType) continue;
    const current = byType.get(item.powerType);
    if (!current || item.power > current.power || (item.power === current.power && item.luck > current.luck)) {
      byType.set(item.powerType, item);
    }
  }
  return [...byType.values()].map((item) => item.type);
}

function WeaponList({
  catalog,
  weapons,
  options,
  owned,
  onChange,
}: {
  catalog: Catalog;
  weapons: string[];
  options: PickerOption[];
  owned: string[];
  onChange: (weapons: string[]) => void;
}) {
  const full = weapons.length >= MAX_WEAPONS;
  return (
    <div className="space-y-2">
      <ItemPicker
        label="Weapons"
        options={options}
        value=""
        placeholder={full ? `Up to ${MAX_WEAPONS} weapons` : 'Add a weapon'}
        disabled={full}
        onChange={(weapon) => weapon && onChange([...weapons, weapon])}
      />
      <p className={hintClasses}>The best weapon at each spot can change when you switch the sort order.</p>
      {weapons.length > 0 && (
        <ul className="space-y-1">
          {weapons.map((weapon) => {
            const item = catalog.weapons.get(weapon);
            return (
              <li key={weapon} className="flex items-center gap-2 text-sm">
                <GameImage src={itemImageUrl(weapon)} width={28} height={28} className="rounded" />
                <span className="min-w-0 flex-1">{item?.name ?? weapon}</span>
                <button
                  type="button"
                  className={smallButtonClasses}
                  aria-label={'Remove ' + (item?.name ?? weapon)}
                  onClick={() => onChange(weapons.filter((entry) => entry !== weapon))}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {owned.length > 0 && !owned.every((weapon) => weapons.includes(weapon)) && (
        <button
          type="button"
          className={styles.inlineAction}
          onClick={() => onChange([...new Set([...weapons, ...owned])].slice(0, MAX_WEAPONS))}
        >
          Add my strongest weapon of each power type from Best setup
        </button>
      )}
    </div>
  );
}

function spotName(catalog: Catalog, spot: { location: string; stage: string; cheese: string }) {
  return (
    (catalog.locationName.get(spot.location) ?? spot.location) +
    (spot.stage !== '-' ? ', ' + spot.stage : '') +
    ' with ' +
    (catalog.cheeseName.get(spot.cheese) ?? spot.cheese)
  );
}

function estimatorHref(
  gear: CrownGear,
  spot: { location: string; stage: string; cheese: string; weapon: string },
  target?: string,
) {
  const setup = setupFor(gear, { ...spot, stage: pickerStage(spot.stage) }, spot.weapon);
  const params = setupToParams(setup);
  if (target) params.set('target', target);
  return '/catch-rate-estimator?' + params;
}

function MiceList({ catalog, mice }: { catalog: Catalog; mice: RankedSpot['mice'] }) {
  const shown = mice.slice(0, 3);
  const parts: React.ReactNode[] = shown.map(({ type, perHunt }) => (
    <React.Fragment key={type}>
      <Link
        href={mousePath(type)}
        className="underline decoration-zinc-300 underline-offset-2 dark:decoration-zinc-600"
      >
        {catalog.mice.get(type)?.name ?? type}
      </Link>{' '}
      ({per100(perHunt)})
    </React.Fragment>
  ));
  if (mice.length > shown.length) parts.push(formatNumber(mice.length - shown.length) + ' more');
  return (
    <>
      {parts.map((part, i) => (
        <React.Fragment key={i}>
          {i > 0 && (parts.length > 2 ? ', ' : ' ')}
          {i > 0 && i === parts.length - 1 && 'and '}
          {part}
        </React.Fragment>
      ))}
    </>
  );
}

function WhereToHunt({
  catalog,
  gear,
  groups,
  sort,
  closed,
  onSort,
  onClosed,
}: {
  catalog: Catalog;
  gear: CrownGear;
  groups: ReturnType<typeof groupByLocation>;
  sort: CrownSort;
  closed: boolean;
  onSort: (sort: CrownSort) => void;
  onClosed: (closed: boolean) => void;
}) {
  const [shown, setShown] = useState(LOCATIONS_SHOWN);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <label className={labelClasses}>
          Sort by
          <NativeSelect value={sort} onChange={(event) => onSort(event.target.value as CrownSort)}>
            <option value="catches">Most catches toward crowns</option>
            <option value="crowns">Mice closest to a crown first</option>
          </NativeSelect>
        </label>
        <Toggle checked={closed} onChange={onClosed}>
          Include event areas that are closed
        </Toggle>
      </div>
      <p className={clsx(hintClasses, 'mt-2')}>
        Only mice below your target crown count. Samples of at least 100 attractions rank first.
      </p>
      <TableRegion label="Where to hunt" className="mt-4">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Stage and cheese
              </th>
              <th scope="col" className={leftThClasses}>
                Weapon
              </th>
              <th scope="col" className={thClasses}>
                Catches per 100 hunts
              </th>
              <th scope="col" className={leftThClasses}>
                Mice that count
              </th>
            </tr>
          </thead>
          {groups.slice(0, shown).map((group) => {
            const open = expanded.has(group.location);
            const rows = open ? group.spots : group.spots.slice(0, SPOTS_SHOWN);
            const name = catalog.locationName.get(group.location) ?? group.location;
            return (
              <tbody key={group.location} className="divide-y divide-zinc-200 dark:divide-zinc-800">
                <tr className="bg-zinc-50/60 dark:bg-zinc-900/40">
                  <th scope="rowgroup" colSpan={4} className={clsx(firstTdClasses, 'text-left font-semibold')}>
                    {pageId(name) ? (
                      <Link href={'/locations/' + pageId(name)} className="hover:underline">
                        {name}
                      </Link>
                    ) : (
                      name
                    )}
                    {!isOpenNow(name) && <span className="ml-2 font-normal text-(--muted)">(event area, closed)</span>}
                  </th>
                </tr>
                {rows.map((spot) => (
                  <tr key={spot.stage + spot.cheese}>
                    <td className={firstTdClasses}>
                      {spot.stage !== '-' && spot.stage + ', '}
                      {catalog.cheeseName.get(spot.cheese) ?? spot.cheese}
                      <SampleNote sample={spot.sample} />
                    </td>
                    <td className={leftTdClasses}>
                      <Link
                        href={estimatorHref(gear, spot, spot.mice.length === 1 ? spot.mice[0].type : undefined)}
                        className="underline decoration-zinc-300 underline-offset-2 dark:decoration-zinc-600"
                      >
                        {catalog.weapons.get(spot.weapon)?.name ?? spot.weapon}
                      </Link>
                    </td>
                    <td className={tdClasses}>{per100(spot.catches)}</td>
                    <td className={clsx(leftTdClasses, 'min-w-64')}>
                      <MiceList catalog={catalog} mice={spot.mice} />
                    </td>
                  </tr>
                ))}
                {group.spots.length > SPOTS_SHOWN && (
                  <tr>
                    <td colSpan={4} className={firstTdClasses}>
                      <button
                        type="button"
                        className={styles.inlineAction}
                        aria-expanded={open}
                        onClick={() =>
                          setExpanded((current) => {
                            const next = new Set(current);
                            if (open) next.delete(group.location);
                            else next.add(group.location);
                            return next;
                          })
                        }
                      >
                        {open
                          ? 'Show fewer at ' + name
                          : 'Show all ' + formatNumber(group.spots.length) + ' at ' + name}
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            );
          })}
        </table>
      </TableRegion>
      {groups.length > shown && (
        <button
          type="button"
          className={clsx(styles.inlineAction, 'mt-3')}
          onClick={() => setShown((current) => current + LOCATIONS_SHOWN)}
        >
          Show {formatNumber(Math.min(LOCATIONS_SHOWN, groups.length - shown))} more locations
        </button>
      )}
    </section>
  );
}

function SampleNote({ sample }: { sample?: number }) {
  const note = attractionNote(sample);
  return note && <span className="cell-sub">{note}</span>;
}

function ClosestCrowns({
  catalog,
  closest,
  gear,
}: {
  catalog: Catalog;
  closest: ReturnType<typeof closestCrowns>;
  gear: CrownGear;
}) {
  const [shown, setShown] = useState(MICE_SHOWN);
  if (!closest.length) return null;
  return (
    <section className="mt-8">
      <h2 id="crown-closest" className={sectionHeadingClasses}>
        Closest to the next crown
      </h2>
      <TableRegion label="Closest to the next crown" className="mt-4">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Mouse
              </th>
              <th scope="col" className={thClasses}>
                Catches
              </th>
              <th scope="col" className={leftThClasses}>
                Next crown
              </th>
              <th scope="col" className={thClasses}>
                Catches left
              </th>
              <th scope="col" className={leftThClasses}>
                Best spot
              </th>
              <th scope="col" className={thClasses}>
                Hunts
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {closest.slice(0, shown).map(({ need, spot, hunts }) => (
              <tr key={need.type}>
                <th scope="row" className={clsx(firstTdClasses, 'text-left font-normal')}>
                  <Link href={mousePath(need.type)} className="flex items-center gap-2 hover:underline">
                    <GameImage src={mouseImageUrl(need.type)} width={28} height={28} className="rounded" />
                    {catalog.mice.get(need.type)?.name ?? need.type}
                  </Link>
                </th>
                <td className={tdClasses}>{formatNumber(need.count)}</td>
                <td className={leftTdClasses}>{need.next.name}</td>
                <td className={tdClasses}>{formatNumber(need.toNext)}</td>
                <td className={leftTdClasses}>
                  {spot ? (
                    <>
                      <Link className="source-link" href={estimatorHref(gear, spot, need.type)}>
                        {spotName(catalog, spot)} ({catalog.weapons.get(spot.weapon)?.name ?? spot.weapon})
                      </Link>
                      <SampleNote sample={spot.sample} />
                    </>
                  ) : (
                    'No data for your trap'
                  )}
                </td>
                <td className={tdClasses}>{Number.isFinite(hunts) ? formatHunts(hunts) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
      {closest.length > shown && (
        <button
          type="button"
          className={clsx(styles.inlineAction, 'mt-3')}
          onClick={() => setShown((current) => current + MICE_SHOWN)}
        >
          Show {formatNumber(Math.min(MICE_SHOWN, closest.length - shown))} more mice
        </button>
      )}
    </section>
  );
}

function CrownTotals({ totals }: { totals: ReturnType<typeof crownTotals> }) {
  return (
    <section className="mt-8" aria-labelledby="crown-totals">
      <h2 id="crown-totals" className={sectionHeadingClasses}>
        Crowns so far
      </h2>
      <TableRegion label="Crowns so far" className="mt-4">
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Crown
              </th>
              <th scope="col" className={thClasses}>
                Mice with it
              </th>
              <th scope="col" className={thClasses}>
                Mice short
              </th>
              <th scope="col" className={thClasses}>
                Catches left
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {totals.map(({ crown, earned, short, catchesLeft }) => (
              <tr key={crown.key}>
                <th scope="row" className={clsx(firstTdClasses, 'text-left font-normal')}>
                  {crown.name} ({formatNumber(crown.catches)} catches)
                </th>
                <td className={tdClasses}>{formatNumber(earned)}</td>
                <td className={tdClasses}>{formatNumber(short)}</td>
                <td className={tdClasses}>{formatNumber(catchesLeft)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}
