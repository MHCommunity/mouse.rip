/**
 * The economy pages render with the game data: the cheese cost calculator at shop prices (its prerendered state),
 * and the profit ranking before Markethunt's prices arrive.
 */
import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { CheeseCostCalculator } from '@/app/cheese-cost-calculator/calculator';
import { readCostQuery } from '@/app/cheese-cost-calculator/query';
import { Ranker } from '@/app/profit-per-hunt/ranker';
import { readProfitQuery } from '@/app/profit-per-hunt/query';
import { buildCatalog } from '@/lib/catch-rate/data';
import { getBaitEconomy, getFullEconomy, getProfitLoot } from '@/lib/economy-data';
import { getCatchRateData } from '@/lib/game-data';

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

test('profit per hunt waits for prices, then ranks spots for a trap', () => {
  const props = {
    catalog: buildCatalog(getCatchRateData()),
    economy: getFullEconomy(),
    loot: getProfitLoot(),
    initial: readProfitQuery(new URLSearchParams('type=arcane&power=20000&luck=50&region=Gnawnia')),
    syncUrl: false,
  };
  expect(text(renderToStaticMarkup(<Ranker {...props} />))).toContain('Loading Markethunt prices');
  const sb = props.economy.items.super_brie_cheese.id;
  const html = text(
    renderToStaticMarkup(<Ranker {...props} snapshot={{ prices: new Map([[sb, 15_000]]), date: '2026-12-30' }} />),
  );
  expect(html).toContain('Marketplace prices from Markethunt, Dec 30, 2026.');
  expect(html).toMatch(/Catch rates \(\d+ catches in 100 hunts\)/);
  expect(html).not.toContain('No spots match');
  // Only Gnawnia, and no cheese that has no gold price, such as Dumpling Cheese from an event.
  expect(html).not.toContain('Fort Rox Dawn');
  expect(html).not.toContain('Dumpling Cheese');
  expect(html).toMatch(/\d SUPER\|brie\+/);
});
