'use client';
import { Input } from '@/components/ui/input';
import { CampImport } from '@/components/field-guide/camp-import';
import type { OwnedItems } from '@/lib/hunt-setup/camp';
export type { OwnedItems } from '@/lib/hunt-setup/camp';
import { SavedPicker } from '@/components/field-guide/saved-setups';

import { AddGear } from './add-gear';
import { itemAbbreviations } from '@/lib/item-abbreviations';
import { normalizeSearchText } from '@/lib/normalize-search-text';
import { TargetPicker } from '../catch-rate-estimator/target-picker';
import { estimateParams, sameHunt, catchAdvice, missingTarget, catchesPer100 } from '@/lib/hunt-setup/objective';
import { encounterRequirement } from '@/lib/encounter';
import { percent } from '@/lib/hunt-setup/share';
import { Bonuses } from '../catch-rate-estimator/bonuses';
import { TrapStats } from '@/components/trap-stat';
import { Examples } from '../catch-rate-estimator/examples';
import styles from '../catch-rate-estimator/setup.module.css';
import { SectionHeading } from '@/components/section-heading';
import clsx from 'clsx';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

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
  tiedForBest,
  type Goal,
  type RankedSetup,
} from '@/lib/catch-rate/best-setup';
import {
  ITEM_PARAMS,
  NO_ITEMS,
  OWNED_KINDS as KINDS,
  isEmpty,
  knownItems,
  ownedFromParams,
  ownedToStorage,
  parseOwned,
  sameItems,
  settingsFromParams,
  settingsToParams,
  type Settings,
} from '@/lib/hunt-setup/best-setup-link';
import type { Catalog } from '@/lib/catch-rate/data';
import { readSaved, useBrowserValue, useSaved, useSavedQuery, writeSaved } from '@/lib/hunt-setup/saved';
import { findPopulation, setupForTarget, type Extras, type Setup } from '@/lib/catch-rate/engine';
import {
  BONUS_LIMITS,
  EMPTY_SETUP,
  ESTIMATOR_STORAGE_KEY,
  hasTrap,
  applyChanges,
  cheeseType,
  overlayOnSaved,
  setupFromParams,
} from '@/lib/hunt-setup/options';
import { itemImageUrl } from '@/lib/image-urls';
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
  useCatchRateCatalog,
  useItemOptions,
  JumpToResults,
  NoDataHint,
  startOverClasses,
} from '../catch-rate-estimator/fields';
import { checkboxClasses } from '@/components/ui/checkbox-classes';

const SETUP_KEY = 'mouse.rip:best-setup';
const OWNED_KEY = 'mouse.rip:owned-items';
const PAGE = 25;
const CATCHES: Goal = { kind: 'catches' };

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

/** A shared link wins; without one, pick up where this device left off. */
export function BestSetupFromUrl() {
  const params = useSearchParams();
  const storedSetup = useSaved(SETUP_KEY);
  const storedOwned = useSaved(OWNED_KEY);
  const link = new URLSearchParams(params.toString());
  const linked = link.has('location') || link.has('aim') || link.has('target');
  const ready = storedSetup !== null && storedOwned !== null;
  // A link that names only the place (a location page's "Best setup here") keeps the hunter's charm, shield and
  // bonuses; the tool's own links always carry a cheese. A link from elsewhere on the site that does name a
  // cheese, such as a mouse page's, asks for the same with keep=1.
  const keepsSettings = linked && ready && (!link.has('cheese') || link.get('keep') === '1');
  const merged = keepsSettings ? overlayOnSaved(storedSetup, link) : link;
  if (link.has('aim') && !link.has('target')) merged.delete('target');
  const initial = linked
    ? settingsFromParams(merged)
    : ready && storedSetup
      ? settingsFromParams(new URLSearchParams(storedSetup))
      : undefined;
  // MouseHunt Improved keeps long gear lists out of HTTP requests. Read the fragment
  // alongside the saved items before mounting the calculator, then clear it like older links.
  const hash = useBrowserValue(() => window.location.hash) ?? '';
  const fragment = new URLSearchParams(hash.slice(1));
  const linkedItems = ownedFromParams(fragment) ?? ownedFromParams(link);
  const saved = ready ? parseOwned(storedOwned) : null;
  return (
    <BestSetup
      key={ready ? 'ready' : 'server'}
      initial={initial}
      inheritedCharm={keepsSettings && link.has('target') && !link.has('charm')}
      linkedItems={linkedItems}
      saved={saved}
      syncUrl={ready}
    />
  );
}

/** A list to go back to: the one a link replaced, or the one before every tick was set or cleared at once. */
interface Undo {
  items: OwnedItems;
  of: 'link' | 'all';
  mineOnly?: boolean;
}

export function BestSetup({
  initial,
  inheritedCharm,
  linkedItems,
  saved,
  syncUrl,
}: {
  initial?: Settings;
  inheritedCharm?: boolean;
  linkedItems?: OwnedItems | null;
  saved?: ReturnType<typeof parseOwned>;
  syncUrl: boolean;
}) {
  const { data: catalog, failed, retry } = useCatchRateCatalog();
  // Keep the original link across address cleanup and retries. Don't replace saved items until
  // the catalog confirms the link has at least one usable weapon and base.
  const [opening] = useState({ initial, inheritedCharm, linkedItems, saved });
  useEffect(() => {
    if (!syncUrl) return;
    const url = new URL(window.location.href);
    const fragment = new URLSearchParams(url.hash.slice(1));
    if (ITEM_PARAMS.some((param) => fragment.has(param))) url.hash = '';
    if (ITEM_PARAMS.some((param) => url.searchParams.has(param))) {
      for (const param of ITEM_PARAMS) url.searchParams.delete(param);
    }
    if (url.href !== window.location.href) window.history.replaceState(null, '', url);
  }, [syncUrl]);

  if (!catalog || !syncUrl) return <CatalogStatus failed={failed} retry={retry} />;
  const linked = opening.linkedItems;
  const known = linked && knownItems(linked, catalog);
  const usable = known?.weapons.length && known.bases.length ? linked : null;
  return (
    <>
      {linked && !usable && (
        <p role="status" className="mb-4 text-sm text-(--muted)">
          Couldn’t match a weapon and base from this link. Your item list hasn’t changed.
        </p>
      )}
      <LoadedSetup
        catalog={catalog}
        initial={opening.initial}
        inheritedCharm={opening.inheritedCharm}
        linked={usable}
        saved={opening.saved}
      />
    </>
  );
}

function LoadedSetup({
  catalog,
  initial,
  inheritedCharm,
  linked,
  saved,
}: {
  catalog: Catalog;
  initial?: Settings;
  inheritedCharm?: boolean;
  linked?: OwnedItems | null;
  saved?: ReturnType<typeof parseOwned>;
}) {
  const [settings, setSettings] = useState<Settings>(() => {
    if (!initial) return { setup: { ...EMPTY_SETUP }, goal: { kind: 'catches' }, tryCharms: false };
    if (inheritedCharm && initial.goal.kind === 'mouse') {
      const setup = applyChanges(catalog, initial.setup, {});
      return { ...initial, setup: setupForTarget(setup, catalog, initial.goal.mouse) ?? setup };
    }
    return initial;
  });
  // The hunter's ticked items, and whether the search is down to them. The two are kept apart so that looking at
  // every item and coming back doesn't cost them the list.
  const [items, setItems] = useState<OwnedItems>(linked ?? saved?.items ?? NO_ITEMS);
  const [mineOnly, setMineOnly] = useState(linked ? true : (saved?.mineOnly ?? false));
  const [undo, setUndo] = useState<Undo | null>(() =>
    linked && saved && !sameItems(linked, saved.items) ? { items: saved.items, of: 'link' } : null,
  );
  const [imported, setImported] = useState(Boolean(linked));

  useEffect(() => {
    // Nothing ticked and nothing saved before: leave storage alone.
    if (!mineOnly && isEmpty(items) && !readSaved(OWNED_KEY)) return;
    writeSaved(OWNED_KEY, ownedToStorage(items, mineOnly));
  }, [items, mineOnly]);

  // A link may name only a location; fill in a valid stage and cheese. Memoised so the search below runs when the
  // settings change and not on every render (each address update re-renders this).
  const complete = useMemo(() => {
    if (!settings.setup.location) return settings;
    const setup = applyChanges(catalog, settings.setup, {});
    return { ...settings, setup };
  }, [catalog, settings]);

  useSavedQuery(SETUP_KEY, settingsToParams(complete).toString());

  // A link or a saved list can name an item newer than the game data. The form shows, counts, and searches only
  // the items the data has, so "Searching your 12 weapons" is the number searched.
  const known = useMemo(() => knownItems(items, catalog), [catalog, items]);

  return (
    <BestSetupForm
      catalog={catalog}
      settings={complete}
      onChange={setSettings}
      items={known}
      mineOnly={mineOnly}
      onMineOnly={setMineOnly}
      onItems={(next, action) => {
        // Ticking or clearing everything at once can be taken back; a single tick after that settles it.
        setUndo(action ? { items, of: 'all', mineOnly } : null);
        setImported(false);
        // A tick or a paste edits only the items the catalog can show. Keep newer gear for the next data update.
        if (action === 'replace') return setItems(next);
        const updated = { ...next };
        for (const { key } of KINDS) {
          const unknown = items[key].filter((type) => !catalog[key].has(type));
          if (unknown.length) updated[key] = [...next[key], ...unknown];
        }
        setItems(updated);
      }}
      imported={imported}
      undo={undo}
      onUndo={() => {
        if (!undo) return;
        setImported(false);
        setItems(undo.items);
        if (undo.mineOnly !== undefined) setMineOnly(undo.mineOnly);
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
  onItems: (items: OwnedItems, action?: 'bulk' | 'replace') => void;
  imported: boolean;
  undo: Undo | null;
  onUndo: () => void;
}) {
  const { setup, goal, tryCharms, bis = false } = settings;
  // Null while every item in the game is being searched.
  const owned = mineOnly ? items : null;
  const options = useItemOptions(catalog, setup);
  const lastEstimate = useSaved(ESTIMATOR_STORAGE_KEY);
  const recent = useMemo(() => {
    if (!lastEstimate) return;
    const saved = setupFromParams(new URLSearchParams(lastEstimate));
    const location = catalog.locationName.get(saved.location);
    if (location && hasTrap(saved)) return { setup: saved, location };
  }, [catalog, lastEstimate]);
  const setSetup = (next: Setup) =>
    onChange({
      ...settings,
      setup: next,
      pin: settings.pin && sameHunt(next, settings.pin) ? settings.pin : undefined,
    });
  const setExtra = <K extends keyof Extras>(key: K, value: Extras[K]) =>
    setSetup({ ...setup, extras: { ...setup.extras, [key]: value } });

  const inventory = useMemo(() => {
    const known = (list: string[], map: Map<string, unknown>) => [...new Set(list)].filter((type) => map.has(type));
    return {
      preferred: { weapons: new Set(items.weapons), bases: new Set(items.bases) },
      weapons: owned ? known(owned.weapons, catalog.weapons) : [...catalog.weapons.keys()],
      bases: owned ? known(owned.bases, catalog.bases) : [...catalog.bases.keys()],
      charms: owned ? known(owned.charms, catalog.charms) : [...catalog.charms.keys()],
    };
  }, [catalog, owned, items]);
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
  const results = searchable && found?.wanted === wanted ? found.results : [];
  const target = goal.kind === 'mouse' ? goal.mouse : '';
  const name = catalog.mice.get(target)?.name ?? 'the target';
  const problem = !population
    ? 'No attraction data for this cheese here'
    : !pairs
      ? 'No weapons or bases to try'
      : target && !population.mice.some((row) => row.type === target)
        ? missingTarget(catalog, target)
        : target
          ? `No tested setup can catch ${name}. ${catchAdvice(catalog, target, setup)}`
          : goal.kind === 'gold' || goal.kind === 'points'
            ? `No tested setup earns ${goal.kind} here.`
            : 'No tested setup can catch these mice. Try a different weapon or charm.';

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
                onItems(owned, 'replace');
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
        <WhereFields catalog={catalog} setup={setup} onChange={setSetup} />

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
                ['catchRate', 'Highest catch rate'],
              ] as const
            ).map(([kind, title]) => (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={goal.kind === kind}
                tabIndex={goal.kind === kind ? 0 : -1}
                disabled={kind === 'mouse' && !population && goal.kind !== 'mouse'}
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
                  'rounded-xl px-3 py-2 text-left ring-1 transition disabled:cursor-not-allowed disabled:opacity-50',
                  // The fifth choice takes the whole last row, so the grid has no empty corner.
                  kind === 'catchRate' && 'col-span-2',
                  goal.kind === kind
                    ? 'bg-pink-50 ring-2 ring-pink-600 dark:bg-pink-950/50 dark:ring-pink-400'
                    : 'bg-white ring-zinc-200 hover:ring-zinc-300 dark:bg-white/5 dark:ring-zinc-700',
                )}
              >
                <span className="block text-sm font-semibold text-zinc-900 dark:text-white">{title}</span>
              </button>
            ))}
          </div>
          {goal.kind === 'mouse' && (
            <TargetPicker
              label="Mouse"
              catalog={catalog}
              value={goal.mouse}
              population={population}
              onChange={(mouse) =>
                onChange({ ...settings, goal: mouse ? { kind: 'mouse', mouse } : { kind: 'catches' } })
              }
            />
          )}
          {goal.kind === 'gold' && (
            <p className={hintClasses}>Gold from catches before bait and charm costs. Excludes loot.</p>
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
          <div className="mt-3 grid grid-cols-2 gap-3">
            <NumberField
              stat="power_bonus"
              fractional
              label="Power bonus %"
              value={setup.bonusPower || undefined}
              min={BONUS_LIMITS.power.min}
              max={BONUS_LIMITS.power.max}
              onChange={(value) => setSetup({ ...setup, bonusPower: value ?? 0 })}
            />
            <NumberField
              stat="luck"
              fractional
              label="Luck"
              value={setup.bonusLuck || undefined}
              min={BONUS_LIMITS.luck.min}
              max={BONUS_LIMITS.luck.max}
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
          {searching || !setup.location
            ? ''
            : results[0]
              ? `${tiedForBest(results, goal) > 1 ? 'Tied for best' : 'Best setup'}${target ? ' for ' + name : ''}: ${catalog.weapons.get(results[0].weapon)?.name} with ${catalog.bases.get(results[0].base)?.name}${results[0].charm ? ' and ' + catalog.charms.get(results[0].charm)?.name : ''}. ${pillLabel(results[0], goal)}. ${formatNumber(results.length)} setups ranked.`
              : problem.endsWith('.')
                ? problem
                : problem + '.'}
        </Announce>
        {!setup.location ? (
          <Examples catalog={catalog} setup={setup} rank onChange={setSetup} />
        ) : searching ? (
          <p className="text-sm text-(--muted)">Ranking setups…</p>
        ) : (
          <Results
            catalog={catalog}
            setup={setup}
            goal={goal}
            bis={bis}
            pin={settings.pin}
            problem={problem}
            emptyGear={!pairs}
            onIncludeAll={
              mineOnly
                ? () => {
                    onMineOnly(false);
                    document.getElementById('results')?.focus();
                  }
                : undefined
            }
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
  onItems: (items: OwnedItems, action?: 'bulk' | 'replace') => void;
  imported: boolean;
  undo: Undo | null;
  onUndo: () => void;
}) {
  const [kind, setKind] = useState<(typeof KINDS)[number]['key']>('weapons');
  const [query, setQuery] = useState('');
  const [tickedOnly, setTickedOnly] = useState(false);
  const tickedFilter = useRef<HTMLInputElement>(null);
  const whichItems = useRef<HTMLDivElement>(null);
  // Undo removes its own button. Continue at the choice it restores, or focus returns to the top of the page.
  const undone = useRef(false);
  useLayoutEffect(() => {
    if (!undone.current) return;
    undone.current = false;
    whichItems.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  });
  const undoHere = () => {
    undone.current = true;
    onUndo();
  };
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
  const set = (types: string[], everyShown = false) =>
    onItems({ ...items, [kind]: types }, everyShown ? 'bulk' : undefined);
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
              <button type="button" className={linkClasses} onClick={undoHere}>
                Use my saved items instead
              </button>
            </>
          )}
        </p>
      </div>
      <div
        ref={whichItems}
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
              'rounded-xl px-1 py-2 text-sm font-medium ring-1 transition',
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
          onItems(next, 'bulk');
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
            <button type="button" className={clsx(linkClasses, 'ml-auto')} onClick={undoHere}>
              Undo
            </button>
          )}
        </div>
      )}
      {mineOnly && (editing || !hasTrap) && (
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
                  'rounded-md px-3 py-1 text-sm font-medium transition',
                  kind === key
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-950 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white',
                )}
              >
                {label} <span className="text-xs font-normal tabular-nums">{formatNumber(items[key].length)}</span>
              </button>
            ))}
          </div>
          <Input
            type="search"
            aria-label={`Find ${kind}`}
            placeholder={`Find ${kind}`}

            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="flex flex-wrap gap-3 text-sm">
            <button
              type="button"
              disabled={!shown.some((item) => !mine.has(item.type))}
              className="font-medium text-pink-700 enabled:hover:text-pink-900 disabled:opacity-50 dark:text-pink-300 dark:enabled:hover:text-pink-200"
              onClick={() => set([...new Set([...mine, ...shown.map((item) => item.type)])], true)}
            >
              Tick all{filtered ? ' shown' : ''}
            </button>
            <button
              type="button"
              disabled={!shown.some((item) => mine.has(item.type))}
              className="font-medium text-pink-700 enabled:hover:text-pink-900 disabled:opacity-50 dark:text-pink-300 dark:enabled:hover:text-pink-200"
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
                ref={tickedFilter}
                checked={tickedOnly}
                onChange={(event) => setTickedOnly(event.target.checked)}
                className={checkboxClasses}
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
                    onChange={(event) => {
                      // Unticking a filtered row removes it, along with the keyboard focus.
                      if (tickedOnly && !event.target.checked) {
                        const row = event.currentTarget.closest('li');
                        const neighbor = row?.nextElementSibling ?? row?.previousElementSibling;
                        const next = neighbor?.querySelector('input') ?? tickedFilter.current;
                        next?.focus();
                      }
                      set(event.target.checked ? [...mine, item.type] : [...mine].filter((type) => type !== item.type));
                    }}
                    className={checkboxClasses}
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
    return `${formatNumber(shownScore(result, goal))} ${goal.kind} per hunt`;
  if (goal.kind === 'catchRate') return `${percent(shownScore(result, goal))} catch rate`;
  if (goal.kind === 'mouse') return `${percent(result.target!.catches, 2)} per hunt`;
  return `${percent(shownScore(result, goal))} catches per hunt`;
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
  problem,
  emptyGear,
  onIncludeAll,
  pin,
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
  problem: string;
  emptyGear: boolean;
  onIncludeAll?: () => void;
  pin?: Setup;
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
        <p className="text-base font-medium text-zinc-900 dark:text-white">{problem}</p>
        {emptyGear && <p className="mt-1 text-sm text-(--muted)">Add a weapon and a base under Your items.</p>}
        {onIncludeAll && (
          <button type="button" className={styles.compare} onClick={onIncludeAll}>
            Include unowned equipment
          </button>
        )}
      </div>
    );
  }

  const targetName = goal.kind === 'mouse' ? catalog.mice.get(goal.mouse)?.name : undefined;
  const name = (map: Map<string, { name: string }>, type: string) => map.get(type)?.name ?? type;
  const tied = tiedForBest(results, goal);
  const ranks = sharedRanks(results, goal);
  const earnings = goal.kind === 'points' || goal.kind === 'gold';
  // Ranked by catch rate, each row leads with it, and catches per hunt (which count attraction too) come second.
  const byRate = goal.kind === 'catchRate';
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
            : byRate
              ? 'Ranked by catch rate, the share of the mice you attract that you catch.'
              : 'Ranked by catches per hunt, including attraction.'}
        {goal.kind === 'mouse' && encounterRequirement(goal.mouse) && ' ' + encounterRequirement(goal.mouse)}
        {tied > 1 && (tied === results.length ? ' All listed setups tie.' : ` The top ${formatNumber(tied)} tie.`)}
      </p>
      <ol className="space-y-2">
        {results.slice(0, shown).map((result, index) => {
          const link = estimateParams(
            { ...setup, weapon: result.weapon, base: result.base, charm: result.charm },
            goal.kind === 'mouse' ? goal.mouse : null,
            pin,
          );
          const key = `${result.weapon}|${result.base}|${result.charm}`;
          // The number the list is ranked and its ties are counted on, so rows that tie read the same.
          const amount = earnings
            ? shownScore(result, goal).toString()
            : percent(shownScore(result, goal), goal.kind === 'mouse' ? 2 : 1);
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
                  {result.target ? (
                    <>
                      <strong>{catchesPer100(result.target.catches)}</strong> per 100 hunts
                      <span className="block">{percent(result.target.attraction, 2)} attraction per hunt</span>
                      <span className="block">{rate} catch if attracted</span>
                    </>
                  ) : (
                    <>
                      <strong>{earnings ? formatNumber(Number(amount)) : amount}</strong>
                      {earnings ? heading : byRate ? 'catch rate' : 'catches per hunt'}
                      <span className="block">
                        {byRate ? `${percent(shownScore(result, CATCHES))} catches per hunt` : `${rate} catch rate`}
                      </span>
                    </>
                  )}
                </p>
                <Link href={`/catch-rate-estimator?${link.toString()}`} className={styles.compare}>
                  {pin && goal.kind === 'mouse' ? 'Compare setups' : 'See each mouse'}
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
          className="w-full rounded-xl px-3 py-2 text-sm font-medium text-zinc-700 ring-1 ring-zinc-200 hover:text-zinc-950 hover:ring-zinc-300 dark:text-zinc-300 dark:ring-zinc-800 dark:hover:text-white"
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
      ? (goal.kind === 'gold' ? 'Gold' : 'Points') + ' per hunt'
      : goal.kind === 'mouse'
        ? 'Target catches per hunt'
        : goal.kind === 'catchRate'
          ? 'Catch rate'
          : 'Catches per hunt';
  const digits = goal.kind === 'mouse' ? 2 : goal.kind === 'catches' || goal.kind === 'catchRate' ? 1 : 0;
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
          <Input
            className="max-w-56"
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
