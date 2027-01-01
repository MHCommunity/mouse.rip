import mice from '../src/data/generated/mice-search.json';
import { expect, test } from './fixtures';

test('a single result needs no type picker, but an active type can always be cleared', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const types = page.getByRole('group', { name: 'Item type' });
  await page.goto('/items?q=Clockwork+Base');
  await expect(page.getByRole('status')).toHaveText('1 item');
  await expect(types).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Base', exact: true })).toBeVisible();

  await page.goto('/items?q=Clockwork+Base&type=weapon');
  await expect(types.getByRole('button', { name: /Weapon/ })).toHaveAttribute('aria-pressed', 'true');
  await types.getByRole('button', { name: 'All', exact: true }).press('Enter');
  await expect(page.getByLabel('Search items by name')).toBeFocused();
  await expect(page.getByRole('link', { name: 'Clockwork Base', exact: true })).toBeVisible();
  await expect(types).toHaveCount(0);
  await expect(page).toHaveURL(/q=Clockwork\+Base$/);
});

test('one last mouse stays visible without a Show all button', async ({ page }) => {
  const matches = mice.filter((mouse) => mouse.name.includes('Mouse')).slice(0, 401);
  await page.route('**/data/mice-search.json*', (route) => route.fulfill({ json: matches }));
  await page.goto('/mice?q=mouse');
  await expect(page.getByRole('status').filter({ hasText: '401 mice' })).toBeVisible();
  await expect(page.locator('main ul a[href^="/mice/"]')).toHaveCount(401);
  await expect(page.getByRole('button', { name: /^Show all/ })).toHaveCount(0);
});

test('Minlucks includes the final mouse in the last batch and focuses the first new row', async ({ page }) => {
  // Keyboard focus prefetches the mouse page, so every row needs a real slug.
  await page.route('**/data/mice-search.json*', (route) => route.fulfill({ json: mice.slice(0, 201) }));
  await page.goto('/minlucks');
  const rows = page.locator('main ul a[href^="/mice/"]');
  await expect(rows).toHaveCount(100);
  await page.getByRole('button', { name: 'Show 101 more' }).press('Enter');
  await expect(rows).toHaveCount(201);
  await expect(rows.nth(100)).toBeFocused();
  await expect(page.getByRole('button', { name: /^Show \d+ more/ })).toHaveCount(0);
});
