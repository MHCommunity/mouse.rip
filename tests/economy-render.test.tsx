/**
 * The economy pages render with the game data: the cheese cost calculator at shop prices (its prerendered state),
 * and the profit ranking before Markethunt's prices arrive.
 */
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { CheeseCostCalculator } from '@/app/cheese-cost-calculator/calculator';
import { readCostQuery } from '@/app/cheese-cost-calculator/query';
import { getBaitEconomy } from '@/lib/economy-data';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the cheese cost calculator shows a cost, its steps, and what to buy', () => {
  const data = getBaitEconomy();
  const html = text(
    renderToStaticMarkup(
      <CheeseCostCalculator
        data={data}
        initial={readCostQuery(new URLSearchParams('cheese=ancient_cheese&quantity=8&title=count_countess'), data)}
      />,
    ),
  );
  expect(html).toContain('8 Ancient Cheese');
  expect(html).toContain('Cheapest way: Use Ancient Potion on 8 Brie Cheese (Count/Countess and up)');
  // One brew: 1,900 gold and 8 Brie Cheese at 200 each.
  expect(html).toContain('3,500 gold for 8 Ancient Cheese');
  expect(html).toContain('Plus 1,900 gold to use potions.');
  expect(html).toContain('No gold price');
});
