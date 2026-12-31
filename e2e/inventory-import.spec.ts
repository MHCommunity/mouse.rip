import { expect, test } from './fixtures';

/** MouseHunt Improved's Inventory export, as JSON, with one weapon and one base. */
const EXPORT = JSON.stringify({
  type: 'inventory',
  generated: '2026-12-30T12:00:00.000Z',
  data: [
    {
      category: 'Weapons',
      items: [{ type: 'mouse_deathbot_weapon', name: 'Mouse DeathBot', classification: 'weapon', quantity: 1 }],
    },
    { category: 'Bases', items: [{ type: 'stone_base', name: 'Stone Base', classification: 'base', quantity: 1 }] },
    { category: 'Cheeses', items: [{ type: 'brie_cheese', name: 'Brie Cheese', classification: 'bait', quantity: 9 }] },
  ],
});

test('Best Setup reads the same inventory export', async ({ page }) => {
  await page.goto('/best-setup?location=meadow&cheese=cheddar_cheese');
  await page.getByText(/Paste a gear list/).click();
  await page.getByLabel('Gear list', { exact: true }).fill(EXPORT);
  await expect(page.getByText(/Inventory export\. 2 new items\./)).toBeVisible();
  await page.getByRole('button', { name: 'Replace my items with these' }).click();
  await expect(page.getByText(/Searching your 1 weapon, 1 base, and 0 charms/)).toBeVisible();
});
