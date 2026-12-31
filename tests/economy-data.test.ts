import { expect, test } from 'bun:test';

import { getBaitEconomy, getFullEconomy } from '@/lib/economy-data';
import { cheeseCostCalculation, cheeseCostMarkdown } from '@/lib/economy-markdown';

test('the full economy adds crafting ingredients to the baits', () => {
  const baits = getBaitEconomy();
  const full = getFullEconomy();
  expect(Object.keys(full.items).length).toBeGreaterThan(Object.keys(baits.items).length);
  // Ronza's prices come and go, so his shop never sets one.
  for (const routes of Object.values(full.routes)) {
    for (const route of routes) if (route.kind === 'shop') expect(route.shopName.startsWith('Ronza')).toBe(false);
  }
});

test('the Markdown documents list costs and explain the method', () => {
  const costs = cheeseCostMarkdown();
  expect(costs).toContain('| [Gouda Cheese](/items/gouda-cheese) | 600 |');
  expect(costs).toContain('SUPER\\|brie+');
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
