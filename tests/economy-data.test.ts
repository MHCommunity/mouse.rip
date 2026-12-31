import { expect, test } from 'bun:test';

import { getBaitEconomy, getFullEconomy } from '@/lib/economy-data';

test('the full economy adds crafting ingredients to the baits', () => {
  const baits = getBaitEconomy();
  const full = getFullEconomy();
  expect(Object.keys(full.items).length).toBeGreaterThan(Object.keys(baits.items).length);
  // Ronza's prices come and go, so his shop never sets one.
  for (const routes of Object.values(full.routes)) {
    for (const route of routes) if (route.kind === 'shop') expect(route.shopName.startsWith('Ronza')).toBe(false);
  }
});

import { cheapestCosts, costTree, costTotals } from '@/lib/economy-cheese-cost';
test('one Ancient Cheese still requires a whole brew', () => {
  const tree = costTree('ancient_cheese', 1, cheapestCosts(getBaitEconomy()));
  expect(tree).toMatchObject({ quantity: 8, gold: 3500 });
  const totals = costTotals(tree);
  expect(totals.farmed).toEqual([{ type: 'ancient_cheese_potion', quantity: 1 }]);
  expect(totals.potionGold).toBe(1900);
  expect(totals.bought).toMatchObject([{ type: 'brie_cheese', quantity: 8, gold: 1600 }]);
});
