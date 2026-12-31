import { expect, test } from 'bun:test';

import { getBaitEconomy, getFullEconomy, getProfitLoot } from '@/lib/economy-data';
import { lootReference } from '@/lib/economy-location-loot';
import { cheeseCostCalculation, cheeseCostMarkdown, profitPerHuntMarkdown } from '@/lib/economy-markdown';
import { getLocationLoot } from '@/lib/game-data';

test('the full economy adds crafting ingredients to the baits', () => {
  const baits = getBaitEconomy();
  const full = getFullEconomy();
  expect(Object.keys(full.items).length).toBeGreaterThan(Object.keys(baits.items).length);
  // Ronza's prices come and go, so his shop never sets one.
  for (const routes of Object.values(full.routes)) {
    for (const route of routes) if (route.kind === 'shop') expect(route.shopName.startsWith('Ronza')).toBe(false);
  }
});

test('profit loot keeps only items from the location’s own loot table', () => {
  const { loot, items } = getProfitLoot();
  const table = new Set(getLocationLoot('Fort Rox').map((row) => row.id));
  const drops = Object.values(loot.fort_rox).flat();
  expect(drops.length).toBeGreaterThan(0);
  for (const [id, perCatch] of drops) {
    expect(table.has(id)).toBe(true);
    expect(perCatch).toBeGreaterThan(0);
    expect(items[id]?.name).toBeTruthy();
  }
});

test('location loot a hunt comes from the most hunted setup, counting every attracted mouse as caught', () => {
  const rows = getLocationLoot('Fort Rox');
  const reference = lootReference(rows)!;
  expect(reference.sample).toBeGreaterThan(1000);
  const ids = Object.keys(reference.perHunt).map(Number);
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) expect(rows.some((row) => row.id === id)).toBe(true);
  // No item comes in faster than its best mouse could drop it on every hunt.
  for (const row of rows) {
    const perHunt = reference.perHunt[row.id];
    if (perHunt !== undefined) expect(perHunt).toBeLessThanOrEqual(Math.max(row.max, row.drops_per_catch) * 1.0001);
  }
  expect(lootReference([])).toBeUndefined();
});

test('the Markdown documents list costs and explain the method', () => {
  const costs = cheeseCostMarkdown();
  expect(costs).toContain('| [Gouda Cheese](/items/gouda-cheese) | 600 |');
  expect(costs).toContain('SUPER\\|brie+');
  expect(profitPerHuntMarkdown()).toContain('one piece for each mouse attracted');
});

test('a calculator address works out one cheese at shop prices', () => {
  const answer = cheeseCostCalculation(new URLSearchParams('cheese=gouda_cheese&quantity=10'))!;
  expect(answer).toStartWith('6,000 gold for 10 Gouda Cheese at shop prices. Cheapest way: Buy in');
  expect(answer).toContain('| [Gouda Cheese](/items/gouda-cheese) | 10 | 6,000 | Shop |');
  const ancient = cheeseCostCalculation(new URLSearchParams('cheese=ancient_cheese&quantity=8&title=count_countess'))!;
  expect(ancient).toContain('Plus 1,900 gold to use potions.');
  expect(ancient).toContain('## No gold price');
  expect(cheeseCostCalculation(new URLSearchParams('cheese=nope'))).toBeUndefined();
  expect(cheeseCostCalculation(new URLSearchParams('cheese=gouda_cheese&quantity=0'))).toBeUndefined();
});
