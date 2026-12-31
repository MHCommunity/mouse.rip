/** What a mouse page adds from data the rest of the site already has: recipes, adventures, power, local guides. */

import recipes from '@/data/generated/recipes.json';
import adventureRecords from '@/data/adventures.json';
import lookup from '@/data/generated/name-lookup.json';
import { localResourcesFor } from './location-details';

type Requirement = { kind: string; type?: string; name: string };
type Task = { mode: string; number: number; requirements: Requirement[] };
export type UnlockingRecipe = {
  name: string;
  result: { type: string; name: string };
  unlock?: { minimum: number; tasks: Task[] };
};

export interface RecipeUnlock {
  result: { type: string; name: string };
  /** The recipes for this result that the catch unlocks, by name. */
  recipes: string[];
  /** What else the unlock asks for, when it's more than catching this mouse once. */
  detail?: string;
}

const and = new Intl.ListFormat('en', { type: 'conjunction' });
const or = new Intl.ListFormat('en', { type: 'disjunction' });
const times = (count: number) => (count === 1 ? '' : ` ${count.toLocaleString('en-US')} times`);
const catches = (task: Task, mouse: string) =>
  task.mode === 'catch' && task.requirements.some((entry) => entry.kind === 'mouse' && entry.type === mouse);

/**
 * "Catch it 3 times", "Catch it with Endless Labyrinth Trap armed", "Catch it and Defender Mouse", or "Catch it,
 * Elub Lich Mouse, or Derr Lich Mouse" when any one of the catches is enough. Nothing for a single plain catch.
 */
function unlockDetail(unlock: NonNullable<UnlockingRecipe['unlock']>, own: Task): string | undefined {
  const gear = own.requirements.filter((entry) => entry.kind !== 'mouse').map((entry) => entry.name);
  const others = unlock.tasks
    .filter((task) => task !== own && task.mode === 'catch')
    .flatMap((task) => {
      const mouse = task.requirements.find((entry) => entry.kind === 'mouse');
      return mouse ? [mouse.name + times(task.number)] : [];
    });
  if (own.number === 1 && !gear.length && !others.length) return undefined;
  const self = 'it' + times(own.number) + (gear.length ? ` with ${and.format(gear)} armed` : '');
  if (!others.length) return 'Catch ' + self;
  const subjects = [self, ...others];
  if (unlock.minimum <= 1) return 'Catch ' + or.format(subjects);
  if (unlock.minimum >= unlock.tasks.length) return 'Catch ' + and.format(subjects);
  return `Catch any ${unlock.minimum} of these: ${and.format(subjects)}`;
}

/** The recipes a catch of this mouse unlocks, one entry per result (and per condition, if its recipes differ). */
export function recipeUnlocksFor(mouse: string, list: UnlockingRecipe[] = recipes): RecipeUnlock[] {
  const found = new Map<string, RecipeUnlock>();
  for (const recipe of list) {
    const own = recipe.unlock?.tasks.find((task) => catches(task, mouse));
    if (!recipe.unlock || !own) continue;
    const detail = unlockDetail(recipe.unlock, own);
    const key = recipe.result.type + '|' + (detail ?? '');
    const entry = found.get(key);
    if (entry) entry.recipes.push(recipe.name);
    else found.set(key, { result: recipe.result, recipes: [recipe.name], detail });
  }
  return [...found.values()].sort((a, b) => a.result.name.localeCompare(b.result.name));
}

/** The adventure items (by type) that name this mouse as one to catch. */
export function adventureTypesFor(
  mouse: string,
  records: Record<string, { areas?: string[]; mice?: { type: string }[] }> = adventureRecords,
): string[] {
  return Object.entries(records)
    .filter(([, record]) => record.mice?.some((entry) => entry.type === mouse))
    .map(([type]) => type);
}

/** A mouse's power and its rank among all mice, strongest first. Mice with the same power share a rank. */
export function powerRank(
  mice: Iterable<{ type: string; power: number }>,
  mouse: string,
): { power: number; rank: number; total: number } | undefined {
  const all = [...mice];
  const power = all.find((entry) => entry.type === mouse)?.power;
  if (power === undefined || !Number.isFinite(power)) return undefined;
  const stronger = all.filter((entry) => entry.power > power).length;
  return { power, rank: stronger + 1, total: all.length };
}

/** The site's own guides and calculators for a location (by its name), as the location page lists them. */
export function onSiteGuidesFor(locationName: string) {
  const slug = (lookup.location as Record<string, string>)[locationName.toLowerCase()];
  if (!slug) return { slug: undefined, resources: [] };
  const { localTool, localResources } = localResourcesFor(slug, true);
  const resources = [...(localTool ? [localTool] : []), ...localResources].filter(
    (resource) => resource.url.startsWith('/') && !resource.url.startsWith('//'),
  );
  return { slug, resources };
}
