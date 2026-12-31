import rawRecipes from '@/data/generated/recipes.json';
import { typeSlug } from './game-data-files';

interface Requirement {
  kind: string;
  id: number;
  type: string;
  name: string;
}

interface UnlockTask {
  mode: string;
  number: number;
  requirements: Requirement[];
}

export interface RecipeUnlockSource {
  type: string;
  name: string;
  unlock: { minimum: number; tasks: UnlockTask[] };
}

/** Text, or a name with the page it links to. Pages render it as links and Markdown as `[name](href)`. */
export type UnlockPart = string | { text: string; href: string };

const GEAR = new Set(['weapon', 'base', 'bait']);

function link(requirement: Requirement): UnlockPart {
  if (requirement.type === 'any') return requirement.name.toLowerCase();
  const section = requirement.kind === 'mouse' ? 'mice' : 'items';
  return { text: requirement.name, href: `/${section}/${typeSlug(requirement.type)}` };
}

/** "SUPER|brie+ and Rift Base", with links. */
function joined(parts: UnlockPart[][], type: 'conjunction' | 'disjunction'): UnlockPart[] {
  // Placeholders keep Intl's separators ("A, B, and C") while each item stays a list of parts.
  const format = new Intl.ListFormat('en', { style: 'long', type });
  return format
    .formatToParts(parts.map((_, index) => String(index)))
    .flatMap((part) => (part.type === 'element' ? parts[Number(part.value)] : [part.value]));
}

const times = (count: number) => (count > 1 ? [` ${count} times`] : []);

/** One task, after "Unlocks after you": "catch Dragon Mouse", "catch a mouse with Tribal Base armed". */
function taskText({ mode, number, requirements }: UnlockTask): UnlockPart[] {
  const mice = requirements.filter((requirement) => requirement.kind === 'mouse').map((mouse) => [link(mouse)]);
  const gear = requirements.filter((requirement) => GEAR.has(requirement.kind)).map((item) => [link(item)]);
  const others = requirements.filter((requirement) => !GEAR.has(requirement.kind) && requirement.kind !== 'mouse');
  switch (mode) {
    case 'catch': {
      const armed = gear.length ? [' with ', ...joined(gear, 'conjunction'), ' armed'] : [];
      if (mice.length) return ['catch ', ...joined(mice, 'disjunction'), ...armed, ...times(number)];
      return number > 1 ? [`catch ${number} mice`, ...armed] : ['catch a mouse', ...armed];
    }
    case 'baitstale': {
      const bait = requirements.filter((requirement) => requirement.type !== 'any').map((item) => [link(item)]);
      return bait.length
        ? ['let ', ...joined(bait, 'disjunction'), ' go stale', ...times(number)]
        : ['let your cheese go stale', ...times(number)];
    }
    case 'lootdrop':
      return [
        'get ',
        ...joined(
          others.map((item) => [link(item)]),
          'disjunction',
        ),
        ' as loot',
        ...times(number),
      ];
    case 'add_item':
      return [
        'get ',
        ...joined(
          others.map((item) => [link(item)]),
          'disjunction',
        ),
      ];
    default:
      return [];
  }
}

/** Neighbouring strings run together, so a renderer sees "catch " + link + " armed." and nothing finer. */
function merged(parts: UnlockPart[]): UnlockPart[] {
  const out: UnlockPart[] = [];
  for (const part of parts) {
    const last = out[out.length - 1];
    if (typeof part === 'string' && typeof last === 'string') out[out.length - 1] = last + part;
    else out.push(part);
  }
  return out;
}

/**
 * Tasks that differ only in which mouse, or which armed item, they name: "catch Elub Lich Mouse, Nerg Lich Mouse, or
 * Derr Lich Mouse" reads better than three "catch"es.
 */
function sharedCatch(tasks: UnlockTask[], type: 'conjunction' | 'disjunction'): UnlockPart[] | null {
  if (tasks.length < 2) return null;
  const [{ number }] = tasks;
  if (!tasks.every((task) => task.mode === 'catch' && task.number === number && task.requirements.length === 1))
    return null;
  const requirements = tasks.map((task) => task.requirements[0]);
  const names = requirements.map((requirement) => [link(requirement)]);
  const each = type === 'conjunction' && number > 1 ? [' each'] : [];
  if (requirements.every((requirement) => requirement.kind === 'mouse'))
    return ['catch ', ...joined(names, type), ...times(number), ...each];
  if (requirements.every((requirement) => GEAR.has(requirement.kind)))
    return [number > 1 ? `catch ${number} mice with ` : 'catch a mouse with ', ...joined(names, type), ' armed'];
  return null;
}

/**
 * What a hunter has to do before they can craft a recipe, as a sentence: "Unlocks after you catch Keeper's
 * Assistant Mouse." Null when the recipe is open from the start, or when the game's task isn't one this knows.
 */
export function unlockSentence(recipe: RecipeUnlockSource): UnlockPart[] | null {
  const { minimum, tasks } = recipe.unlock;
  if (!minimum || !tasks.length) return null;
  const texts = tasks.map(taskText);
  if (texts.some((text) => !text.length)) return null;
  const type = minimum === 1 ? 'disjunction' : 'conjunction';
  const list =
    minimum === 1 || minimum >= tasks.length
      ? (sharedCatch(tasks, type) ?? joined(texts, type))
      : [`do ${minimum} of these: `, ...joined(texts, 'conjunction')];
  return merged(['Unlocks after you ', ...list, '.']);
}

/** The text of a sentence without its links, for alt text, metadata, or a test. */
export function unlockText(parts: UnlockPart[]): string {
  return parts.map((part) => (typeof part === 'string' ? part : part.text)).join('');
}

const recipes = rawRecipes as RecipeUnlockSource[];
const byType = new Map(recipes.map((recipe) => [recipe.type, recipe]));

/** The unlock sentence for a recipe, by its type. */
export function recipeUnlock(type: string): UnlockPart[] | null {
  const recipe = byType.get(type);
  return recipe ? unlockSentence(recipe) : null;
}

/** Recipes that a catch with this weapon, base, or bait armed helps unlock, with their unlock sentences. */
export function recipesUnlockedBy(
  itemType: string,
  source: RecipeUnlockSource[] = recipes,
): { type: string; name: string; unlock: UnlockPart[] }[] {
  return source.flatMap((recipe) => {
    const armed = recipe.unlock.tasks.some(
      (task) =>
        task.mode === 'catch' &&
        task.requirements.some((requirement) => GEAR.has(requirement.kind) && requirement.type === itemType),
    );
    const unlock = armed && unlockSentence(recipe);
    return unlock ? [{ type: recipe.type, name: recipe.name, unlock }] : [];
  });
}
