import type { Item, Mouse } from 'mousehunt-api-types';
import type { IndexedItem, IndexedMouse } from '../src/lib/client-index';
import { minluck } from '../src/lib/catch-rate/engine.ts';

// Older snapshots used by the offline rebuild can lack fields present in fresh downloads.
type CatalogMouse = Pick<Mouse, 'id' | 'name' | 'type' | 'group' | 'wisdom' | 'points' | 'gold'> &
  Partial<Pick<Mouse, 'abbreviated_name' | 'subgroup' | 'minlucks' | 'effectivenesses' | 'environments'>>;

type CatalogItem = Pick<Item, 'id' | 'type' | 'name' | 'classification'> & Partial<Pick<Item, 'is_tradable' | 'tags'>>;

export function slimItem(item: CatalogItem): IndexedItem {
  return {
    id: item.id,
    name: item.name,
    type: item.type,
    classification: item.classification,
    tradable: item.is_tradable || undefined,
    tags: item.tags?.length ? item.tags : undefined,
  };
}

/**
 * Works out each mouse's minlucks with the site's own formula. The upstream figures are one too high in a few cells,
 * and this way the mouse pages, the minlucks table and the estimator all show the same number.
 */
export function setMinlucks(mice: Pick<Mouse, 'minlucks' | 'effectivenesses'>[]) {
  for (const mouse of mice) {
    // A new mouse can reach the catalog before the minimum luck sheet.
    mouse.minlucks ??= {};
    const { effectivenesses } = mouse;
    const power = effectivenesses?.power;
    if (!effectivenesses || !power || power <= 0) continue;
    for (const type of Object.keys(mouse.minlucks)) {
      if (!(type in effectivenesses)) continue;
      mouse.minlucks[type] = minluck(effectivenesses[type] / 100, power) ?? 0;
    }
  }
}

/**
 * A mouse as the client-side mouse index has it: what site search, the /mice browser, the minlucks table, and the
 * rank-up calculator need, without the descriptions and images that make the full file ~3MB.
 */
export function slimMouse(mouse: CatalogMouse): IndexedMouse {
  // Non-zero power-type effectivenesses, so the browser can work out what a mouse is weak to with bestPowerTypes()
  // rather than this script re-implementing the rule. `power` is the mouse's power stat, not a power type, so it
  // doesn't belong here.
  const eff: Record<string, number> = {};
  for (const [type, value] of Object.entries(mouse.effectivenesses ?? {})) {
    if ('power' !== type && value > 0) eff[type] = value;
  }
  const power = mouse.effectivenesses?.power;

  return {
    id: mouse.id,
    type: mouse.type,
    name: mouse.name,
    abbreviated_name: mouse.abbreviated_name,
    group: mouse.group,
    subgroup: mouse.subgroup,
    minlucks: mouse.minlucks ?? {},
    // For the rank-up calculator's "in catches of" answer, and the /mice browser's sort.
    wisdom: mouse.wisdom,
    points: mouse.points,
    gold: mouse.gold,
    // The mouse's power stat, for the minlucks table and the /mice browser's sort.
    power: power !== undefined && power > 0 ? power : undefined,
    eff: Object.keys(eff).length > 0 ? eff : undefined,
    // The game's ids for the areas it lives in, for the location, region, and event filters.
    env: mouse.environments?.length ? mouse.environments : undefined,
  };
}
