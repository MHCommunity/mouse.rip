import { compactSearchText, hasSearchWords, searchWords } from './normalize-search-text';

export type Part = { type: string; name: string; quantity: number; source?: string; area?: string };
export type Recipe = {
  type: string;
  name: string;
  result: { name: string; type: string };
  quantity: number;
  ingredients: Part[];
  ingredient_source: string;
};
export const itemPath = (type: string) => '/items/' + type.replaceAll('_', '-');

// The first result supplies the live ingredient list. Prefer an exact recipe, then the same output from
// another recipe, before partial matches ("Ultimate Luck Charm" for "Ultimate Charm") and ingredient uses.
export function findRecipes(recipes: Recipe[], query: string) {
  const words = searchWords(query);
  const exact = words.join('');
  const matches = (name: string) =>
    words.length ? hasSearchWords(compactSearchText(name), words) : name.includes(query.trim());
  type Match = { recipe: Recipe; detail?: string };
  const named: Match[] = [];
  const makes: Match[] = [];
  const outputs: Match[] = [];
  const uses: Match[] = [];
  for (const recipe of recipes) {
    if (matches(recipe.name) || matches(recipe.result.name)) {
      const detail = recipe.name.includes(recipe.result.name) ? undefined : 'Makes ' + recipe.result.name;
      const match = { recipe, detail };
      if (exact && compactSearchText(recipe.name) === exact) named.push(match);
      else if (exact && compactSearchText(recipe.result.name) === exact) makes.push(match);
      else outputs.push(match);
    } else {
      const ingredient = recipe.ingredients.find((part) => matches(part.name));
      if (ingredient) uses.push({ recipe, detail: 'Uses ' + ingredient.name });
    }
  }
  return [...named, ...makes, ...outputs, ...uses];
}

export type Branch = {
  part: Part;
  choices: Recipe[];
  recipe?: Recipe;
  batches: number;
  children: Branch[];
};

// A choice is shared wherever an ingredient appears. An empty string means to
// use the intermediate directly, even when there is only one way to craft it.
export function materials(
  recipe: Recipe,
  count: number,
  recipes: Recipe[],
  expand: boolean,
  choices: Record<string, string> = {},
) {
  const batches = Math.ceil(count / recipe.quantity);
  const parts = new Map<string, Part>();
  const surplus = new Map<string, number>();
  const steps = new Map<string, { recipe: Recipe; batches: number }>();
  // A plain loop: Object.groupBy is missing in Safari before 17.4, and this runs in the browser.
  const recipesFor = new Map<string, Recipe[]>();
  for (const entry of recipes) {
    const made = recipesFor.get(entry.result.type);
    if (made) made.push(entry);
    else recipesFor.set(entry.result.type, [entry]);
  }

  function add(entry: Recipe, times: number, parents: Set<string>): Branch[] {
    return entry.ingredients.map((ingredient) => {
      const part = { ...ingredient, quantity: ingredient.quantity * times };
      const { type, quantity } = part;
      const options = parents.has(type) ? [] : (recipesFor.get(type) ?? []);
      const selected = Object.hasOwn(choices, type)
        ? options.find((r) => r.type === choices[type])
        : options.length === 1
          ? options[0]
          : undefined;
      const sub = expand ? selected : undefined;
      if (!sub) {
        parts.set(type, { ...part, quantity: quantity + (parts.get(type)?.quantity ?? 0) });
        return { part, choices: options, batches: 0, children: [] };
      }
      // Spend leftovers from an earlier branch before rounding up another batch.
      const remaining = quantity - (surplus.get(type) ?? 0);
      const needed = Math.max(0, Math.ceil(remaining / sub.quantity));
      surplus.set(type, needed * sub.quantity - remaining);
      const children = needed ? add(sub, needed, new Set([...parents, type])) : [];
      if (needed) steps.set(sub.type, { recipe: sub, batches: (steps.get(sub.type)?.batches ?? 0) + needed });
      return { part, choices: options, recipe: sub, batches: needed, children };
    });
  }
  const tree = add(recipe, batches, new Set([recipe.result.type]));
  return { batches, output: recipe.quantity * batches, parts: [...parts.values()], steps: [...steps.values()], tree };
}
