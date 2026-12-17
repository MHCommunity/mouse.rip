import { expect, test } from 'bun:test';
import items from '@/data/generated/game-items-search.json';
import potions from '@/data/generated/potions.json';
import titles from '@/data/generated/titles.json';
import store from '@/data/generated/store.json';
import found from '@/data/generated/item-found-in.json';
import { packIndex, recipeNotes } from '@/lib/item-records';
import { requirePotions, storeRewards } from '../scripts/update-data.js';
const byType = new Map(items.map((t) => [t.type, t]));
test('documented trap ingredients and potion inputs, outputs and ranks resolve', () => {
  for (const record of Object.values(recipeNotes)) {
    for (const part of record.ingredients) expect(byType.get(part.type)?.name).toBe(part.name);
  }
  requirePotions(potions);
  const knownTitles = new Set(titles.map((t) => t.id));
  for (const potion of potions) {
    expect(byType.get(potion.type)?.id).toBe(potion.id);
    for (const recipe of potion.recipes) {
      expect(knownTitles.has(recipe.title_required)).toBe(true);
      for (const part of [recipe.input, recipe.output]) expect(byType.get(part.type)?.id).toBe(part.id);
    }
  }
});
test('only store names, item keys and quantities are carried into the site', () => {
  expect(storeRewards(store)).toEqual(store);
  expect(() => storeRewards([{ name: 'bad', items: [{ type: 'missing', quantity: 0 }] }])).toThrow();
  expect(() => requirePotions([{ name: 'bad', type: 'bad', recipes: [{}] }])).toThrow();
});
test('packs link both ways without duplicating or inventing observed rates', () => {
  const packs = packIndex(items, found);
  const mega = byType.get('draconic_depths_multi_cheese_pack_convertible')!;
  expect(packs.fixed.get(mega.id)?.map((x) => x.quantity)).toEqual([100, 100, 100]);
  const index = found as Record<number, { id?: number }[]>;
  for (const [id, rows] of packs.fixed)
    for (const reward of rows) {
      expect(
        [...(index[reward.id] ?? []), ...(packs.sources.get(reward.id) ?? [])].filter((x) => x.id === id),
      ).toHaveLength(1);
    }
  const pack = items.find((t) => t.name === 'Sandtail Winter Gift')!;
  const batch = packs.recorded.get(pack.id)!;
  expect(batch.length).toBeGreaterThan(0);
  expect(batch.every((r) => r.quantity === undefined)).toBe(true);
});
