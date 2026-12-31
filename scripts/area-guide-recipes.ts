// Prints the recipes whose name or ingredients match a pattern, with quantities and unlock tasks, from recipes.json,
// for quoting in the area guides.
//
//   bun scripts/area-guide-recipes.ts "queso|ember"

import recipes from '@/data/generated/recipes.json';

const pattern = new RegExp(process.argv[2] ?? '.', 'i');

interface Recipe {
  name: string;
  status: string;
  quantity: number;
  result: { type: string; name: string };
  unlock?: { tasks?: { mode: string; number: number; requirements: { name: string }[] }[] } | null;
  ingredients: { name: string; quantity: number }[];
}

for (const recipe of recipes as unknown as Recipe[]) {
  const text = [recipe.name, recipe.result.name, ...recipe.ingredients.map((ingredient) => ingredient.name)].join(' ');
  if (!pattern.test(text)) continue;
  const ingredients = recipe.ingredients.map((ingredient) => `${ingredient.quantity} ${ingredient.name}`).join(', ');
  const unlock = (recipe.unlock?.tasks ?? [])
    .map(
      (task) => `${task.mode} ${task.number}: ${task.requirements.map((requirement) => requirement.name).join(' or ')}`,
    )
    .join('; ');
  console.log(
    `- ${recipe.name} [${recipe.status}] → ${recipe.quantity} ${recipe.result.name} (/items/${recipe.result.type.replaceAll('_', '-')}): ${ingredients}${unlock ? ` UNLOCK ${unlock}` : ''}`,
  );
}
