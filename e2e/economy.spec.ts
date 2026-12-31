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

test('the cheese cost calculator prices a shop cheese and keeps its address', async ({ page }) => {
  await prices(page);
  await page.goto('/cheese-cost-calculator?cheese=gouda_cheese&quantity=10', { waitUntil: 'networkidle' });
  const results = page.locator('#results');
  await expect(results.getByRole('heading', { level: 2 })).toHaveText('10 Gouda Cheese');
  await expect(results.locator('dl dd')).toHaveText(['6,000', '0.40', '600']);
  await expect(results).toContainText('Buy in');
  await page.getByLabel('Pieces').fill('3');
  await expect(results.locator('dl dd').first()).toHaveText('1,800');
  await expect(page).toHaveURL(/cheese=gouda_cheese&quantity=3/);
});

test('an ingredient the hunter has can be counted as free', async ({ page }) => {
  await prices(page);
  await page.goto('/cheese-cost-calculator?cheese=ancient_cheese', { waitUntil: 'networkidle' });
  const results = page.locator('#results');
  await expect(results.getByRole('heading', { name: 'No gold price' })).toBeVisible();
  await results.getByRole('button', { name: 'Count Ancient Potion as free' }).first().click();
  await expect(page).toHaveURL(/free=ancient_cheese_potion/);
  await expect(page.getByText('Counted as free', { exact: true }).first()).toBeVisible();
});

test('profit per hunt ranks spots for entered stats and filters by region', async ({ page }) => {
  await prices(page);
  await page.goto('/profit-per-hunt?type=arcane&power=20000&luck=50', { waitUntil: 'networkidle' });
  const rows = page.locator('#results tbody tr');
  await expect(rows.first()).toBeVisible();
  await expect(rows.first().getByRole('link', { name: /Catch rates/ })).toHaveAttribute(
    'href',
    /\/catch-rate-estimator\?location=.+type=arcane&power=20000&luck=50/,
  );
  await page.getByLabel('Region').selectOption('Gnawnia');
  await expect(page).toHaveURL(/region=Gnawnia/);
  await expect(rows.first().getByRole('link').first()).toHaveText(
    /^(Meadow|Town of Gnawnia|Windmill|Harbour|Mountain)$/,
  );
  await expect(rows.getByRole('link', { name: 'Fort Rox' })).toHaveCount(0);
});

test('a location’s loot shows its value a hunt once prices load', async ({ page }) => {
  await prices(page);
  await page.goto('/locations/fort-rox', { waitUntil: 'networkidle' });
  await expect(page.getByRole('columnheader', { name: 'Gold a hunt' })).toBeVisible();
  await expect(page.getByText(/gold.* of loot a hunt with/)).toBeVisible();
});

test('the crafting planner prices what is missing', async ({ page }) => {
  await prices(page);
  await page.goto('/reference/crafting?item=runic_cheese_1_piece&quantity=2', { waitUntil: 'networkidle' });
  const status = page.getByRole('status').filter({ hasText: 'for what’s missing' });
  // Six Ionized Salt at 450 each from a shop, cheaper than the Marketplace's 500. Runes and Stale Cheese have no
  // gold price.
  await expect(status).toContainText('2,700 gold');
  await expect(status).toContainText('2 ingredients have no gold price');
  await page.getByLabel('Ionized Salt you have').fill('6');
  await expect(status).toContainText('0 gold');
});
