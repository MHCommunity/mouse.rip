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
  await page.getByText('Import gear', { exact: true }).click();
  await page.getByLabel('Gear list', { exact: true }).fill(EXPORT);
  await expect(page.getByText(/Inventory export\. 2 new items\./)).toBeVisible();
  await expect(page.getByRole('button', { name: /Replace my items/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add to my items' }).click();
  await expect(page.getByText(/Searching your 1 weapon, 1 base, and 0 charms/)).toBeVisible();
});

test('an export stays separate from estimator gear and warns before replacing items', async ({ page }) => {
  await page.goto(
    '/catch-rate-estimator?location=meadow&cheese=cheddar_cheese&weapon=mouse_deathbot_weapon&base=wooden_base',
  );
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
  await page.goto(
    '/best-setup?location=meadow&cheese=cheddar_cheese&own_weapons=mouse_deathbot_weapon&own_bases=wooden_base',
  );
  await page.getByText('Import gear', { exact: true }).click();
  const saved = page.getByLabel('Include gear from the estimator');
  await saved.check();
  await page.getByLabel('Gear list', { exact: true }).fill(EXPORT);
  await expect(saved).toBeHidden();
  await expect(page.getByText('Inventory export. 1 new item.')).toBeVisible();
  const replace = page.getByRole('button', { name: 'Replace my items (remove 1 item)' });
  await expect(replace).toBeVisible();
  const file = page.getByLabel('Open an export file');
  await file.setInputFiles({ name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText('Choose an Inventory export from MouseHunt Improved.')).toBeVisible();
  await expect(replace).toBeHidden();
  await page.getByRole('button', { name: 'Clear file' }).click();
  await file.setInputFiles({ name: 'inventory.json', mimeType: 'application/json', buffer: Buffer.from(EXPORT) });
  await expect(page.getByText('inventory.json', { exact: true })).toBeVisible();
  await replace.click();
  await expect(page.getByText(/Searching your 1 weapon, 1 base, and 0 charms/)).toBeVisible();
  await expect(page.locator('#results ol > li').first()).toContainText('Stone Base');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('#results ol > li').first()).toContainText('Wooden Base');
});
