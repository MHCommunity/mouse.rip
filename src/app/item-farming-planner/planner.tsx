'use client';

import clsx from 'clsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { Announce } from '@/components/announce';
import { GameImage } from '@/components/game-image';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { LoadFailed } from '@/components/load-failed';
import { HEADLINE_PANEL } from '@/components/panel';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import { CampImport } from '@/components/field-guide/camp-import';
import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { CatchRateBadge, Metrics } from '@/components/field-guide/calculator';
import { SavedPicker } from '@/components/field-guide/saved-setups';
import { StartOver } from '@/components/field-guide/start-over';
import { TrapStats } from '@/components/trap-stat';
import { Bonuses } from '@/app/catch-rate-estimator/bonuses';
import { ManualTrap } from '@/app/catch-rate-estimator/manual';
import {
  CatalogStatus,
  ExtrasCard,
  JumpToResults,
  NumberField,
  Toggle,
  cardClasses,
  hintClasses,
  useCatchRateCatalog,
  useItemOptions,
} from '@/app/catch-rate-estimator/fields';
import styles from '@/app/catch-rate-estimator/setup.module.css';
import type { Catalog } from '@/lib/catch-rate/data';
import { trapStats, type Extras, type Setup } from '@/lib/catch-rate/engine';
import {
  BONUS_LIMITS,
  EMPTY_SETUP,
  ESTIMATOR_STORAGE_KEY,
  hasTrap,
  manualTotals,
  setupFromParams,
} from '@/lib/catch-rate/options';
import { useSaved, useSavedQuery } from '@/lib/catch-rate/saved';
import { percent } from '@/lib/catch-rate/share';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { itemAbbreviations } from '@/lib/item-abbreviations';
import {
  DEFAULT_QUANTITY,
  EMPTY_PLANNER,
  MAX_QUANTITY,
  PLANNER_STORAGE_KEY,
  TRAP_PARAMS,
  formatPerHunt,
  plannerFromParams,
  plannerToParams,
  bestPerLocation,
  rankSpots,
  trapOnly,
  type FarmingData,
  type OtherSources,
  type PlannerState,
  type Spot,
} from '@/lib/item-farming-plan';
import { formatCount, formatNumber } from '@/utils';

/** Spots listed before "Show all". */
const SHOWN = 15;

export interface PlannerItem {
  type: string;
  name: string;
}

/** The item's page slug, which the address and the drop data use. */
const slugFor = (item: PlannerItem) => item.type.replaceAll('_', '-');

/**
 * A link with a trap in it wins. A link with only an item, such as an item page's, keeps the hunter's own trap: the
 * planner's saved one, or else the trap from their last estimate.
 */
export function ItemFarmingPlannerFromUrl({ items }: { items: PlannerItem[] }) {
  const params = useSearchParams();
  const stored = useSaved(PLANNER_STORAGE_KEY);
  const estimate = useSaved(ESTIMATOR_STORAGE_KEY);
  const ready = stored !== null && estimate !== null;
  const link = new URLSearchParams(params.toString());
  let initial = EMPTY_PLANNER;
  if (TRAP_PARAMS.some((param) => link.has(param))) initial = plannerFromParams(link);
  else if (ready) {
    const saved = stored ? plannerFromParams(new URLSearchParams(stored)) : undefined;
    const trap = saved?.trap ?? trapOnly(setupFromParams(new URLSearchParams(estimate ?? '')));
    const linked = link.has('item') ? plannerFromParams(link) : undefined;
    initial = { ...EMPTY_PLANNER, ...saved, ...linked, trap };
  } else if (link.has('item')) initial = plannerFromParams(link);
  // The planner takes its state once, so it mounts again when the saved one arrives.
  return <ItemFarmingPlanner key={ready ? 'ready' : 'server'} items={items} initial={initial} syncUrl={ready} />;
}

function knownGear(catalog: Catalog, trap: Setup): Setup {
  if (trap.manual) return trap;
  const weapon = catalog.weapons.has(trap.weapon) ? trap.weapon : '';
  const base = catalog.bases.has(trap.base) ? trap.base : '';
  const charm = catalog.charms.has(trap.charm) ? trap.charm : '';
  return weapon === trap.weapon && base === trap.base && charm === trap.charm ? trap : { ...trap, weapon, base, charm };
}

const itemData = new Map<string, Promise<FarmingData>>();

function loadItem(slug: string): Promise<FarmingData> {
  let promise = itemData.get(slug);
  if (!promise) {
    promise = fetch('/item-farming-planner/data/' + encodeURIComponent(slug)).then(async (response) => {
      if (!response.ok) throw new Error(`Couldn't load ${slug}: ${response.status}`);
      const data: FarmingData = await response.json();
      if (!Array.isArray(data?.drops)) throw new Error(`Unexpected data for ${slug}`);
      return data;
    });
    // A failed load isn't kept, so trying again fetches it again.
    promise.catch(() => itemData.delete(slug));
    itemData.set(slug, promise);
  }
  return promise;
}

function useItemData(slug: string) {
  const [state, setState] = useState<{ slug: string; data?: FarmingData; failed?: boolean }>({ slug: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!slug) return;
    let current = true;
    loadItem(slug).then(
      (data) => current && setState({ slug, data }),
      () => current && setState({ slug, failed: true }),
    );
    return () => {
      current = false;
    };
  }, [slug, attempt]);
  const matches = state.slug === slug;
  return {
    data: matches ? state.data : undefined,
    failed: matches && Boolean(state.failed),
    retry: () => {
      setState({ slug: '' });
      setAttempt((n) => n + 1);
    },
  };
}

export function ItemFarmingPlanner({
  items,
  initial = EMPTY_PLANNER,
  syncUrl,
}: {
  items: PlannerItem[];
  initial?: PlannerState;
  syncUrl: boolean;
}) {
  const { data: catalog, failed, retry } = useCatchRateCatalog();
  const known = useMemo(() => new Set(items.map(slugFor)), [items]);
  const [state, setState] = useState(initial);
  // A link can name an item that no longer drops anywhere with data, or one mistyped.
  const unknownItem = state.item && items.length && !known.has(state.item) ? state.item : '';
  // Gear the data doesn't have, from an old or mistyped link, is left out the way the estimator leaves it out.
  const trap = catalog ? knownGear(catalog, state.trap) : state.trap;
  const shown = { ...state, item: unknownItem ? '' : state.item, trap };
  useSavedQuery(PLANNER_STORAGE_KEY, plannerToParams(shown).toString(), syncUrl);
  if (!catalog) return <CatalogStatus failed={failed} retry={retry} />;
  return (
    <PlannerForm
      catalog={catalog}
      items={items}
      state={shown}
      unknownItem={Boolean(unknownItem)}
      onChange={(next) => setState(next)}
    />
  );
}

function PlannerForm({
  catalog,
  items,
  state,
  unknownItem,
  onChange,
}: {
  catalog: Catalog;
  items: PlannerItem[];
  state: PlannerState;
  unknownItem: boolean;
  onChange: (state: PlannerState) => void;
}) {
  const { trap } = state;
  const options = useItemOptions(catalog, trap);
  const itemOptions = useMemo<PickerOption[]>(
    () =>
      items.map((item) => ({
        value: slugFor(item),
        name: item.name,
        image: itemImageUrl(item.type),
        aliases: itemAbbreviations(item.type, item.name).terms.join(' '),
      })),
    [items],
  );
  const item = items.find((entry) => slugFor(entry) === state.item);
  const { data, failed, retry } = useItemData(state.item);
  const setTrap = (next: Setup) => onChange({ ...state, trap: trapOnly(next) });
  const setExtra = <K extends keyof Extras>(key: K, value: Extras[K]) =>
    setTrap({ ...trap, extras: { ...trap.extras, [key]: value } });
  const choose = (changes: Partial<Setup>) => setTrap({ ...trap, ...changes });
  const ready = hasTrap(trap);
  const spots = useMemo(
    () =>
      data && ready
        ? rankSpots(catalog, trap, data, { quantity: state.quantity, otherCharms: state.otherCharms })
        : undefined,
    [catalog, data, ready, trap, state.quantity, state.otherCharms],
  );
  const stats = ready ? trapStats(trap, catalog) : undefined;
  const powerType = stats?.powerType ?? catalog.weapons.get(trap.weapon)?.powerType;

  // What "Enter stats" had before switching back to gear, and the gear before switching to stats.
  const gear = useRef<Setup>(EMPTY_SETUP);
  const totals = useRef<Setup['manual']>(undefined);
  const changeMode = (mode: string) => {
    if ((mode === 'manual') === !!trap.manual) return;
    if (mode === 'manual') {
      gear.current = trap;
      setTrap({ ...EMPTY_SETUP, manual: totals.current ?? (stats ? manualTotals(stats) : { powerType: '' }) });
    } else {
      totals.current = trap.manual;
      setTrap({ ...gear.current, manual: undefined });
    }
  };
  const loadSetup = (next: Setup) => {
    gear.current = EMPTY_SETUP;
    totals.current = undefined;
    setTrap(next);
  };
  const lastEstimate = useSaved(ESTIMATOR_STORAGE_KEY);
  const recent = useMemo(() => {
    if (!lastEstimate) return;
    const saved = setupFromParams(new URLSearchParams(lastEstimate));
    const location = catalog.locationName.get(saved.location);
    if (location && hasTrap(saved)) return { setup: saved, location };
  }, [catalog, lastEstimate]);
  const empty = plannerToParams(state).size === 0;
  const best = spots?.[0];

  return (
    <div className={styles.layout}>
      <form
        id="setup"
        tabIndex={-1}
        className="min-w-0 scroll-mt-4 space-y-4"
        aria-label="What to farm and your trap"
        onSubmit={(event) => event.preventDefault()}
      >
        {unknownItem && (
          <p role="alert" className="text-sm text-zinc-700 dark:text-zinc-300">
            The planner has no drop records for the item in this link, so it was left out. Choose again below.
          </p>
        )}
        <fieldset className={clsx(cardClasses, 'space-y-4')}>
          <legend className="sr-only">What to farm</legend>
          <ItemPicker
            label="Item"
            options={itemOptions}
            value={state.item}
            onChange={(slug) => onChange({ ...state, item: slug })}
            placeholder="Pick an item"
          />
          <NumberField
            label="How many you need"
            value={state.quantity}
            min={1}
            max={MAX_QUANTITY}
            onChange={(quantity) => onChange({ ...state, quantity: quantity ?? DEFAULT_QUANTITY })}
          />
        </fieldset>
        <CampImport catalog={catalog} onApply={loadSetup} />
        <SavedPicker onPick={loadSetup} recent={recent} />
        <fieldset className={clsx(cardClasses, 'space-y-4')}>
          <legend className="sr-only">Your trap</legend>
          <ChoiceGroup
            label="Trap input"
            options={[
              { value: 'gear', label: 'Choose gear' },
              { value: 'manual', label: 'Enter stats' },
            ]}
            value={trap.manual ? 'manual' : 'gear'}
            onChange={changeMode}
          />
          {trap.manual ? (
            <ManualTrap totals={trap.manual} onChange={(manual) => setTrap({ ...trap, manual })} />
          ) : (
            <>
              <ItemPicker
                label="Weapon"
                options={options.weapons}
                value={trap.weapon}
                onChange={(weapon) => choose({ weapon })}
              />
              <ItemPicker
                label="Base"
                options={options.bases}
                value={trap.base}
                onChange={(base) => choose({ base })}
              />
              <ItemPicker
                label="Charm"
                options={options.charms}
                value={trap.charm}
                onChange={(charm) => choose({ charm })}
                placeholder="No charm"
                clearable
                clearLabel="No charm"
              />
              <Toggle checked={state.otherCharms} onChange={(otherCharms) => onChange({ ...state, otherCharms })}>
                Include spots that need a different charm
              </Toggle>
            </>
          )}
        </fieldset>
        <ExtrasCard setup={trap} onExtra={setExtra} />
        {!trap.manual && (
          <>
            <div className={cardClasses}>
              <Bonuses setup={trap} onChange={setTrap} powerTypes={powerType ? [powerType] : undefined} />
            </div>
            <OtherBonuses trap={trap} onChange={setTrap} />
          </>
        )}
        <StartOver
          value={state}
          empty={empty}
          onClear={() => {
            gear.current = EMPTY_SETUP;
            totals.current = undefined;
            onChange(EMPTY_PLANNER);
          }}
          onRestore={onChange}
        />
        {best && <JumpToResults target="results" label={formatPerHunt(best.perHunt) + ' per hunt'} />}
      </form>

      <section
        id="results"
        tabIndex={-1}
        aria-labelledby="results-heading"
        className={clsx('min-w-0 scroll-mt-4 space-y-4', !state.item && 'max-lg:-order-1')}
      >
        <h2 id="results-heading" className={item ? 'flex items-center gap-2 section-title' : 'sr-only'}>
          {item ? (
            <>
              <GameImage src={itemImageUrl(item.type)} width={32} height={32} className="size-8 object-contain" />
              Where to farm {item.name}
            </>
          ) : (
            'Where to farm'
          )}
        </h2>
        <Announce>
          {best
            ? `Best spot ${best.locationName}, ${formatPerHunt(best.perHunt)} a hunt, ${formatCount(best.hunts, 'hunt')} for ${formatNumber(state.quantity)}.`
            : spots
              ? 'No hunting spot drops this item with your trap.'
              : ''}
        </Announce>
        <Results
          item={item}
          quantity={state.quantity}
          ready={ready}
          manual={Boolean(trap.manual)}
          spots={spots}
          loading={Boolean(state.item) && !data && !failed}
          failed={failed}
          retry={retry}
          stats={stats}
        />
        {data && item && <OtherWays item={item} others={data.others} />}
      </section>
    </div>
  );
}

/** Power and luck from auras, events, and anything else the gear doesn't include. */
function OtherBonuses({ trap, onChange }: { trap: Setup; onChange: (trap: Setup) => void }) {
  const [open, setOpen] = useState(Boolean(trap.bonusPower || trap.bonusLuck));
  return (
    <details className={clsx(cardClasses, 'group')} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer text-sm font-medium text-zinc-950 marker:text-zinc-400 dark:text-white">
        Other bonuses
      </summary>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <NumberField
          fractional
          label="Power bonus %"
          value={trap.bonusPower || undefined}
          min={BONUS_LIMITS.power.min}
          max={BONUS_LIMITS.power.max}
          onChange={(value) => onChange({ ...trap, bonusPower: value ?? 0 })}
        />
        <NumberField
          fractional
          label="Luck"
          value={trap.bonusLuck || undefined}
          min={BONUS_LIMITS.luck.min}
          max={BONUS_LIMITS.luck.max}
          onChange={(value) => onChange({ ...trap, bonusLuck: value ?? 0 })}
        />
      </div>
    </details>
  );
}

function formatHunts(value: number): string {
  return Number.isFinite(value) ? formatNumber(value) : 'Never';
}

function placeName(spot: Spot): string {
  return spot.stage && spot.stage !== '-' ? spot.locationName + ', ' + spot.stage : spot.locationName;
}

function Prompt({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
      <p className="text-base font-medium text-zinc-900 dark:text-white">{children}</p>
    </div>
  );
}

export function Results({
  item,
  quantity,
  ready,
  manual,
  spots,
  loading,
  failed,
  retry,
  stats,
}: {
  item?: PlannerItem;
  quantity: number;
  ready: boolean;
  manual: boolean;
  spots?: Spot[];
  loading: boolean;
  failed: boolean;
  retry: () => void;
  stats?: ReturnType<typeof trapStats>;
}) {
  const [all, setAll] = useState(false);
  const [view, setView] = useState<'location' | 'every'>('location');
  if (!item) return <Prompt>Pick an item and your trap to see where to farm it.</Prompt>;
  if (failed)
    return (
      <LoadFailed className={cardClasses} retry={retry}>
        The drop records for {item.name} didn't load.
      </LoadFailed>
    );
  if (!ready)
    return (
      <Prompt>
        {manual
          ? 'Enter your power type, power, and luck to rank where to farm ' + item.name + '.'
          : 'Pick a weapon and base to rank where to farm ' + item.name + '.'}
      </Prompt>
    );
  if (loading || !spots)
    return (
      <div
        role="status"
        aria-label="Loading"
        className="h-64 animate-pulse rounded-(--radius-panel) bg-muted motion-reduce:animate-none"
      />
    );
  if (!spots.length)
    return (
      <Prompt>
        No hunting spot with attraction data drops {item.name} with this trap. Try a trap with another power type.
      </Prompt>
    );
  const best = spots[0];
  const rows = view === 'location' ? bestPerLocation(spots) : spots.map((spot) => ({ spot, others: 0 }));
  const list = all ? rows : rows.slice(0, SHOWN);
  return (
    <div className="space-y-4">
      <div className={styles.summary}>
        <Metrics
          items={[
            ['Best drops per hunt', formatPerHunt(best.perHunt)],
            ['Hunts for ' + formatNumber(quantity), formatHunts(best.hunts)],
            ['Cheese for ' + formatNumber(quantity), formatHunts(best.cheesePieces)],
          ]}
        />
        {stats && <TrapStats trap={stats} />}
      </div>
      <ChoiceGroup
        label="Show"
        options={[
          { value: 'location', label: 'Best per location' },
          { value: 'every', label: 'Every spot' },
        ]}
        value={view}
        onChange={setView}
      />
      <div className={`overflow-x-auto ${HEADLINE_PANEL}`}>
        <table className="w-full text-sm">
          <caption className="sr-only">Where to farm {item.name}, most drops per hunt first</caption>
          <thead className="text-left text-xs text-zinc-600 dark:text-zinc-400">
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              <th scope="col" className="px-3 py-2.5 font-medium sm:pl-4">
                Spot
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Per hunt
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Hunts for {formatNumber(quantity)}
              </th>
              <th scope="col" className="hidden px-3 py-2.5 text-right font-medium sm:table-cell sm:pr-4">
                Cheese for {formatNumber(quantity)}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {list.map(({ spot, others }) => (
              <SpotRow
                key={[spot.location, spot.stage, spot.cheese, spot.charm].join('|')}
                spot={spot}
                others={others}
              />
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > SHOWN && (
        <button
          type="button"
          className="tap-area text-sm font-semibold text-(--plum) underline underline-offset-4"
          onClick={() => setAll(!all)}
        >
          {all
            ? 'Show the first ' + SHOWN
            : 'Show all ' + formatCount(rows.length, view === 'location' ? 'location' : 'spot')}
        </button>
      )}
      <p className={hintClasses}>
        Drop rates are per catch, across every stage and cheese. A mouse found in several locations has one drop rate
        for all of them unless the location records its own.
      </p>
    </div>
  );
}

function SpotRow({ spot, others }: { spot: Spot; others: number }) {
  const top = spot.mice[0];
  const warnings = [
    spot.fewHunts && `attraction from ${formatCount(spot.sample, 'hunt')}`,
    spot.fewCatches && `drop rate from ${formatCount(spot.dropCatches, 'catch', 'catches')}`,
  ].filter(Boolean);
  return (
    <tr>
      <td className="px-3 py-2.5 align-top sm:pl-4">
        <span className="block font-medium text-zinc-900 dark:text-zinc-100">{placeName(spot)}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300">
          <GameImage src={itemImageUrl(spot.cheese)} width={18} height={18} className="size-4.5 object-contain" />
          {spot.cheeseName}
          {spot.charm && (
            <>
              ,
              <GameImage src={itemImageUrl(spot.charm)} width={18} height={18} className="size-4.5 object-contain" />
              {spot.charmName}
            </>
          )}
        </span>
        {top && (
          <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            <GameImage
              src={mouseImageUrl(top.type)}
              width={18}
              height={18}
              className="size-4.5 bg-white object-contain"
            />
            <span>
              {spot.mice.length > 1 ? 'Mostly ' : ''}
              <Link className="source-link" href={'/mice/' + top.type.replaceAll('_', '-')}>
                {top.name}
              </Link>
              : {percent(top.attraction * 100)} attraction, <CatchRateBadge rate={top.catchRate} /> catch rate,{' '}
              {percent(top.chance * 100)} drop chance
              {top.quantity > 1.005 ? `, ${formatPerHunt(top.quantity)} a drop` : ''}
              {spot.mice.length > 1 && `, and ${formatCount(spot.mice.length - 1, 'other mouse', 'other mice')}`}
            </span>
          </span>
        )}
        <span className="mt-1 block text-xs text-zinc-600 sm:hidden dark:text-zinc-400">
          {formatHunts(spot.cheesePieces)} cheese
        </span>
        {warnings.length > 0 && (
          <span className="mt-1 block text-xs font-medium text-amber-800 dark:text-amber-300">
            {warnings.join(', ').replace(/^./, (letter) => letter.toUpperCase())}, small sample
          </span>
        )}
        {others > 0 && (
          <span className="mt-1 block text-xs text-zinc-600 dark:text-zinc-400">
            {formatCount(others, 'other stage, cheese, or charm', 'other stages, cheeses, or charms')} here
          </span>
        )}
        {spot.closed && <span className="mt-1 block text-xs text-zinc-600 dark:text-zinc-400">Event area, closed</span>}
        <Link className="mt-1 inline-block text-xs font-semibold text-(--plum) underline" href={spot.href}>
          Catch rates in the estimator
        </Link>
      </td>
      <td className="px-3 py-2.5 text-right align-top font-semibold text-zinc-950 tabular-nums dark:text-white">
        {formatPerHunt(spot.perHunt)}
      </td>
      <td className="px-3 py-2.5 text-right align-top text-zinc-700 tabular-nums dark:text-zinc-300">
        {formatHunts(spot.hunts)}
      </td>
      <td className="hidden px-3 py-2.5 text-right align-top text-zinc-700 tabular-nums sm:table-cell sm:pr-4 dark:text-zinc-300">
        {formatHunts(spot.cheesePieces)}
      </td>
    </tr>
  );
}

/** The first few names, and how many more. */
function firstFew<T>(rows: T[], limit: number, render: (row: T) => React.ReactNode) {
  const shown = rows.slice(0, limit);
  return (
    <>
      {shown.map((row, index) => (
        <React.Fragment key={index}>
          {index > 0 &&
            (index === shown.length - 1 && rows.length <= limit ? (shown.length > 2 ? ', and ' : ' and ') : ', ')}
          {render(row)}
        </React.Fragment>
      ))}
      {rows.length > limit && <>, and {formatNumber(rows.length - limit)} more</>}
    </>
  );
}

export function OtherWays({ item, others }: { item: PlannerItem; others: OtherSources }) {
  const lines: React.ReactNode[] = [];
  if (others.tradable)
    lines.push(
      <>
        It’s tradable, so you can also buy it on the{' '}
        <Link className="source-link" href={'/items/' + slugFor(item) + '#marketplace'}>
          Marketplace
        </Link>
        .
      </>,
    );
  for (const group of others.shops.slice(0, 3)) {
    lines.push(
      <>
        Sold at{' '}
        {firstFew(group.shops, 3, (shop) =>
          shop.href ? (
            <a className="source-link" href={shop.href + '#shop-' + item.type}>
              {shop.name}
            </a>
          ) : (
            <>
              {shop.name}
              {shop.note && ` (${shop.note})`}
            </>
          ),
        )}{' '}
        for {group.price}
        {group.requires && <> (requires {group.requires})</>}.
      </>,
    );
  }
  for (const recipe of others.recipes.slice(0, 3))
    lines.push(
      <>
        Craft it with{' '}
        <Link className="source-link" href={'/reference/crafting?item=' + recipe.type}>
          {recipe.name}
        </Link>
        : {recipe.ingredients}.
      </>,
    );
  for (const potion of others.potions.slice(0, 2))
    lines.push(
      <>
        Convert with a potion: {potion.text} ({potion.title} and up).
      </>,
    );
  if (others.smashedFrom.length)
    lines.push(
      <>
        Smash{' '}
        {firstFew(others.smashedFrom, 3, (part) => (
          <Link className="source-link" href={'/items/' + part.slug}>
            {part.name}
          </Link>
        ))}{' '}
        with the Hunter’s Hammer.
      </>,
    );
  if (others.convertibles.length)
    lines.push(
      <>
        Found in{' '}
        {firstFew(others.convertibles, 3, (source) =>
          source.slug ? (
            <Link className="source-link" href={'/items/' + source.slug}>
              {source.name}
            </Link>
          ) : (
            source.name
          ),
        )}
        .
      </>,
    );
  if (others.storePacks)
    lines.push(<>In {formatCount(others.storePacks, 'MouseHunt Store offer')}, including past ones.</>);
  if (!lines.length) return null;
  return (
    <section aria-labelledby="other-ways" className={clsx(cardClasses, 'text-sm/6')}>
      <SectionHeading id="other-ways">Other ways to get it</SectionHeading>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
      <Link
        className="mt-3 inline-block font-semibold text-(--plum) underline"
        href={'/items/' + slugFor(item) + '#obtain'}
      >
        Every source on the {item.name} page
      </Link>
    </section>
  );
}
