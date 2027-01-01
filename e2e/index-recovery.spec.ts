import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

// Invalid JSON and error documents exercise failed loads without suppressing console errors.
async function interrupt(page: Page, index: string) {
  const pattern = '**/data/' + index + '.json*';
  await page.route(pattern, (route) =>
    route.fulfill(index === 'game-items-search' ? { body: '{' } : { json: { error: 'Unavailable' } }),
  );
  return async () => {
    const button = page.getByRole('alert').getByRole('button', { name: 'Try again' });
    await expect(button).toBeVisible();
    await page.unroute(pattern);
    await button.click();
    await expect(button).toHaveCount(0);
  };
}

test('returning hunters bypass the old mouse and map indexes', async ({ page }) => {
  // The unversioned indexes lack environment IDs and cheese types.
  await page.route('**/data/mice-search.json', (route) =>
    route.fulfill({ json: [{ id: 217, type: 'white', name: 'White Mouse' }] }),
  );
  await page.route('**/data/map-planner.json', (route) =>
    route.fulfill({ json: { mice: {}, locations: [], stages: [], cheeses: [], charms: [] } }),
  );
  for (const path of ['/mice', '/minlucks']) {
    await page.goto(path + '?location=meadow');
    await expect(page.locator('main a[href="/mice/white"]').first()).toBeVisible();
  }
  await page.goto('/map-planner?mice=2');
  await expect(page.getByRole('heading', { name: 'Acolyte Realm' })).toBeVisible();
});

test('map recovery keeps the list pasted while attraction data was unavailable', async ({ page }) => {
  const retry = await interrupt(page, 'map-planner');
  await page.goto('/map-planner?mice=958');
  const box = page.getByRole('textbox', { name: 'Mice on your map' });
  await box.fill('Zombie\nBurglar');
  await retry();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('Zombie\nBurglar');
  await expect(page.getByRole('list', { name: 'Mice in the plan' }).getByRole('listitem')).toHaveCount(2);
  await expect(page).toHaveURL(/mice=\d+%2C\d+/);
});

test('search keeps working with one index and recovers the missing one in place', async ({ page }) => {
  const retry = await interrupt(page, 'mice-search');
  await page.goto('/about');
  await hydrated(page, 'header nav a');
  await page.keyboard.press('ControlOrMeta+k');
  const box = page.getByRole('dialog', { name: 'Search' }).getByRole('combobox');
  await expect(box).toBeFocused();
  await box.fill('Scrap Metal');
  await expect(page.getByRole('option').first()).toContainText('Scrap Metal');
  await box.fill('glazy');
  await retry();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('glazy');
  await expect(page.getByRole('option').first()).toContainText('Glazy Mouse');
});

for (const [path, label, query, index, href] of [
  ['/items', 'Search items by name', 'Scrap Metal', 'game-items-search', '/items/scrap-metal-craft-item'],
  ['/mice', 'Search mice by name', 'Glazy', 'mice-search', '/mice/glazed'],
  ['/minlucks', 'Search mice or groups', 'Glazy', 'mice-search', '/mice/glazed'],
]) {
  test(path + ' keeps the filter when retrying', async ({ page }) => {
    const retry = await interrupt(page, index);
    await page.goto(path);
    const box = page.getByLabel(label);
    await box.fill(query);
    await retry();
    await expect(box).toBeFocused();
    await expect(box).toHaveValue(query);
    await expect(page.locator('main a[href="' + href + '"]').first()).toBeVisible();
  });
}

test('an unknown catalog format can be retried without losing the linked setup', async ({ page }) => {
  await page.route(
    '**/data/catch-rate.json*',
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({ json: { ...(await response.json()), formatVersion: 2 } });
    },
    { times: 1 },
  );
  await page.goto('/catch-rate-estimator?location=fort_rox&stage=Midnight&cheese=crescent_cheese');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('combobox', { name: 'Location' })).toHaveValue('Fort Rox');
  await expect(page).toHaveURL(/stage=Midnight/);
});

for (const path of ['/best-setup', '/catch-rate-estimator']) {
  test(path + ' restores the linked setup after a catalog failure', async ({ page }) => {
    const retry = await interrupt(page, 'catch-rate');
    await page.goto(path + '?location=fort_rox&stage=Midnight&cheese=crescent_cheese');
    await retry();
    await expect(page.getByRole('combobox', { name: 'Location' })).toHaveValue('Fort Rox');
    await expect(page).toHaveURL(/stage=Midnight/);
  });
}

test('the currency guide waits for the whole directory before reporting no matches', async ({ page }) => {
  const retry = await interrupt(page, 'reference-currencies');
  await page.goto('/reference/currencies');
  const query = page.getByRole('searchbox', { name: 'Search currencies, shops, or purchases' });
  await query.fill('zzzzunknown');
  await expect(page.getByText('Showing partial results')).toBeVisible();
  await expect(page.getByText('No matches. Try a shorter name.')).toHaveCount(0);
  await retry();
  await expect(query).toHaveValue('zzzzunknown');
  await expect(query).toBeFocused();
  await expect(page.getByText('No matches. Try a shorter name.')).toBeVisible();
});

test('catalog failure keeps the previous inventory until linked gear can be checked', async ({ page }) => {
  const old = { weapons: ['acronym_weapon'], bases: ['rift_base'], charms: [] };
  await page.addInitScript((items) => localStorage.setItem('mouse.rip:owned-items', JSON.stringify(items)), old);
  const retry = await interrupt(page, 'catch-rate');
  await page.goto('/best-setup?location=fort_rox#own_weapons=dark_magic_mirror_weapon&own_bases=clockwork_base');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page).not.toHaveURL(/own_/);
  const inventory = () => page.evaluate(() => JSON.parse(localStorage.getItem('mouse.rip:owned-items')!));
  expect(await inventory()).toEqual(old);
  await retry();
  await expect(page.locator('#results ol > li').first()).toContainText('Clockwork Base');
  await expect
    .poll(inventory)
    .toEqual({ weapons: ['dark_magic_mirror_weapon'], bases: ['clockwork_base'], charms: [] });
  await page.getByRole('button', { name: 'Use my saved items instead' }).click();
  await expect.poll(inventory).toEqual(old);
});

test('keyboard retry of a currency expansion continues at the first newly loaded entry', async ({ page }) => {
  const retry = await interrupt(page, 'reference-currencies');
  await page.goto('/reference/currencies');
  const section = page.getByRole('region', { name: 'currencies, shops, or purchases' });
  const rows = section.locator(':scope > ul > li');
  await section.getByRole('button', { name: /Show \d+ more/ }).press('Enter');
  await retry();
  await expect(rows.nth(24)).toBeFocused();
});
