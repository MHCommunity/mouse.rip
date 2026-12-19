'use client';
import { CampImport } from '@/components/field-guide/camp-import';
import type { OwnedItems } from '@/lib/catch-rate/camp';
export type { OwnedItems } from '@/lib/catch-rate/camp';
import { SavedPicker } from '@/components/field-guide/saved-setups';

import { AddGear } from './add-gear';
import { itemAbbreviations } from '@/lib/item-abbreviations';
import { normalizeSearchText } from '@/lib/normalize-search-text';
import { percent } from '@/lib/catch-rate/share';
import { Bonuses } from '../catch-rate-estimator/bonuses';
import { TrapStats } from '@/components/trap-stat';
import { Examples } from '../catch-rate-estimator/examples';
import styles from '../catch-rate-estimator/setup.module.css';
import { SectionHeading } from '@/components/section-heading';
import clsx from 'clsx';
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

import { Announce } from '@/components/announce';
import { GameImage } from '@/components/game-image';
import { ItemPicker } from '@/components/item-picker';
import { Link } from '@/components/site-link';
import {
  bestSetupsInTurns,
  compareCharms,
  charmTrialCount,
  sharedRanks,
  shownScore,
  score,
  tiedForBest,
  type Goal,
  type RankedSetup,
} from '@/lib/catch-rate/best-setup';
import type { Catalog } from '@/lib/catch-rate/data';
import { findPopulation, type Extras, type Setup } from '@/lib/catch-rate/engine';
import {
  EMPTY_SETUP,
  ESTIMATOR_STORAGE_KEY,
  hasTrap,
  applyChanges,
  cheeseType,
  overlayOnSaved,
  setupFromParams,
  setupToParams,
} from '@/lib/catch-rate/options';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { formatCount, formatNumber } from '@/utils';

import {
  CatalogStatus,
  ExtrasCard,
  NumberField,
  Toggle,
  WhereFields,
  EditSetup,
  cardClasses,
  hintClasses,
  fieldClasses,
  useCatchRateCatalog,
  useItemOptions,
  JumpToResults,
  NoDataHint,
  startOverClasses,
} from '../catch-rate-estimator/fields';

const SETUP_KEY = 'mouse.rip:best-setup';
const OWNED_KEY = 'mouse.rip:owned-items';
const ON_SERVER = 'server';
const PAGE = 25;

const KINDS = [
  { key: 'weapons', label: 'Weapons', param: 'own_weapons' },
  { key: 'bases', label: 'Bases', param: 'own_bases' },
  { key: 'charms', label: 'Charms', param: 'own_charms' },
] as const;

const noSubscribe = () => () => {};

/**
 * Arrow keys for a group of role="radio" buttons, as a screen reader tells its user to expect: they move to the
 * next choice and pick it. Each button also takes tabIndex 0 only when it's the one chosen.
 */
function radioKeys(event: React.KeyboardEvent<HTMLElement>) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (!step) return;
  const radios = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)')];
  const next =
    radios[(radios.indexOf(document.activeElement as HTMLButtonElement) + step + radios.length) % radios.length];
  if (!next) return;
  event.preventDefault();
  next.focus();
  next.click();
}
function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    // Storage is blocked (private browsing, say); start fresh.
    return '';
  }
}
function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Blocked storage only means the next visit starts fresh.
  }
}

const NO_ITEMS: OwnedItems = { weapons: [], bases: [], charms: [] };
const isEmpty = (items: OwnedItems) => KINDS.every(({ key }) => items[key].length === 0);
const sameItems = (a: OwnedItems, b: OwnedItems) =>
  KINDS.every(({ key }) => a[key].length === b[key].length && a[key].every((type) => b[key].includes(type)));

/** The saved list, and whether the search was down to it. The list is kept while every item is searched. */
function parseOwned(stored: string): { items: OwnedItems; mineOnly: boolean } | null {
  try {
    const value: unknown = JSON.parse(stored);
    if (!value || typeof value !== 'object') return null;
    const list = (key: string) => {
      const entry = (value as Record<string, unknown>)[key];
      return Array.isArray(entry) ? entry.filter((item): item is string => typeof item === 'string') : [];
    };
    return {
      items: { weapons: list('weapons'), bases: list('bases'), charms: list('charms') },
      mineOnly: (value as Record<string, unknown>).all !== true,
    };
  } catch {
    // Nothing saved, or something else under the key.
    return null;
  }
}

/** Items in a link (own_weapons=a,b&own_bases=…), for MouseHunt Improved or a bookmarklet to send a hunter's own. */
function ownedFromParams(params: URLSearchParams): OwnedItems | null {
  const list = (param: string) => (params.get(param) ?? '').split(',').filter(Boolean);
  const items = { weapons: list('own_weapons'), bases: list('own_bases'), charms: list('own_charms') };
  // A link with the parameters but nothing in them isn't a list to switch to.
  return isEmpty(items) ? null : items;
}

interface Settings {
  setup: Setup;
  goal: Goal;
  tryCharms: boolean;
  bis?: boolean;
}

function goalFromParams(params: URLSearchParams): Goal {
  const target = params.get('target');
  if (target) return { kind: 'mouse', mouse: target };
  const aim = params.get('aim');
  return aim === 'points' || aim === 'gold' ? { kind: aim } : { kind: 'catches' };
}

function settingsFromParams(params: URLSearchParams): Settings {
  return {
    setup: { ...setupFromParams(params), manual: undefined },
    goal: goalFromParams(params),
    bis: params.get('bis') === '1',
    tryCharms: params.get('try_charms') === '1',
  };
}

function settingsToParams({ setup, goal, tryCharms, bis }: Settings): URLSearchParams {
  // The weapon and base are what Best Setup finds, so they don't go in its link.
  const params = setupToParams({ ...setup, weapon: '', base: '' });
  if (goal.kind === 'mouse') params.set('target', goal.mouse);
  else if (goal.kind !== 'catches') params.set('aim', goal.kind);
  if (bis) params.set('bis', '1');
  if (tryCharms) params.set('try_charms', '1');
  return params;
}

/** A shared link wins; without one, pick up where this device left off. */
export function BestSetupFromUrl() {
  const params = useSearchParams();
  const storedSetup = useSyncExternalStore(
    noSubscribe,
    () => read(SETUP_KEY),
    () => ON_SERVER,
  );
  const storedOwned = useSyncExternalStore(
    noSubscribe,
    () => read(OWNED_KEY),
    () => ON_SERVER,
  );
  const link = new URLSearchParams(params.toString());
  const linked = link.has('location');
  const ready = storedSetup !== ON_SERVER;
  // A link that names only the place (a location page's "Best setup here") keeps the hunter's charm, shield and
  // bonuses; the tool's own links always carry a cheese. A link from elsewhere on the site that does name a
  // cheese, such as a mouse page's, asks for the same with keep=1.
  const keepsSettings = linked && ready && (!link.has('cheese') || link.get('keep') === '1');
  const initial = linked
    ? settingsFromParams(keepsSettings ? overlayOnSaved(storedSetup, link) : link)
    : ready && storedSetup
      ? settingsFromParams(new URLSearchParams(storedSetup))
      : undefined;
  // MouseHunt Improved keeps long gear lists out of HTTP requests. Read the fragment
  // alongside the saved items before mounting the calculator, then clear it like older links.
  const hash = useSyncExternalStore(
    noSubscribe,
    () => window.location.hash,
    () => '',
  );
  const fragment = new URLSearchParams(hash.slice(1));
  const linkedItems = ownedFromParams(fragment) ?? ownedFromParams(link);
  const saved = ready ? parseOwned(storedOwned) : null;
  return (
    <BestSetup
      key={ready ? 'ready' : 'server'}
      initial={initial}
      initialItems={linkedItems ?? saved?.items}
      initialMineOnly={linkedItems ? true : (saved?.mineOnly ?? false)}
      importedItems={Boolean(linkedItems)}
      replacedItems={linkedItems && saved && !sameItems(linkedItems, saved.items) ? saved.items : undefined}
      itemsInAddress={KINDS.some(({ param }) => link.has(param) || fragment.has(param))}
      syncUrl={ready}
    />
  );
}

/** A list to go back to: the one a link replaced, or the one before every tick was set or cleared at once. */
interface Undo {
  items: OwnedItems;
  of: 'link' | 'all';
  mineOnly?: boolean;
  bis?: boolean;
}

export function BestSetup({
  initial,
  initialItems = NO_ITEMS,
  initialMineOnly = false,
  importedItems = false,
  replacedItems,
  itemsInAddress = false,
  syncUrl,
}: {
  initial?: Settings;
  initialItems?: OwnedItems;
  initialMineOnly?: boolean;
  /** The list came in the link that was opened. */
  importedItems?: boolean;
  /** The saved list the link's took the place of, when it was a different one. */
  replacedItems?: OwnedItems;
  /** The address still carries a list, to take out once it's saved. */
  itemsInAddress?: boolean;
  syncUrl: boolean;
}) {
  const pathname = usePathname();
  const { catalog, failed } = useCatchRateCatalog();
  const [settings, setSettings] = useState<Settings>(
    initial ?? { setup: { ...EMPTY_SETUP }, goal: { kind: 'catches' }, tryCharms: false },
  );
  // The hunter's ticked items, and whether the search is down to them. The two are kept apart so that looking at
  // every item and coming back doesn't cost them the list.
  const [items, setItems] = useState<OwnedItems>(initialItems);
  const [mineOnly, setMineOnly] = useState(initialMineOnly);
  const [undo, setUndo] = useState<Undo | null>(replacedItems ? { items: replacedItems, of: 'link' } : null);
  // The address is cleaned of the list once it's saved, so remember here that it came from a link.
  const [imported, setImported] = useState(importedItems);

  // Remember the settings and the item list for the next visit, including ones that came in a link.
  useEffect(() => {
    if (syncUrl) write(SETUP_KEY, settingsToParams(settings).toString());
  }, [settings, syncUrl]);
  useEffect(() => {
    if (!syncUrl) return;
    // Nothing ticked and nothing saved before: leave storage alone.
    if (!mineOnly && isEmpty(items) && !read(OWNED_KEY)) return;
    write(OWNED_KEY, JSON.stringify(mineOnly ? items : { ...items, all: true }));
  }, [items, mineOnly, syncUrl]);
  // Items sent in a link are saved above; take them out of the address so it can be shared.
  useEffect(() => {
    if (!syncUrl || !itemsInAddress) return;
    const params = new URLSearchParams(window.location.search);
    for (const { param } of KINDS) params.delete(param);
    const query = params.toString();
    window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
  }, [syncUrl, itemsInAddress, pathname]);

  const update = (next: Settings) => {
    setSettings(next);
    if (!syncUrl) return;
    const query = settingsToParams(next).toString();
    window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
  };

  // Settings picked up from the last visit, or filled out from a link that kept them, aren't in the address yet.
  // Put them there once, so the address can be copied and shared without touching the form first.
  const addressed = useRef(false);
  useEffect(() => {
    if (!syncUrl || addressed.current || itemsInAddress) return;
    addressed.current = true;
    const query = settingsToParams(settings).toString();
    if (query && query !== window.location.search.slice(1)) {
      window.history.replaceState(null, '', `${pathname}?${query}`);
    }
  }, [syncUrl, settings, pathname, itemsInAddress]);

  // A link may name only a location; fill in a valid stage and cheese. Memoised so the search below runs when the
  // settings change and not on every render (each address update re-renders this).
  const complete = useMemo(() => {
    if (!catalog || !settings.setup.location) return settings;
    let setup = applyChanges(catalog, settings.setup, {});
    let goal = settings.goal;
    if (goal.kind === 'mouse') {
      const target = goal.mouse;
      const attracts = (candidate: Setup) =>
        findPopulation(candidate, catalog)?.mice.some((entry) => entry.type === target) ?? false;
      // A link aims for a mouse, and the saved charm it's laid over can bring its own set of mice without that
      // one. Then the charm gives way; if the mouse still isn't there, there's nothing to aim for.
      if (!attracts(setup)) {
        if (setup.charm && attracts({ ...setup, charm: '' })) setup = { ...setup, charm: '' };
        else goal = { kind: 'catches' };
      }
    }
    return { ...settings, setup, goal };
  }, [catalog, settings]);

  if (!catalog) return <CatalogStatus failed={failed} />;
  return (
    <BestSetupForm
      catalog={catalog}
      settings={complete}
      onChange={update}
      items={items}
      mineOnly={mineOnly}
      onMineOnly={setMineOnly}
      onItems={(next, all) => {
        // Ticking or clearing everything at once can be taken back; a single tick after that settles it.
        setUndo(all ? { items, of: 'all', mineOnly, bis: settings.bis } : null);
        setImported(false);
        setItems(next);
      }}
      imported={imported}
      undo={undo}
      onUndo={() => {
        if (!undo) return;
        setImported(false);
        setItems(undo.items);
        if (undo.mineOnly !== undefined) setMineOnly(undo.mineOnly);
        if (undo.bis !== settings.bis) update({ ...settings, bis: undo.bis });
        setUndo(null);
      }}
    />
  );
}

function BestSetupForm({
  catalog,
  settings,
  onChange,
  items,
  mineOnly,
  onMineOnly,
  onItems,
  imported,
  undo,
  onUndo,
}: {
  catalog: Catalog;
  settings: Settings;
  onChange: (settings: Settings) => void;
  items: OwnedItems;
  mineOnly: boolean;
  onMineOnly: (mineOnly: boolean) => void;
  onItems: (items: OwnedItems, all?: boolean) => void;
  imported: boolean;
  undo: Undo | null;
  onUndo: () => void;
}) {
  const { setup, goal, tryCharms, bis = false } = settings;
  // Null while every item in the game is being searched.
  const owned = mineOnly ? items : null;
  const options = useItemOptions(catalog, setup);
  const lastEstimate = useSyncExternalStore(
    noSubscribe,
    () => read(ESTIMATOR_STORAGE_KEY),
    () => '',
  );
  const recent = useMemo(() => {
    if (!lastEstimate) return;
    const saved = setupFromParams(new URLSearchParams(lastEstimate));
    const location = catalog.locationName.get(saved.location);
    if (location && hasTrap(saved)) return { setup: saved, location };
  }, [catalog, lastEstimate]);
  const setSetup = (next: Setup, useBest = bis) => {
    const population = findPopulation(next, catalog);
    // A target mouse that isn't attracted here any more falls back to most catches.
    const losesTarget = goal.kind === 'mouse' && !population?.mice.some((mouse) => mouse.type === goal.mouse);
    onChange({ ...settings, bis: useBest, setup: next, goal: losesTarget ? { kind: 'catches' } : goal });
  };
  const setExtra = <K extends keyof Extras>(key: K, value: Extras[K]) =>
    setSetup({ ...setup, extras: { ...setup.extras, [key]: value } });

  const inventory = useMemo(() => {
    const known = (list: string[], map: Map<string, unknown>) => [...new Set(list)].filter((type) => map.has(type));
    return {
      weapons: owned ? known(owned.weapons, catalog.weapons) : [...catalog.weapons.keys()],
      bases: owned ? known(owned.bases, catalog.bases) : [...catalog.bases.keys()],
      charms: owned ? known(owned.charms, catalog.charms) : [...catalog.charms.keys()],
    };
  }, [catalog, owned]);
  const candidates = useMemo(() => (tryCharms ? inventory : { ...inventory, charms: [] }), [tryCharms, inventory]);
  const pairs = inventory.weapons.length * inventory.bases.length;
  const trials = charmTrialCount(inventory);
  // Item details (an Isle Idol skin, a Golem charge…) only ask about items the hunter has ticked as their own.
  // Searching every item, those use their defaults rather than filling the form with questions.
  const ownItems = useMemo(
    () => ({ weapons: new Set(owned?.weapons ?? []), bases: new Set(owned?.bases ?? []) }),
    [owned],
  );

  const population = setup.location && setup.cheese ? findPopulation(setup, catalog) : undefined;
  // Trying every pair takes long enough to feel on a phone, so the search runs behind the form: a keystroke shows
  // at once, and the results catch up.
  const wanted = useMemo(() => ({ setup, candidates, goal, bis }), [setup, candidates, goal, bis]);
  // It also runs in short turns, so scrolling and typing aren't held up while it works.
  const searchable = Boolean(wanted.setup.location && wanted.setup.cheese && findPopulation(wanted.setup, catalog));
  const [found, setFound] = useState<{ wanted: typeof wanted; results: RankedSetup[] }>();
  useEffect(() => {
    if (!searchable) return;
    const { setup, candidates, goal, bis } = wanted;
    const controller = new AbortController();
    bestSetupsInTurns(setup, catalog, candidates, goal, bis ? 'perType' : 100, controller.signal).then(
      (results) => setFound({ wanted, results }),
      // Aborted: a newer search has taken over.
      () => {},
    );
    return () => controller.abort();
  }, [wanted, catalog, searchable]);
  const searching = searchable && found?.wanted !== wanted;
  // Until the new search is in, the last one's results stay up, dimmed.
  const searched = searchable && found ? found.wanted : wanted;
  const results = searchable && found ? found.results : [];

  return (
    <div className={styles.layout}>
      <form
        id="setup"
        tabIndex={-1}
        className="min-w-0 scroll-mt-4 space-y-4"
        aria-label="What to search"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="space-y-3">
          <p className="text-sm font-semibold">Load</p>
          <CampImport
            catalog={catalog}
            rank
            onApply={(next, owned) => {
              setSetup({ ...next, weapon: '', base: '' });
              if (owned) {
                onItems(owned, true);
                onMineOnly(true);
              }
            }}
          />
          <SavedPicker
            recent={recent}
            label="Copy location and cheese from a saved setup"
            placeholder="Choose a setup"
            onPick={(next) => {
              // Manual totals describe one trap, so only carry over the hunting spot and bait.
              const { location, stage, cheese, empowered } = next;
              setSetup(
                next.manual ? { ...setup, location, stage, cheese, empowered } : { ...next, weapon: '', base: '' },
              );
            }}
          />
        </div>
        <WhereFields catalog={catalog} setup={setup} onChange={(next) => setSetup(next)} />

        {/* "Only mine" lists every weapon in the game as a checkbox; this is the way past them to the results. */}
        <a
          href="#results"
          className="sr-only focus:not-sr-only focus:inline-block focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-pink-700 focus:ring-2 focus:ring-pink-500 dark:focus:bg-zinc-900 dark:focus:text-pink-300"
        >
          Skip to the results
        </a>
        <OwnedItemsCard
          catalog={catalog}
          items={items}
          recent={recent?.setup}
          mineOnly={mineOnly}
          onMineOnly={onMineOnly}
          onItems={onItems}
          imported={imported}
          undo={undo}
          onUndo={onUndo}
        />

        <fieldset className={clsx(cardClasses, 'space-y-4')}>
          <legend className="sr-only">What to aim for</legend>
          <p className="text-sm font-semibold">Rank setups by</p>
          <div
            role="radiogroup"
            aria-label="Aim for"
            tabIndex={-1}
            onKeyDown={radioKeys}
            className="grid grid-cols-2 gap-2"
          >
            {(
              [
                ['catches', 'Most catches'],
                ['mouse', 'One mouse'],
                ['points', 'Most points'],
                ['gold', 'Most gold'],
              ] as const
            ).map(([kind, title]) => (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={goal.kind === kind}
                tabIndex={goal.kind === kind ? 0 : -1}
                disabled={kind === 'mouse' && !population}
                onClick={() =>
                  onChange({
                    ...settings,
                    goal:
                      kind === 'mouse'
                        ? { kind, mouse: goal.kind === 'mouse' ? goal.mouse : (population?.mice[0]?.type ?? '') }
                        : { kind },
                  })
                }
                className={clsx(
                  'rounded-xl px-3 py-2 text-left ring-1 transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 disabled:cursor-not-allowed disabled:opacity-50',
                  goal.kind === kind
                    ? 'bg-pink-50 ring-2 ring-pink-600 dark:bg-pink-950/50 dark:ring-pink-400'
                    : 'bg-white ring-zinc-200 hover:ring-zinc-300 dark:bg-white/5 dark:ring-zinc-700',
                )}
              >
                <span className="block text-sm font-semibold text-zinc-900 dark:text-white">{title}</span>
              </button>
            ))}
          </div>
          {goal.kind === 'mouse' && population && (
            <ItemPicker
              label="Mouse"
              required
              value={goal.mouse}
              onChange={(mouse) => onChange({ ...settings, goal: { kind: 'mouse', mouse } })}
              options={population.mice
                .map(({ type }) => ({
                  value: type,
                  name: catalog.mice.get(type)?.name ?? type,
                  image: mouseImageUrl(type),
                }))
                .sort((a, b) => a.name.localeCompare(b.name))}
            />
          )}
          <Toggle checked={bis} onChange={(next) => onChange({ ...settings, bis: next })}>
            Show only the best setup for each power type
          </Toggle>
        </fieldset>

        <fieldset className={clsx(cardClasses, 'space-y-4')}>
          <legend className="sr-only">Charm</legend>
          <ItemPicker
            label="Charm"
            options={options.charms}
            value={setup.charm}
            onChange={(charm) => setSetup(applyChanges(catalog, setup, { charm }))}
            placeholder="No charm"
            clearable
            clearLabel="No charm"
          />
          {inventory.charms.length > 0 ? (
            <div className="space-y-1.5">
              <Toggle checked={tryCharms} onChange={(next) => onChange({ ...settings, tryCharms: next })}>
                Also try {owned ? 'each of my charms' : 'every charm'}
              </Toggle>
              {tryCharms && pairs > 0 && (
                <p className={hintClasses}>
                  {trials === pairs ? (
                    <>
                      Checks {formatCount(inventory.charms.length, 'charm')} on {pairs > 1 ? 'all ' : ''}
                      {formatCount(pairs, 'weapon and base pair')}.
                    </>
                  ) : bis ? (
                    <>Checks {formatNumber(trials)} pairs, including the top pair for each power type.</>
                  ) : (
                    <>
                      Checks the top {formatNumber(trials)} of {formatNumber(pairs)} pairs. Use “Only mine” to narrow
                      the search.
                    </>
                  )}
                </p>
              )}
            </div>
          ) : (
            <p className={hintClasses}>Add charms to your items to compare them.</p>
          )}
        </fieldset>
        <ExtrasCard setup={setup} onExtra={setExtra} items={ownItems} />
        <div className={cardClasses}>
          <Bonuses setup={setup} onChange={setSetup} />
        </div>
        <details className={cardClasses}>
          <summary className="cursor-pointer text-sm font-semibold">
            Other bonuses
            {(setup.bonusPower !== 0 || setup.bonusLuck !== 0) && (
              <span className="ml-2 font-normal">
                {setup.bonusPower}% power, {setup.bonusLuck} luck
              </span>
            )}
          </summary>
          <p className={clsx(hintClasses, 'mt-2')}>For bonuses your camp shows that aren’t listed above.</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <NumberField
              stat="power_bonus"
              label="Power bonus %"
              value={setup.bonusPower || undefined}
              min={-100}
              max={10000}
              onChange={(value) => setSetup({ ...setup, bonusPower: value ?? 0 })}
            />
            <NumberField
              stat="luck"
              label="Luck"
              value={setup.bonusLuck || undefined}
              min={-100}
              max={1000}
              onChange={(value) => setSetup({ ...setup, bonusLuck: value ?? 0 })}
            />
          </div>
        </details>

        {setup.location && (
          <button
            type="button"
            onClick={() => onChange({ setup: { ...EMPTY_SETUP }, goal: { kind: 'catches' }, tryCharms: false })}
            className={startOverClasses}
          >
            Start over
          </button>
        )}
        {setup.location && (
          <JumpToResults target="results" label={results[0] && !searching ? pillLabel(results[0], goal) : undefined} />
        )}
      </form>

      <section
        id="results"
        tabIndex={-1}
        aria-label="Best setups"
        className={clsx(
          'min-w-0 scroll-mt-4 transition-opacity',
          !setup.location && 'max-lg:-order-1',
          searching && 'opacity-60',
        )}
      >
        <EditSetup catalog={catalog} setup={setup} />
        <Announce>
          {results.length > 0
            ? `Best setup: ${catalog.weapons.get(results[0].weapon)?.name ?? 'a weapon'} with ${
                catalog.bases.get(results[0].base)?.name ?? 'a base'
              }${results[0].charm ? ` and ${catalog.charms.get(results[0].charm)?.name ?? 'a charm'}` : ''}. ${formatNumber(results.length)} setups ranked.`
            : population && !searching
              ? bis
                ? 'No matching setup.'
                : 'No weapons or bases to try.'
              : ''}
        </Announce>
        {!setup.location ? (
          <Examples catalog={catalog} setup={setup} rank onChange={setSetup} />
        ) : searching && results.length === 0 ? (
          <p className="text-sm text-(--muted)">Ranking setups…</p>
        ) : (
          <Results
            catalog={catalog}
            setup={searched.setup}
            goal={searched.goal}
            bis={searched.bis}
            results={results}
            charms={inventory.charms}
            hasPopulation={Boolean(population)}
            cheese={catalog.cheeseName.get(cheeseType(setup)) ?? 'This cheese'}
            charmsWithData={options.charms.filter((charm) => charm.hint).map((charm) => charm.name)}
            onCharm={(charm) => {
              setSetup(applyChanges(catalog, setup, { charm }));
              document.getElementById('results')?.focus();
            }}
          />
        )}
      </section>
    </div>
  );
}

function OwnedItemsCard({
  catalog,
  recent,
  items,
  mineOnly,
  onMineOnly,
  onItems,
  imported,
  undo,
  onUndo,
}: {
  catalog: Catalog;
  items: OwnedItems;
  mineOnly: boolean;
  onMineOnly: (mineOnly: boolean) => void;
  recent?: Setup;
  /** `all` when every tick shown was set or cleared at once, which can be undone. */
  onItems: (items: OwnedItems, all?: boolean) => void;
  imported: boolean;
  undo: Undo | null;
  onUndo: () => void;
}) {
  const [kind, setKind] = useState<(typeof KINDS)[number]['key']>('weapons');
  const [query, setQuery] = useState('');
  const [tickedOnly, setTickedOnly] = useState(false);
  const [editing, setEditing] = useState(() => mineOnly && (!items.weapons.length || !items.bases.length));
  const list = [...catalog[kind].values()];
  const needle = normalizeSearchText(query).replaceAll(' ', '');
  const mine = new Set(items[kind]);
  const matching = needle
    ? list.filter(
        (item) =>
          normalizeSearchText(item.name).replaceAll(' ', '').includes(needle) ||
          itemAbbreviations(item.type, item.name).terms.some(
            (term) => normalizeSearchText(term).replaceAll(' ', '') === needle,
          ),
      )
    : list;
  const shown = tickedOnly ? matching.filter((item) => mine.has(item.type)) : matching;
  const filtered = Boolean(needle) || tickedOnly;
  const hasTrap = items.weapons.length > 0 && items.bases.length > 0;
  const set = (types: string[], everyShown = false) => onItems({ ...items, [kind]: types }, everyShown);
  const linkClasses =
    'font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:text-pink-900 hover:decoration-pink-900 dark:text-pink-300 dark:decoration-pink-300/40 dark:hover:text-pink-200';

  return (
    <fieldset className={clsx(cardClasses, 'space-y-4')}>
      <legend className="sr-only">Your items</legend>
      <div>
        <p className="text-sm font-medium text-zinc-950 dark:text-white">Your items</p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {mineOnly && !hasTrap
            ? 'Tick the weapons and bases you own, or paste a list.'
            : mineOnly
              ? `Searching your ${formatCount(items.weapons.length, 'weapon')}, ${formatCount(items.bases.length, 'base')}, and ${formatCount(items.charms.length, 'charm')}.`
              : 'Searching every weapon and base in the game.'}
          {imported && mineOnly ? ' These came from the link you opened.' : ''}
          {undo?.of === 'link' && mineOnly && (
            <>
              {' '}
              <button type="button" className={linkClasses} onClick={onUndo}>
                Use my saved items instead
              </button>
            </>
          )}
        </p>
      </div>
      <div
        className="grid grid-cols-2 gap-1.5"
        role="radiogroup"
        aria-label="Which items"
        tabIndex={-1}
        onKeyDown={radioKeys}
      >
        {(
          [
            [false, 'Every item'],
            [true, 'Only mine'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={mineOnly === value}
            tabIndex={mineOnly === value ? 0 : -1}
            onClick={() => {
              if (value && (!items.weapons.length || !items.bases.length)) setEditing(true);
              onMineOnly(value);
            }}
            className={clsx(
              'rounded-xl px-1 py-2 text-sm font-medium ring-1 transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500',
              mineOnly === value
                ? 'bg-pink-50 text-pink-900 ring-2 ring-pink-600 dark:bg-pink-950/50 dark:text-pink-100 dark:ring-pink-400'
                : 'bg-white text-zinc-800 ring-zinc-200 hover:ring-zinc-300 dark:bg-white/5 dark:text-zinc-200 dark:ring-zinc-700',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <AddGear
        catalog={catalog}
        items={items}
        recent={recent}
        onAdd={(next) => {
          onItems(next, true);
          setEditing(!next.weapons.length || !next.bases.length);
          setQuery('');
          setKind(next.weapons.length && !next.bases.length ? 'bases' : 'weapons');
          onMineOnly(true);
        }}
      />
      {mineOnly && (hasTrap || undo?.of === 'all') && (
        <div className="flex items-center gap-3 text-sm">
          {hasTrap && (
            <button
              type="button"
              className="font-semibold text-(--plum)"
              aria-expanded={editing}
              onClick={() => setEditing(!editing)}
            >
              {editing ? 'Done editing' : 'Edit my items'}
            </button>
          )}
          {undo?.of === 'all' && (
            <button type="button" className={clsx(linkClasses, 'ml-auto')} onClick={onUndo}>
              Undo
            </button>
          )}
        </div>
      )}
      {mineOnly && editing && (
        <div className="space-y-3">
          <div
            className="flex flex-wrap rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800"
            role="group"
            aria-label="Item kind"
          >
            {KINDS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={kind === key}
                onClick={() => {
                  setKind(key);
                  setQuery('');
                }}
                className={clsx(
                  'rounded-md px-3 py-1 text-sm font-medium transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500',
                  kind === key
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-950 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white',
                )}
              >
                {label} <span className="text-xs font-normal tabular-nums">{formatNumber(items[key].length)}</span>
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label={`Find ${kind}`}
            placeholder={`Find ${kind}`}
            className={fieldClasses}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="flex flex-wrap gap-3 text-sm">
            <button
              type="button"
              className="font-medium text-pink-700 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
              onClick={() => set([...new Set([...mine, ...shown.map((item) => item.type)])], true)}
            >
              Tick all{filtered ? ' shown' : ''}
            </button>
            <button
              type="button"
              className="font-medium text-pink-700 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
              onClick={() =>
                set(
                  [...mine].filter((type) => !shown.some((item) => item.type === type)),
                  true,
                )
              }
            >
              Untick all{filtered ? ' shown' : ''}
            </button>
            <label className="ml-auto flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={tickedOnly}
                onChange={(event) => setTickedOnly(event.target.checked)}
                className="size-4 rounded border-zinc-300 text-pink-600 focus:ring-pink-500 dark:border-zinc-600"
              />
              Ticked only
            </label>
          </div>
          <ul className="max-h-80 space-y-0.5 overflow-y-auto rounded-xl bg-zinc-50 p-1.5 dark:bg-white/5">
            {shown.map((item) => (
              <li key={item.type}>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-zinc-800 hover:bg-white dark:text-zinc-200 dark:hover:bg-white/5">
                  <input
                    type="checkbox"
                    checked={mine.has(item.type)}
                    onChange={(event) =>
                      set(event.target.checked ? [...mine, item.type] : [...mine].filter((type) => type !== item.type))
                    }
                    className="size-4 rounded border-zinc-300 text-pink-600 focus:ring-pink-500 dark:border-zinc-600"
                  />
                  <GameImage
                    src={itemImageUrl(item.type)}
                    width={24}
                    height={24}
                    className="size-6 shrink-0 rounded object-contain"
                  />
                  <span className="min-w-0 flex-1 wrap-anywhere">{item.name}</span>
                </label>
              </li>
            ))}
            {shown.length === 0 && (
              <li className="px-2 py-2 text-sm text-zinc-600 dark:text-zinc-400">
                {tickedOnly && !needle ? `No ${kind} ticked yet.` : 'No matches. Try a shorter name.'}
              </li>
            )}
          </ul>
        </div>
      )}
    </fieldset>
  );
}

/** The ranked number for the phone pill, so it matches the top row. */
function pillLabel(result: RankedSetup, goal: Goal) {
  if (goal.kind === 'points' || goal.kind === 'gold')
    return `${formatNumber(Math.round(score(result, goal)))} ${goal.kind} per hunt`;
  return `${percent(score(result, goal), goal.kind === 'mouse' ? 2 : 1)} catches per hunt`;
}

function resultRate(result: RankedSetup, goal: Goal) {
  return percent((goal.kind === 'mouse' ? (result.target?.catchRate ?? 0) : result.catchRate) * 100);
}

function Results({
  catalog,
  bis,
  setup,
  goal,
  results,
  charms,
  hasPopulation,
  cheese,
  charmsWithData,
  onCharm,
}: {
  catalog: Catalog;
  onCharm: (charm: string) => void;
  setup: Setup;
  goal: Goal;
  results: RankedSetup[];
  bis: boolean;
  charms: string[];
  hasPopulation: boolean;
  cheese: string;
  /** Charms that have their own attraction data for this location and cheese. */
  charmsWithData: string[];
}) {
  const [shown, setShown] = useState(PAGE);
  const [compare, setCompare] = useState('');
  if (setup.location && !hasPopulation) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
        <p className="text-base font-medium text-zinc-900 dark:text-white">No attraction data for this cheese here</p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          <NoDataHint cheese={cheese} charmsWithData={charmsWithData} />
        </p>
      </div>
    );
  }
  if (results.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
        <p className="text-base font-medium text-zinc-900 dark:text-white">
          {bis ? 'No matching setup' : 'No weapons or bases to try'}
        </p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {bis ? 'Try a different charm or goal.' : 'Add a weapon and a base under Your items.'}
        </p>
      </div>
    );
  }

  const targetName = goal.kind === 'mouse' ? catalog.mice.get(goal.mouse)?.name : undefined;
  const name = (map: Map<string, { name: string }>, type: string) => map.get(type)?.name ?? type;
  const tied = tiedForBest(results, goal);
  const ranks = sharedRanks(results, goal);
  const earnings = goal.kind === 'points' || goal.kind === 'gold';
  const heading = earnings
    ? goal.kind + ' per hunt'
    : goal.kind === 'mouse'
      ? 'Target catches per hunt'
      : 'Catches per hunt';

  return (
    <div className="space-y-3">
      <SectionHeading>{bis ? 'Best setup for each power type' : 'Best setups'}</SectionHeading>
      <p className="text-sm text-(--muted)">
        {goal.kind === 'mouse'
          ? `Ranked by chance to catch the ${targetName ?? 'selected mouse'} per hunt.`
          : earnings
            ? `Ranked by ${goal.kind} per hunt before bonuses.`
            : 'Ranked by catches per hunt, including attraction.'}
        {tied > 1 &&
          (tied === results.length
            ? ' All listed setups tie, so use any of them.'
            : ` The top ${formatNumber(tied)} tie, so use any of them.`)}
      </p>
      <ol className="space-y-2">
        {results.slice(0, shown).map((result, index) => {
          const link = setupToParams({ ...setup, weapon: result.weapon, base: result.base, charm: result.charm });
          const key = `${result.weapon}|${result.base}|${result.charm}`;
          const amount = earnings
            ? Math.round(score(result, goal)).toString()
            : percent(score(result, goal), goal.kind === 'mouse' ? 2 : 1);
          const rate = resultRate(result, goal);
          return (
            <li key={key} className={styles.row}>
              <span className={styles.rank}>{ranks[index]}</span>
              <div className="min-w-0 flex-1 space-y-1">
                {(
                  [
                    [result.weapon, name(catalog.weapons, result.weapon)],
                    [result.base, name(catalog.bases, result.base)],
                    ...(result.charm ? [[result.charm, name(catalog.charms, result.charm)]] : []),
                  ] as [string, string][]
                ).map(([type, itemName]) => (
                  <p key={type} className={styles.gear}>
                    <GameImage src={itemImageUrl(type)} width={34} height={34} />
                    <span>{itemName}</span>
                  </p>
                ))}
                <p className="text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                  <TrapStats trap={result.trap} />
                </p>
              </div>
              <div className={styles.points}>
                <p>
                  <strong>{earnings ? formatNumber(Number(amount)) : amount}</strong>
                  {earnings ? heading : 'catches per hunt'}
                  <span className="block">{rate} catch rate</span>
                </p>
                <Link href={`/catch-rate-estimator?${link.toString()}`} className={styles.compare}>
                  See each mouse
                </Link>
                {(charms.length > 0 || result.charm) && (
                  <button
                    type="button"
                    aria-expanded={compare === key}
                    className={clsx(styles.compare, 'block sm:ml-auto')}
                    onClick={() => setCompare(compare === key ? '' : key)}
                  >
                    {compare === key ? 'Hide charms' : 'Compare charms'}
                  </button>
                )}
              </div>
              {compare === key && (
                <CharmComparison
                  setup={setup}
                  result={result}
                  catalog={catalog}
                  goal={goal}
                  charms={charms}
                  onCharm={onCharm}
                />
              )}
            </li>
          );
        })}
      </ol>
      {results.length > shown && (
        <button
          type="button"
          onClick={() => setShown(shown + PAGE)}
          className="w-full rounded-xl px-3 py-2 text-sm font-medium text-zinc-700 ring-1 ring-zinc-200 hover:text-zinc-950 hover:ring-zinc-300 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:text-zinc-300 dark:ring-zinc-800 dark:hover:text-white"
        >
          Show {Math.min(PAGE, results.length - shown)} more
        </button>
      )}
    </div>
  );
}

function CharmComparison({
  setup,
  result,
  catalog,
  goal,
  charms,
  onCharm,
}: {
  setup: Setup;
  result: RankedSetup;
  catalog: Catalog;
  goal: Goal;
  charms: string[];
  onCharm: (charm: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(5);
  const { weapon, base, charm } = result;
  const options = useMemo(
    () => compareCharms({ ...setup, weapon, base, charm }, catalog, [...charms, setup.charm], goal),
    [setup, weapon, base, charm, catalog, goal, charms],
  );
  const plain = options.find((row) => !row.charm);
  const name = (value: string) => catalog.charms.get(value)?.name ?? 'No charm';
  const needle = normalizeSearchText(query).replaceAll(' ', '');
  const filtered = options.filter(
    (row) => row.charm && normalizeSearchText(name(row.charm)).replaceAll(' ', '').includes(needle),
  );
  const unit =
    goal.kind === 'gold' || goal.kind === 'points'
      ? goal.kind + ' per hunt'
      : goal.kind === 'mouse'
        ? 'Target catches per hunt'
        : 'Catches per hunt';
  const digits = goal.kind === 'mouse' ? 2 : goal.kind === 'catches' ? 1 : 0;
  const display = (value: number) => (digits ? percent(value, digits) : formatNumber(value));
  const rows = filtered.slice(0, limit);
  if (plain) rows.unshift(plain);
  return (
    <div className="col-span-full min-w-0 border-t border-(--line) pt-3 text-sm">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">{unit}</p>
          {digits > 0 && <p className="text-xs text-(--muted)">Changes are in percentage points.</p>}
        </div>
        {options.length > 7 && (
          <input
            className={clsx(fieldClasses, 'max-w-56')}
            value={query}
            type="search"
            aria-label="Filter charms"
            placeholder="Find a charm"
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(5);
            }}
          />
        )}
      </div>
      <ul className="divide-y divide-(--line)">
        {rows.map((row) => {
          const amount = shownScore(row, goal);
          const change = plain ? amount - shownScore(plain, goal) : undefined;
          return (
            <li key={row.charm} className="flex items-center justify-between gap-3 py-2">
              <button
                type="button"
                title={row.charm ? 'Use this charm' : 'Use no charm'}
                className="flex min-w-0 items-center gap-2 text-left source-link"
                onClick={() => onCharm(row.charm)}
              >
                {row.charm && <GameImage src={itemImageUrl(row.charm)} width={26} height={26} />}
                <span>{name(row.charm)}</span>
              </button>
              <div className={clsx('shrink-0 text-end tabular-nums', !row.charm && 'pr-14')}>
                <strong>{display(amount)}</strong>
                {row.charm && change !== undefined && (
                  <span className="ml-2 inline-block min-w-12 text-(--muted)">
                    {change === 0
                      ? 'Tied'
                      : (change > 0 ? '+' : '−') +
                        (digits ? Math.abs(change).toFixed(digits) : display(Math.abs(change)))}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {!filtered.length && (
        <p className="mt-2 text-(--muted)">{query ? 'No matching charms.' : 'No charm data for this setup.'}</p>
      )}
      {filtered.length > limit && (
        <button type="button" className={styles.compare} onClick={() => setLimit(limit + 10)}>
          Show {Math.min(10, filtered.length - limit)} more of {formatNumber(filtered.length)} charms
        </button>
      )}
    </div>
  );
}
