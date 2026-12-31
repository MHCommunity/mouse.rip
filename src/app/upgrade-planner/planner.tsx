'use client';
import clsx from 'clsx';
import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { GameImage } from '@/components/game-image';
import { ItemPicker } from '@/components/item-picker';
import { PowerTypeName } from '@/components/power-type';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import { Textarea } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { InventoryFile } from '@/components/field-guide/inventory-file';
import actions from '@/components/field-guide/actions.module.css';
import {
  ITEM_PARAMS,
  NO_ITEMS,
  isEmpty,
  ownedFromParams,
  ownedToStorage,
  parseOwned,
} from '@/lib/catch-rate/best-setup-link';
import type { OwnedItems } from '@/lib/catch-rate/camp';
import type { Catalog } from '@/lib/catch-rate/data';
import { EMPTY_SETUP, applyChanges, cheeseType, overlayOnSaved, setupToParams } from '@/lib/catch-rate/options';
import { readSaved, useBrowserValue, useSaved, useSavedQuery, writeSaved } from '@/lib/catch-rate/saved';
import { percent } from '@/lib/catch-rate/share';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import { powerTypeLabel } from '@/lib/power-types';
import type { UpgradeCatalog } from '@/lib/upgrade-catalog';
import { MAX_GEAR_TEXT, readGearText } from '@/lib/upgrade-gear-import';
import {
  MAX_GOLD,
  gainOf,
  latestLocation,
  nextLocation,
  pickForType,
  plan,
  plannerSettingsFromParams,
  plannerSettingsToParams,
  rankUpgrades,
  setupAt,
  type Blocked,
  type Change,
  type Cost,
  type Plan,
  type PlannerSettings,
  type SortBy,
  type Upgrade,
} from '@/lib/upgrade-planner';
import { formatCount, formatNumber } from '@/utils';

import {
  CatalogStatus,
  NumberField,
  Toggle,
  WhereFields,
  cardClasses,
  hintClasses,
  labelClasses,
  useCatchRateCatalog,
  useItemOptions,
} from '../catch-rate-estimator/fields';
import styles from '../catch-rate-estimator/setup.module.css';

const SETTINGS_KEY = 'mouse.rip:upgrade-planner';
/** Best Setup's list of owned items. The two tools share it, so gear entered in one is there in the other. */
const OWNED_KEY = 'mouse.rip:owned-items';
const SHOWN = 8;

/** The trap progression guide's order, which starts with the power types a new hunter needs first. */
const TYPE_ORDER = ['physical', 'tactical', 'shadow', 'hydro', 'arcane', 'forgotten', 'draconic', 'rift', 'law'];

const orList = new Intl.ListFormat('en', { type: 'disjunction' });
const andList = new Intl.ListFormat('en');

/** A shared link wins; without one, pick up where this device left off. */
export function UpgradePlannerFromUrl({ data }: { data: UpgradeCatalog }) {
  const params = useSearchParams();
  const stored = useSaved(SETTINGS_KEY);
  const storedOwned = useSaved(OWNED_KEY);
  const ready = stored !== null && storedOwned !== null;
  const link = new URLSearchParams(params.toString());
  // A link that names only a place, such as a location page's, keeps the hunter's saved rank and gold.
  const initial = plannerSettingsFromParams(
    link.has('location')
      ? overlayOnSaved(stored ?? '', link)
      : link.has('rank')
        ? link
        : new URLSearchParams(stored ?? ''),
  );
  // MouseHunt Improved sends a gear list in the address's fragment, as it does for Best Setup.
  const hash = useBrowserValue(() => window.location.hash) ?? '';
  const linkedItems = ownedFromParams(new URLSearchParams(hash.slice(1))) ?? ownedFromParams(link);
  const saved = ready ? parseOwned(storedOwned) : null;
  return (
    <UpgradePlanner
      key={ready ? 'ready' : 'server'}
      data={data}
      initial={initial}
      linkedItems={linkedItems}
      saved={saved}
      ready={ready}
    />
  );
}

export function UpgradePlanner({
  data,
  initial,
  linkedItems,
  saved,
  ready,
}: {
  data: UpgradeCatalog;
  initial?: PlannerSettings;
  linkedItems?: OwnedItems | null;
  saved?: ReturnType<typeof parseOwned>;
  ready: boolean;
}) {
  const { data: catalog, failed, retry } = useCatchRateCatalog();
  const [opening] = useState({ initial, linkedItems, saved });
  useEffect(() => {
    if (!ready) return;
    // The gear list is saved on the device. Take it out of the address so a shared link doesn't carry it.
    const url = new URL(window.location.href);
    const fragment = new URLSearchParams(url.hash.slice(1));
    if (ITEM_PARAMS.some((param) => fragment.has(param))) url.hash = '';
    for (const param of ITEM_PARAMS) url.searchParams.delete(param);
    if (url.href !== window.location.href) window.history.replaceState(null, '', url);
  }, [ready]);
  if (!catalog || !ready) return <CatalogStatus failed={failed} retry={retry} />;
  return (
    <LoadedPlanner
      catalog={catalog}
      data={data}
      initial={opening.initial}
      linked={opening.linkedItems ?? undefined}
      saved={opening.saved ?? undefined}
    />
  );
}

export function LoadedPlanner({
  catalog,
  data,
  initial,
  linked,
  saved,
}: {
  catalog: Catalog;
  data: UpgradeCatalog;
  initial?: PlannerSettings;
  linked?: OwnedItems;
  saved?: NonNullable<ReturnType<typeof parseOwned>>;
}) {
  const [settings, setSettings] = useState<PlannerSettings>(
    initial ?? plannerSettingsFromParams(new URLSearchParams()),
  );
  const [items, setItems] = useState<OwnedItems>(linked ?? saved?.items ?? NO_ITEMS);
  const [imported, setImported] = useState(Boolean(linked));
  useEffect(() => {
    if (isEmpty(items) && !readSaved(OWNED_KEY)) return;
    // Keep Best Setup's choice between searching every item and only the hunter's own.
    writeSaved(OWNED_KEY, ownedToStorage(items, saved?.mineOnly ?? true));
  }, [items, saved]);

  const rank = data.ranks.find((entry) => entry.id === settings.rank);
  // Without a location chosen, compare where the hunter's rank last took them.
  const setup = useMemo(() => {
    const location =
      settings.setup.location && catalog.locationName.has(settings.setup.location)
        ? settings.setup.location
        : rank && latestLocation(data, rank.order);
    return location ? applyChanges(catalog, { ...settings.setup, location }, {}) : settings.setup;
  }, [catalog, data, rank, settings.setup]);
  useSavedQuery(SETTINGS_KEY, plannerSettingsToParams({ ...settings, setup }).toString());

  const next = useMemo(() => rank && nextLocation(data, rank.order), [data, rank]);
  const input = useMemo(
    () =>
      rank && setup.location
        ? {
            rank: rank.order,
            gold: settings.gold,
            owned: items,
            setup,
            next: next ? setupAt(catalog, next.id, setup.goldenShield) : undefined,
          }
        : undefined,
    [rank, setup, settings.gold, items, next, catalog],
  );
  // Comparing every item takes a moment on a phone. Typing stays quick and the results catch up.
  const wanted = useDeferredValue(input);
  const result = useMemo(() => wanted && plan(catalog, data, wanted), [catalog, data, wanted]);
  const update = (changes: Partial<PlannerSettings>) => setSettings({ ...settings, ...changes });

  return (
    <div className={styles.layout}>
      <form
        id="setup"
        tabIndex={-1}
        className="min-w-0 scroll-mt-4 space-y-4"
        aria-label="About you"
        onSubmit={(event) => event.preventDefault()}
      >
        <fieldset className={clsx(cardClasses, 'space-y-4')}>
          <legend className="sr-only">Rank and gold</legend>
          <label className={labelClasses}>
            Your rank
            <NativeSelect value={settings.rank} onChange={(event) => update({ rank: event.target.value })}>
              <option value="">Choose your rank</option>
              {data.ranks.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <NumberField
            label="Gold to spend"
            placeholder="Any amount"
            value={settings.gold}
            min={0}
            max={MAX_GOLD}
            onChange={(gold) => update({ gold })}
          />
        </fieldset>
        <GearCard
          catalog={catalog}
          items={items}
          imported={imported}
          onItems={(next) => {
            setImported(false);
            setItems(next);
          }}
        />
        <WhereFields catalog={catalog} setup={setup} onChange={(next) => update({ setup: next })} />
        <div className={clsx(cardClasses, 'space-y-2')}>
          <Toggle
            checked={setup.goldenShield}
            onChange={(goldenShield) => update({ setup: { ...setup, goldenShield } })}
          >
            Golden Shield active
          </Toggle>
          <p className={hintClasses}>Catch rates assume no charm.</p>
        </div>
      </form>
      <section id="results" tabIndex={-1} aria-label="What to buy" className="min-w-0 scroll-mt-4 space-y-8">
        {!rank ? (
          <Empty title="Choose your rank">The planner lists only what your rank can buy.</Empty>
        ) : !result ? (
          <Empty title="Choose a location">Pick where you hunt to compare catch rates there.</Empty>
        ) : (
          <div className={clsx('space-y-8', wanted !== input && 'opacity-60 transition-opacity')}>
            <Results
              catalog={catalog}
              data={data}
              result={result}
              items={items}
              settings={settings}
              next={next}
              onSort={(sort) => update({ sort })}
              onOverBudget={(overBudget) => update({ overBudget })}
            />
          </div>
        )}
      </section>
    </div>
  );
}

function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
      <p className="text-base font-medium text-zinc-900 dark:text-white">{title}</p>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{children}</p>
    </div>
  );
}

/** The hunter's gear: imported from MouseHunt Improved, pasted, or picked one at a time. */
function GearCard({
  catalog,
  items,
  imported,
  onItems,
}: {
  catalog: Catalog;
  items: OwnedItems;
  imported: boolean;
  onItems: (items: OwnedItems) => void;
}) {
  const options = useItemOptions(catalog, EMPTY_SETUP);
  const known = (list: string[], map: Map<string, unknown>) => list.filter((type) => map.has(type));
  const weapons = known(items.weapons, catalog.weapons);
  const bases = known(items.bases, catalog.bases);
  const add = (kind: 'weapons' | 'bases', type: string) => {
    if (type && !items[kind].includes(type)) onItems({ ...items, [kind]: [...items[kind], type] });
  };
  const remove = (kind: 'weapons' | 'bases', type: string) =>
    onItems({ ...items, [kind]: items[kind].filter((entry) => entry !== type) });

  return (
    <fieldset className={clsx(cardClasses, 'space-y-4')}>
      <legend className="sr-only">Your gear</legend>
      <div>
        <p className="text-sm font-medium text-zinc-950 dark:text-white">Your gear</p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {weapons.length || bases.length
            ? `You own ${formatCount(weapons.length, 'weapon')} and ${formatCount(bases.length, 'base')}.`
            : 'Add the weapons and bases you own.'}
          {imported ? ' These came from the link you opened.' : ''} Best setup uses the same list.
        </p>
      </div>
      <GearImport catalog={catalog} items={items} onItems={onItems} />
      <ItemPicker
        label="Add a weapon"
        options={options.weapons.filter((option) => !items.weapons.includes(option.value))}
        value=""
        onChange={(type) => add('weapons', type)}
        placeholder="Find a weapon"
      />
      <ItemPicker
        label="Add a base"
        options={options.bases.filter((option) => !items.bases.includes(option.value))}
        value=""
        onChange={(type) => add('bases', type)}
        placeholder="Find a base"
      />
      {(['weapons', 'bases'] as const).map((kind) => {
        const list = kind === 'weapons' ? weapons : bases;
        if (!list.length) return null;
        return (
          <details key={kind} className="text-sm">
            <summary className="cursor-pointer font-semibold text-(--plum)">
              Your {formatCount(list.length, kind.slice(0, -1), kind)}
            </summary>
            <ul className="mt-2 max-h-64 space-y-0.5 overflow-y-auto rounded-xl bg-zinc-50 p-1.5 dark:bg-white/5">
              {list.map((type) => {
                const item = catalog[kind].get(type)!;
                return (
                  <li key={type} className="flex items-center gap-2.5 rounded-lg px-2 py-1">
                    <GameImage
                      src={itemImageUrl(type)}
                      width={24}
                      height={24}
                      className="size-6 shrink-0 rounded object-contain"
                    />
                    <span className="min-w-0 flex-1 wrap-anywhere">{item.name}</span>
                    <button
                      type="button"
                      className="font-medium text-pink-700 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
                      aria-label={'Remove ' + item.name}
                      onClick={() => remove(kind, type)}
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </fieldset>
  );
}

function GearImport({
  catalog,
  items,
  onItems,
}: {
  catalog: Catalog;
  items: OwnedItems;
  onItems: (items: OwnedItems) => void;
}) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [message, setMessage] = useState('');
  const raw = file?.text ?? text;
  const preview = useMemo(() => (raw.trim() ? readGearText(raw, catalog, items) : null), [raw, catalog, items]);
  const finish = (event: React.MouseEvent<HTMLButtonElement>, next: OwnedItems, said: string) => {
    onItems(next);
    setText('');
    setFile(null);
    setMessage(said);
    const details = event.currentTarget.closest('details')!;
    details.open = false;
    details.querySelector('summary')?.focus();
  };
  const complete = preview?.complete;
  return (
    <div className="space-y-1 text-sm">
      <details>
        <summary className="cursor-pointer font-semibold text-(--plum)">Import from MouseHunt Improved</summary>
        <div className={actions.box + ' mt-2 space-y-2'}>
          <p>
            In MouseHunt Improved, open the Kingdom menu, choose Export Data, then Inventory, and export it as JSON or
            CSV. Open the file here or paste what’s in it.
          </p>
          <p>A gear list works too: names or abbreviations, separated by commas or line breaks.</p>
          {file ? (
            <p className="flex flex-wrap items-center gap-2">
              <span className="wrap-anywhere">{file.name}</span>
              <button type="button" className="font-semibold text-(--plum)" onClick={() => setFile(null)}>
                Clear file
              </button>
            </p>
          ) : (
            <>
              <Textarea
                aria-label="Inventory export or gear list"
                rows={3}
                maxLength={MAX_GEAR_TEXT}
                value={text}
                placeholder={'Mouse DeathBot\nStone Base\nAmbush Trap'}
                onChange={(event) => {
                  setText(event.target.value);
                  setMessage('');
                }}
              />
              <InventoryFile onText={(fileText, name) => setFile({ name, text: fileText })} />
            </>
          )}
          {preview && (
            <>
              <p role="status" className="wrap-anywhere text-(--muted)">
                {preview.source === 'inventory'
                  ? `Inventory export with ${formatCount(complete?.weapons.length ?? 0, 'weapon')} and ${formatCount(complete?.bases.length ?? 0, 'base')}.`
                  : preview.added.length
                    ? formatCount(preview.added.length, 'new item') + '.'
                    : 'No new items.'}
                {preview.unknown.length > 0 &&
                  ' Skipped ' +
                    preview.unknown.slice(0, 3).join(', ') +
                    (preview.unknown.length > 3 ? ', and ' + (preview.unknown.length - 3) + ' more.' : '.')}
                {preview.ambiguous.length > 0 &&
                  ' ' +
                    preview.ambiguous.join(', ') +
                    (preview.ambiguous.length === 1 ? ' matches' : ' match') +
                    ' more than one item, so use the full name.'}
              </p>
              <div className={actions.actions}>
                {complete && (complete.weapons.length > 0 || complete.bases.length > 0) && (
                  <button type="button" onClick={(event) => finish(event, complete, 'Gear imported')}>
                    Replace my gear with these
                  </button>
                )}
                {preview.added.length > 0 && (
                  <button type="button" onClick={(event) => finish(event, preview.items, 'Gear added')}>
                    Add {formatCount(preview.added.length, 'item')} to my gear
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </details>
      <p role="status">{message}</p>
    </div>
  );
}

function Results({
  catalog,
  data,
  result,
  items,
  settings,
  next,
  onSort,
  onOverBudget,
}: {
  catalog: Catalog;
  data: UpgradeCatalog;
  result: Plan;
  items: OwnedItems;
  settings: PlannerSettings;
  next?: { id: string; rank: string };
  onSort: (sort: SortBy) => void;
  onOverBudget: (overBudget: boolean) => void;
}) {
  const [shown, setShown] = useState(SHOWN);
  const here = catalog.locationName.get(result.here.setup.location) ?? '';
  const nextName = next ? catalog.locationName.get(next.id) : undefined;
  // In a sentence: "at the Meadow".
  const hereAt = data.articles[result.here.setup.location] ?? here;
  const nextAt = next && nextName ? (data.articles[next.id] ?? nextName) : undefined;
  const ranked = rankUpgrades(result.upgrades, settings.sort);
  const budget = settings.gold !== undefined && !settings.overBudget;
  const gold = budget ? ranked.gold.filter((upgrade) => upgrade.affordable) : ranked.gold;
  const overBudget = ranked.gold.length - gold.length;
  const context = { catalog, data, here, nextName, hereAt, nextAt, setup: result.here.setup };
  const best = result.here.best;

  return (
    <>
      <div className="space-y-2">
        <SectionHeading>Your best setup at {hereAt}</SectionHeading>
        {best ? (
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            {catalog.weapons.get(best.weapon)?.name} and {catalog.bases.get(best.base)?.name}, with{' '}
            {catalog.cheeseName.get(cheeseType(result.here.setup))}: <strong>{percent(best.catchRate * 100)}</strong>{' '}
            catch rate.
            {result.next?.best && nextName && (
              <>
                {' '}
                At {nextAt}, which opens at {next!.rank}: {percent(result.next.best.catchRate * 100)}.
              </>
            )}
          </p>
        ) : (
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            Add a weapon and a base you own to compare catch rates. Until then, each power type below shows the trap
            with the most power for the gold.
          </p>
        )}
      </div>

      {best && (
        <div className="space-y-3">
          <div className={styles.resultHeader}>
            <SectionHeading>Best buys at {hereAt}</SectionHeading>
            <label className="flex items-center gap-2 text-sm">
              Sort by
              <select value={settings.sort} onChange={(event) => onSort(event.target.value as SortBy)}>
                <option value="value">Catch rate for the gold</option>
                <option value="gain">Biggest catch rate gain</option>
              </select>
            </label>
          </div>
          {settings.gold !== undefined && (
            <Toggle checked={settings.overBudget} onChange={onOverBudget}>
              Include gear that costs more than {formatNumber(settings.gold)} gold
            </Toggle>
          )}
          {gold.length ? (
            <>
              <ol className="space-y-2">
                {gold.slice(0, shown).map((upgrade, index) => (
                  <UpgradeRow key={upgrade.option.type} rank={index + 1} upgrade={upgrade} items={items} {...context} />
                ))}
              </ol>
              {gold.length > shown && (
                <button type="button" className={actions.action} onClick={() => setShown(shown + SHOWN)}>
                  Show more ({formatNumber(gold.length - shown)} left)
                </button>
              )}
            </>
          ) : (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {overBudget
                ? `Nothing you can buy with ${formatNumber(settings.gold!)} gold raises your catch rate here. ${formatCount(overBudget, 'item')} would, for more gold.`
                : 'Nothing your rank can buy with gold raises your catch rate here.'}
            </p>
          )}
          {ranked.items.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold text-(--plum)">
                {formatCount(ranked.items.length, 'item')} with no gold cost, traded or crafted from items you collect
              </summary>
              <ol className="mt-3 space-y-2">
                {ranked.items.slice(0, SHOWN).map((upgrade, index) => (
                  <UpgradeRow key={upgrade.option.type} rank={index + 1} upgrade={upgrade} items={items} {...context} />
                ))}
              </ol>
            </details>
          )}
        </div>
      )}

      <div className="space-y-3">
        <SectionHeading>Next upgrade for each power type</SectionHeading>
        <div className="grid gap-3 sm:grid-cols-2">
          {TYPE_ORDER.map((type) => (
            <TypeCard
              key={type}
              kind="weapon"
              powerType={type}
              result={result}
              items={items}
              pathId={type}
              title={powerTypeLabel(type)}
              {...context}
            />
          ))}
          <TypeCard kind="base" result={result} items={items} pathId="standard-bases" title="Bases" {...context} />
        </div>
      </div>
    </>
  );
}

interface Context {
  catalog: Catalog;
  data: UpgradeCatalog;
  /** Location names, by themselves and in a sentence. */
  here: string;
  nextName?: string;
  hereAt: string;
  nextAt?: string;
  setup: Plan['here']['setup'];
}

function Arrow() {
  return (
    <>
      <span aria-hidden="true"> → </span>
      <span className="sr-only"> to </span>
    </>
  );
}

function RateChange({ label, change }: { label: string; change?: Change }) {
  if (!change) return null;
  const gain = gainOf(change);
  return (
    <p>
      {label}: {change.beforePair ? percent(change.before * 100) : 'none'}
      <Arrow />
      <strong className="text-zinc-950 dark:text-white">{percent(change.after * 100)}</strong>
      {gain > 0 ? ` (+${(gain * 100).toFixed(1)})` : change.after <= change.before ? ' (no change)' : ''}
    </p>
  );
}

function rankName(data: UpgradeCatalog, order: number) {
  return data.ranks.find((entry) => entry.order === order)?.name ?? 'a higher rank';
}

function gearName(catalog: Catalog, type: string) {
  return catalog.weapons.get(type)?.name ?? catalog.bases.get(type)?.name ?? type;
}

/** What it costs and where to get it, in sentences. */
function CostLines({ cost, catalog, items }: { cost: Cost; catalog: Catalog; items: OwnedItems }) {
  const { source } = cost;
  const owned = (type: string) => items.weapons.includes(type) || items.bases.includes(type);
  const parts = (list: typeof cost.found) =>
    andList.format(list.map((part) => formatNumber(part.quantity) + ' ' + part.name));
  return (
    <>
      <p>
        {cost.gold > 0 && <strong className="text-zinc-950 dark:text-white">{formatNumber(cost.gold)} gold</strong>}
        {cost.found.length > 0 && (cost.gold > 0 ? <>, plus {parts(cost.found)}</> : parts(cost.found))}
        {cost.bought.length > 0 && <> (includes {parts(cost.bought)}, sold for gold)</>}
      </p>
      {source.kind === 'shop' && cost.places.length > 0 && (
        <p>
          Sold in <Places places={cost.places} />.
        </p>
      )}
      {source.kind === 'craft' && <p>Crafted with the {source.recipe} recipe.</p>}
      {source.needs.length > 0 && (
        <p>
          Uses your{' '}
          {andList.format(
            source.needs.map((group) =>
              orList.format((group.some(owned) ? group.filter(owned) : group).map((type) => gearName(catalog, type))),
            ),
          )}
          .
        </p>
      )}
      {source.requirements.length > 0 && <p>Requires {andList.format(source.requirements)}.</p>}
    </>
  );
}

/** "the Dojo, the Meditation Room, or the Pinnacle Chamber", each linked to its location page. */
function Places({ places }: { places: Cost['places'] }) {
  const shown = places.slice(0, 3);
  const more = places.length - shown.length;
  const names = [...shown.map((_, index) => String(index)), ...(more ? [`${formatNumber(more)} more`] : [])];
  return (more ? andList : orList).formatToParts(names).map((part, index) => {
    const place = part.type === 'element' ? shown[Number(part.value)] : undefined;
    if (!place) return <React.Fragment key={index}>{part.value}</React.Fragment>;
    const name = place.article ?? place.name;
    return place.href ? (
      <Link key={index} className="source-link" href={place.href}>
        {name}
      </Link>
    ) : (
      <React.Fragment key={index}>{name}</React.Fragment>
    );
  });
}

function ItemName({ type, name, powerType }: { type: string; name: string; powerType?: string }) {
  return (
    <p className={styles.gear}>
      <GameImage src={itemImageUrl(type)} width={34} height={34} />
      <span>
        <Link href={itemPath(type)} className="hover:text-(--plum) hover:underline">
          {name}
        </Link>
        {powerType && (
          <span className="ml-2 align-middle text-xs font-normal text-(--muted)">
            <PowerTypeName type={powerType} size={14} />
          </span>
        )}
      </span>
    </p>
  );
}

function StatChange({ upgrade, catalog }: { upgrade: Upgrade; catalog: Catalog }) {
  const signed = (value: number) => (value >= 0 ? '+' : '−') + formatNumber(Math.abs(value));
  if (!upgrade.versus)
    return <p>{`${formatNumber(upgrade.item.power)} power, ${formatNumber(upgrade.item.luck)} luck.`}</p>;
  return (
    <p>
      Power {signed(upgrade.power)}, luck {signed(upgrade.luck)} compared with your {gearName(catalog, upgrade.versus)}.
    </p>
  );
}

function UpgradeRow({
  rank,
  upgrade,
  catalog,
  here,
  nextName,
  setup,
  items,
}: { rank: number; upgrade: Upgrade; items: OwnedItems } & Context) {
  const pair = upgrade.here?.pair;
  const link = pair && setupToParams({ ...setup, weapon: pair.weapon, base: pair.base });
  return (
    <li className={styles.row}>
      <span className={styles.rank}>{rank}</span>
      <div className="min-w-0 flex-1 space-y-1 text-sm text-zinc-600 dark:text-zinc-400">
        <ItemName
          type={upgrade.option.type}
          name={upgrade.option.name}
          powerType={upgrade.option.kind === 'weapon' ? upgrade.item.powerType : undefined}
        />
        <CostLines cost={upgrade.cost} catalog={catalog} items={items} />
        <StatChange upgrade={upgrade} catalog={catalog} />
        {!upgrade.affordable && <p className="text-destructive">More than the gold you have.</p>}
      </div>
      <div className={styles.points}>
        <RateChange label={here} change={upgrade.here} />
        {nextName && <RateChange label={nextName} change={upgrade.next} />}
        {link && (
          <Link href={`/catch-rate-estimator?${link.toString()}`} className={styles.compare}>
            See each mouse
          </Link>
        )}
      </div>
    </li>
  );
}

function blockedText(blocked: Blocked, data: UpgradeCatalog, catalog: Catalog) {
  if (blocked.reason === 'rank') return `opens at ${rankName(data, blocked.rank)}`;
  if (blocked.reason === 'needs')
    return `needs your ${andList.format(blocked.needs.map((group) => orList.format(group.map((type) => gearName(catalog, type)))))} first`;
  if (blocked.reason === 'closed') return 'is only sold during an event';
  return 'is already yours';
}

function TypeCard({
  kind,
  powerType,
  result,
  items,
  pathId,
  title,
  catalog,
  data,
  hereAt,
  nextAt,
}: {
  kind: 'weapon' | 'base';
  powerType?: string;
  result: Plan;
  items: OwnedItems;
  pathId: string;
  title: string;
} & Context) {
  const path = data.paths.find((entry) => entry.id === pathId);
  const pick = pickForType(result, kind, powerType, path, items);
  const current = kind === 'weapon' ? result.here.byType.get(powerType!)?.weapon : result.here.best?.base;
  const step = pick.path;
  const shownUpgrade = step?.upgrade?.affordable ? step.upgrade : (pick.best ?? step?.upgrade);
  const fromPath = shownUpgrade && shownUpgrade === step?.upgrade;
  const changeHere = kind === 'weapon' ? shownUpgrade?.ofType : shownUpgrade?.here;
  const changeNext = kind === 'weapon' ? shownUpgrade?.nextOfType : shownUpgrade?.next;
  return (
    <section className={clsx(cardClasses, 'space-y-2 text-sm text-zinc-600 dark:text-zinc-400')}>
      <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-950 dark:text-white">
        {powerType ? <PowerTypeName type={powerType} /> : title}
      </h3>
      <p>
        {current
          ? `Your best ${kind === 'weapon' ? title + ' weapon' : 'base'} here: ${gearName(catalog, current)}.`
          : kind === 'weapon'
            ? `No ${title} weapon yet.`
            : 'No base yet.'}
      </p>
      {shownUpgrade ? (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-zinc-950 dark:text-white">
            {fromPath ? 'Next step in the trap progression guide' : 'Best value you can buy'}
          </p>
          <ItemName type={shownUpgrade.option.type} name={shownUpgrade.option.name} />
          <CostLines cost={shownUpgrade.cost} catalog={catalog} items={items} />
          <StatChange upgrade={shownUpgrade} catalog={catalog} />
          {changeHere && <RateChange label={`Catch rate at ${hereAt}`} change={changeHere} />}
          {nextAt && changeNext && <RateChange label={`At ${nextAt}`} change={changeNext} />}
          {!shownUpgrade.affordable && <p className="text-destructive">More than the gold you have.</p>}
        </div>
      ) : (
        <p>
          {current
            ? 'Nothing your rank can buy is stronger than what you have.'
            : `Your rank can’t buy ${kind === 'weapon' ? `any ${title} weapons` : 'any bases'} yet.`}
        </p>
      )}
      {step && !fromPath && (
        <p>
          The guide’s next step, {gearName(catalog, step.type)},{' '}
          {step.upgrade
            ? step.upgrade.affordable
              ? 'is also for sale'
              : `costs ${formatNumber(step.upgrade.cost.gold)} gold`
            : step.blocked
              ? blockedText(step.blocked, data, catalog)
              : 'isn’t sold in a shop'}
          .
        </p>
      )}
      {path && (
        <p>
          <Link className="source-link" href={`/guides/trap-progression#${path.id}`}>
            {kind === 'weapon' ? `${title} traps` : 'Bases'} in the trap progression guide
          </Link>
        </p>
      )}
    </section>
  );
}
