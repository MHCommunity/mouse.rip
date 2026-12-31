import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** Markethunt's list with SUPER|brie+ at 15,000 gold and Flawless Orb at 900, so the totals are easy to check. */
async function prices(page: Page) {
  const date = new Date().toISOString().slice(0, 10);
  await page.route('https://api.markethunt.win/items', (route) =>
    route.fulfill({
      json: [
        [114, 15_000],
        [492, 900],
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
  expect((await batch.innerText()).match(/Ancient Potion/g)).toHaveLength(1);
  await expect(batch).toContainText('438 gold per piece');
});

test('the crafting planner prices what is missing', async ({ page }) => {
  await prices(page);
  await page.goto('/reference/crafting?item=runic_cheese_1_piece&quantity=2', { waitUntil: 'networkidle' });
  const status = page.locator('#recipe-detail').getByRole('status').last();
  await expect(status).toContainText('2,700 gold');
  await expect(status).toContainText('2 ingredients without a gold price');
  const salt = page.getByLabel('Ionized Salt you have');
  await salt.fill('1,5');
  await expect(page.locator('#recipe-detail').getByRole('alert')).toContainText('Whole numbers only');
  await expect(salt).toHaveValue('');
  await salt.fill('2');
  await expect(status).toContainText('1,800 gold');
  const quantity = page.getByLabel('Quantity needed');
  await quantity.clear();
  await quantity.fill('2');
  await expect(salt).toHaveValue('2');
  await salt.fill('6');
  await expect(status).toHaveText('No gold price for the remaining ingredients.');
  await page.getByLabel('Rune you have').fill('2');
  await page.getByLabel('Stale Cheese you have').fill('1,000');
  await expect(status).toHaveText('You have all the ingredients.');
});

test('crafting keeps the pump visible alongside currency trades at double text size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/reference/crafting?q=queso');
  await page.getByLabel('Bland Queso you have').fill('100');
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const detail = page.locator('#recipe-detail');
  await expect(detail.getByRole('link', { name: 'Pump at Queso River' })).toHaveAttribute(
    'href',
    '/items/bland-queso-cheese#obtain',
  );
  await expect(detail).toContainText('9,900 more');
  await expect(detail).toContainText("King's Credit");
  await expect.poll(() => detail.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('a Marketplace ingredient links to its price history', async ({ page }) => {
  await prices(page);
  await page.goto('/reference/crafting?item=anchor_trinket');
  const orb = page.locator('#recipe-detail li').filter({ hasText: 'Flawless Orb' });
  await expect(orb).toContainText('900 gold');
  await orb.getByRole('link', { name: 'Marketplace' }).click();
  await expect(page).toHaveURL(/\/items\/flawless-orb-crafting-item#marketplace$/);
  await expect(page.locator('#marketplace')).toBeInViewport();
});

test('Fort Rox bait prices show the parts the shop accepts', async ({ page }) => {
  await page.goto('/items/crescent-cheese');
  const obtain = page.locator('#obtain').locator('..');
  await expect(obtain).toContainText('36 gold + 3 × Meteorite Piece');
  await expect(obtain).not.toContainText("King's Credit");
  await expect(obtain).not.toContainText('Buy in Fort Rox');
  await obtain.getByRole('link', { name: 'Plan crafting batches' }).click();
  await expect(page).toHaveURL(/crafting\?item=crescent_cheese/);
});
