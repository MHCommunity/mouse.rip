import { expect, picked, test } from './fixtures';
import { hydrated } from './hydrated';

const STARTER =
  '#own_weapons=500_pound_spiked_crusher_weapon,mouse_trebuchet_weapon,hot_tub_weapon,venus_mouse_trap_weapon&own_bases=stone_base,wooden_base_with_target';
const LINK = '/upgrade-planner?rank=legendary&gold=600000&location=ss_huntington_ii';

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

test('asks for a rank before listing anything', async ({ page }) => {
  await page.goto('/upgrade-planner');
  await expect(page.getByText('Choose your rank', { exact: true }).last()).toBeVisible();
  await hydrated(page, 'main select');
  await page.getByLabel('Your rank').selectOption('novice');
  await expect(page).toHaveURL(/rank=novice.*location=meadow/);
  await expect(page.getByRole('heading', { name: 'Next upgrade for each power type' })).toBeVisible();
});

test('ranks what a hunter can buy by catch rate for the gold, and saves their gear for Best Setup', async ({
  page,
}) => {
  await page.goto(LINK + STARTER);
  await expect(page.getByText(/You own 4 weapons and 2 bases/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Your best setup at (the )?S\.S\. Huntington IV$/ })).toBeVisible();
  const first = page.locator('#results ol > li').first();
  await expect(first).toContainText(/gold/);
  await expect(first).toContainText(/S\.S\. Huntington IV: [\d.]+%/);
  // The gear list leaves the address once it's saved.
  await expect(page).not.toHaveURL(/own_weapons/);
  // Each power type links to its section of the trap progression guide.
  await expect(page.getByRole('link', { name: 'Physical traps in the trap progression guide' })).toHaveAttribute(
    'href',
    '/guides/trap-progression#physical',
  );
  await page.getByLabel('Sort by').selectOption('gain');
  await expect(page).toHaveURL(/sort=gain/);
  await page.goto('/best-setup?location=meadow');
  await expect(page.getByText(/Searching your 4 weapons, 2 bases, and 0 charms/)).toBeVisible();
});

test('imports gear from a MouseHunt Improved inventory export', async ({ page }) => {
  await page.goto(LINK);
  await hydrated(page, 'main select');
  await page.getByText('Import from MouseHunt Improved').click();
  await page.getByLabel('Inventory export or gear list').fill(EXPORT);
  await expect(page.getByText('Inventory export with 1 weapon and 1 base.')).toBeVisible();
  await page.getByRole('button', { name: 'Replace my gear with these' }).click();
  await expect(page.getByText(/You own 1 weapon and 1 base/)).toBeVisible();
  await page.getByLabel('Add a weapon').fill('Ambush Trap');
  await page.getByRole('option', { name: 'Ambush Trap', exact: true }).click();
  await picked(page);
  await expect(page.getByText(/You own 2 weapons and 1 base/)).toBeVisible();
});

test('Best Setup reads the same inventory export', async ({ page }) => {
  await page.goto('/best-setup?location=meadow&cheese=cheddar_cheese');
  await page.getByText(/Paste a gear list/).click();
  await page.getByLabel('Gear list', { exact: true }).fill(EXPORT);
  await expect(page.getByText(/Inventory export\. 2 new items\./)).toBeVisible();
  await page.getByRole('button', { name: 'Replace my items with these' }).click();
  await expect(page.getByText(/Searching your 1 weapon, 1 base, and 0 charms/)).toBeVisible();
});
