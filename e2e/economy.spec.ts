import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** Markethunt's list with SUPER|brie+ at 15,000 gold and Ionized Salt at 500, so the totals are easy to check. */
async function prices(page: Page) {
  const date = new Date().toISOString().slice(0, 10);
  await page.route('https://api.markethunt.win/items', (route) =>
    route.fulfill({
      json: [
        [114, 15_000],
        [207, 500],
      ].map(([item_id, price]) => ({
        item_info: { item_id, currently_tradeable: true },
        latest_market_data: { date, price, sb_price: price / 15_000, volume: 10 },
      })),
    }),
  );
}

test('bait pages distinguish a whole brew from its unit cost', async ({ page }) => {
  await page.goto('/items/ancient-cheese');
  const batch = page.locator('#obtain + p');
  await expect(batch).toContainText('3,500 gold for 8');
  await expect(batch).toContainText('1 Ancient Potion');
  await expect(batch).toContainText('438 gold per piece');
});

test('the crafting planner prices what is missing', async ({ page }) => {
  await prices(page);
  await page.goto('/reference/crafting?item=runic_cheese_1_piece&quantity=2', { waitUntil: 'networkidle' });
  const status = page.getByRole('status').filter({ hasText: 'for what’s missing' });
  // Six Ionized Salt at 450 each from a shop, cheaper than the Marketplace's 500. Runes and Stale Cheese have no
  // gold price.
  await expect(status).toContainText('2,700 gold');
  await expect(status).toContainText('2 ingredients have unpriced requirements');
  await page.getByLabel('Ionized Salt you have').fill('6');
  await expect(status).toContainText('0 gold');
});
