/**
 * Best Setup's settings as a link and as saved on the device, and a hunter's item list the same two ways.
 *
 * Kept apart from the page so each way in and out can be tested: what a link or a saved value turns into, and that
 * writing it and reading it back gives the same thing.
 */

import type { Goal } from '../catch-rate/best-setup';
import type { OwnedItems } from './camp';
import type { Catalog } from '../catch-rate/data';
import type { Setup } from '../catch-rate/engine';
import { setupFromParams } from './options';
import { estimateParams, readPin, sameHunt } from './objective';

/** The three lists a hunter owns, with the link parameter that carries each (own_weapons=a,b&own_bases=…). */
export const OWNED_KINDS = [
  { key: 'weapons', label: 'Weapons', param: 'own_weapons' },
  { key: 'bases', label: 'Bases', param: 'own_bases' },
  { key: 'charms', label: 'Charms', param: 'own_charms' },
] as const;

/**
 * The Markdown answer's names for the weapon and base lists (/best-setup.md?weapons=a,b&bases=c). The page reads
 * them too, so the same address with ".md" taken off shows the same search: those items, ranked by catch rate.
 */
const CALCULATION_LISTS = { weapons: 'weapons', bases: 'bases', charms: undefined } as const;

/** Every parameter that carries items, to take out of the address once the list is saved. */
export const ITEM_PARAMS: string[] = [...OWNED_KINDS.map(({ param }) => param), 'weapons', 'bases'];

export const NO_ITEMS: OwnedItems = { weapons: [], bases: [], charms: [] };

export const isEmpty = (items: OwnedItems) => OWNED_KINDS.every(({ key }) => items[key].length === 0);

/** The same items in each list, in any order. */
export const sameItems = (a: OwnedItems, b: OwnedItems) =>
  OWNED_KINDS.every(({ key }) => {
    const left = new Set(a[key]);
    const right = new Set(b[key]);
    return left.size === right.size && [...left].every((type) => right.has(type));
  });

/**
 * The items the game data has, each once. A link or a saved list can name an item newer than the data, and counting
 * it would promise a search of more items than are searched.
 */
export function knownItems(items: OwnedItems, catalog: Catalog): OwnedItems {
  const known = (list: string[], map: Map<string, unknown>) => [...new Set(list)].filter((type) => map.has(type));
  return {
    weapons: known(items.weapons, catalog.weapons),
    bases: known(items.bases, catalog.bases),
    charms: known(items.charms, catalog.charms),
  };
}

/** The saved list, and whether the search was down to it. The list is kept while every item is searched. */
export function parseOwned(stored: string): { items: OwnedItems; mineOnly: boolean } | null {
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

/** The list as parseOwned reads it back. */
export function ownedToStorage(items: OwnedItems, mineOnly: boolean): string {
  return JSON.stringify(mineOnly ? items : { ...items, all: true });
}

/** Items in a link, for MouseHunt Improved or a bookmarklet to send a hunter's own. */
export function ownedFromParams(params: URLSearchParams): OwnedItems | null {
  const list = ({ key, param }: (typeof OWNED_KINDS)[number]) => {
    const other = CALCULATION_LISTS[key];
    const values = params.get(param) || (other && params.get(other)) || '';
    return [
      ...new Set(
        values
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
      ),
    ];
  };
  const [weapons, bases, charms] = OWNED_KINDS.map(list);
  const items = { weapons, bases, charms };
  // A link with the parameters but nothing in them isn't a list to switch to.
  return isEmpty(items) ? null : items;
}

export interface Settings {
  setup: Setup;
  goal: Goal;
  tryCharms: boolean;
  bis?: boolean;
  pin?: Setup;
}

/** Every goal but "catches" (the default, left out of a link) and one mouse (which a link names with target=). */
const AIMS = ['catchRate', 'points', 'gold'] as const;

export function goalFromParams(params: URLSearchParams): Goal {
  const target = params.get('target');
  if (target) return { kind: 'mouse', mouse: target };
  const aim = params.get('aim');
  const known = AIMS.find((kind) => kind === aim);
  if (known) return { kind: known };
  // The Markdown answer ranks the items it is given by catch rate, and names no aim. Its address does the same here.
  const calculation = aim === null && (params.has(CALCULATION_LISTS.weapons) || params.has(CALCULATION_LISTS.bases));
  return { kind: calculation ? 'catchRate' : 'catches' };
}

export function settingsFromParams(params: URLSearchParams): Settings {
  const setup = { ...setupFromParams(params), manual: undefined };
  const pin = readPin(params);
  return {
    setup,
    ...(pin && sameHunt(pin, setup) && { pin }),
    goal: goalFromParams(params),
    bis: params.get('bis') === '1',
    tryCharms: params.get('try_charms') === '1',
  };
}

export function settingsToParams({ setup, goal, tryCharms, bis, pin }: Settings): URLSearchParams {
  // The weapon and base are what Best Setup finds, so they don't go in its link.
  const params = estimateParams({ ...setup, weapon: '', base: '' }, null, pin);
  if (goal.kind === 'mouse') params.set('target', goal.mouse);
  else if (goal.kind !== 'catches') params.set('aim', goal.kind);
  if (bis) params.set('bis', '1');
  if (tryCharms) params.set('try_charms', '1');
  return params;
}
