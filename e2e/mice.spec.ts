import { expect, test } from './fixtures';

const results = 'main ul a[href^="/mice/"]';

test('Show all is still on after a visit to a mouse and Back, at the same place in the list', async ({ page }) => {
  await page.goto('/mice?q=mouse');
  await expect(page.locator(results)).toHaveCount(400);
  await page.getByRole('button', { name: /^Show all/ }).click();
  await expect(page.locator(results)).not.toHaveCount(400);

  const link = page.locator(results).nth(700);
  await link.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  await link.click();
  await expect(page).toHaveURL(/\/mice\/[a-z0-9-]+$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/mice\?q=mouse$/);
  await expect.poll(() => page.locator(results).count()).toBeGreaterThan(700);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 400);

  // A different filter starts capped again.
  await page.getByLabel('Search mice by name').fill('mous');
  await expect(page.locator(results)).toHaveCount(400);
});

test('Back through rankings and a mouse keeps the original expanded directory', async ({ page }) => {
  await page.goto('/mice?q=mouse');
  await page.getByRole('button', { name: /^Show all/ }).click();
  const mouse = page.locator(results).nth(700);
  await mouse.scrollIntoViewIfNeeded();
  await mouse.click();
  await page.locator('main a[href^="/mice/rankings?by=points"]').first().click();
  await expect(page).toHaveURL(/rankings.*mouse=/);
  await expect(page.getByRole('heading', { name: 'Mouse rankings', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.locator('main a[href^="/mice/rankings?by=points"]').first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/mice\?q=mouse$/);
  await expect(mouse).toBeInViewport();
});

test('a new visit to the same mouse search starts with the first page', async ({ page }) => {
  await page.goto('/mice?q=mouse');
  await page.getByRole('button', { name: /^Show all/ }).click();
  await page.locator(results).nth(700).click();
  await expect(page).toHaveURL(/\/mice\/[a-z0-9-]+$/);
  await page.goto('/mice?q=mouse');
  await expect(page.locator(results)).toHaveCount(400);
});

test('Back restores an expanded search without the Navigation API', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined }));
  await page.goto('/mice?q=mous');
  await expect(page.locator(results)).toHaveCount(400);
  await page.getByLabel('Search mice by name').fill('mouse');
  await expect(page).toHaveURL(/mice\?q=mouse$/);
  await page.getByRole('button', { name: /^Show all/ }).click();
  const mouse = page.locator(results).nth(700);
  await mouse.scrollIntoViewIfNeeded();
  await mouse.click();
  await expect(page).toHaveURL(/\/mice\/[a-z0-9-]+$/);
  await page.goBack();
  await expect(mouse).toBeInViewport();
});

test('blocked session storage leaves the directory usable after Back', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new DOMException('Storage unavailable', 'SecurityError');
      },
    });
  });
  await page.goto('/mice?q=mouse');
  await page.getByRole('button', { name: /^Show all/ }).click();
  await page.locator(results).nth(700).click();
  await expect(page).toHaveURL(/\/mice\/[a-z0-9-]+$/);
  await page.goBack();
  await expect(page.locator(results)).toHaveCount(400);
  await page.getByRole('button', { name: /^Show all/ }).click();
  await expect(page.locator(results).nth(700)).toBeVisible();
});

test('a mouse page links its tools, the recipes a catch unlocks, and its power', async ({ page }) => {
  await page.goto('/mice/keepers-assistant');
  const card = page.getByRole('region', { name: 'How to catch it' });
  await expect(card.getByRole('link', { name: 'Best setup for this mouse' })).toHaveAttribute(
    'href',
    /^\/best-setup\?location=catacombs&cheese=ancient_cheese&target=keepers_assistant/,
  );
  await expect(
    page.getByRole('link', { name: 'Catch rate in Catacombs with Ancient Cheese', exact: true }),
  ).toHaveCount(1);
  await expect(page.getByRole('link', { name: /Ancient Cheese.*Recipe/ })).toHaveAttribute(
    'href',
    '/items/ancient-cheese',
  );
  await expect(page.getByRole('link', { name: 'Plan a map with this mouse' })).toHaveAttribute(
    'href',
    '/map-planner?mice=keepers_assistant',
  );
  await expect(page.locator('dt', { hasText: 'Power' }).locator('+ dd')).toContainText('3,300');

  await page.goto('/mice/dawn-guardian');
  await expect(card.getByRole('link', { name: 'Fort Rox calculator' })).toHaveAttribute('href', '/fort-rox-calculator');
  await expect(page.getByRole('heading', { name: 'Mentioned in guides' })).toBeVisible();

  await page.goto('/mice/acolyte');
  await expect(page.getByRole('link', { name: 'Capture the Acolyte Mouse' })).toHaveAttribute(
    'href',
    '/items/catch-acolyte-adv',
  );
  await expect(page.locator('section:has(#adventure)').getByRole('link', { name: 'Catacombs' })).toHaveAttribute(
    'href',
    '/locations/catacombs',
  );
});

test('phone filters stay compact until opened and show an active sort on reload', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/mice');
  await page.getByRole('button', { name: 'Filters and sort' }).click();
  const sort = page.getByRole('combobox', { name: 'Sort by' });
  await sort.selectOption('power');
  await expect(page).toHaveURL(/sort=power/);
  await page.reload();
  await expect(sort).toHaveValue('power');
  const search = page.getByLabel('Search mice by name');
  await search.fill('zzz-no-such-mouse');
  await expect(page.getByText(/No matches for/)).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(search).toBeFocused();
  await expect(page).toHaveURL(/\/mice$/);
});

test('drop tables share one catch count only for matching samples and keep quantities on phones', async ({ page }) => {
  const drops = page.locator('section:has(> #drops)');
  await page.goto('/mice/acolyte');
  await expect(drops).toContainText(/\d+ catches in Acolyte Realm/);
  await expect(drops.getByRole('columnheader', { name: 'Sample' })).toHaveCount(0);
  await expect(drops.locator('tbody')).not.toContainText('catches');

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/mice/white');
  await expect(drops.locator('caption')).toContainText('across locations');
  const flour = drops.getByRole('row').filter({ hasText: 'Packet of Flour' });
  await expect(flour.getByText('Qty 2–5')).toBeVisible();
  await expect(flour.locator('.cell-note').filter({ hasText: /catches/ })).toBeVisible();
});

test('event portraits compare each outfit with the regular mouse and link to its event', async ({ page }) => {
  await page.goto('/mice/white');
  const portraits = page.getByRole('region', { name: 'Event portraits' });
  await page.getByRole('link', { name: 'Event portraits' }).click();
  await expect(portraits).toBeInViewport();
  await expect(portraits.getByRole('img')).toHaveCount(4);
  await expect(portraits.getByRole('img', { name: 'White Mouse (Standard)' })).toBeVisible();
  await expect(portraits.getByRole('link', { name: 'Great Winter Hunt' })).toHaveAttribute(
    'href',
    '/events/great-winter-hunt',
  );
  await expect(portraits.getByRole('link', { name: 'MouseHunt Birthday' })).toHaveAttribute('href', '/events/birthday');
  await expect(portraits.getByRole('link', { name: 'Halloween' })).toHaveAttribute('href', '/events/halloween');

  await page.goto('/mice/glazed');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Glazy Mouse');
  await expect(portraits).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Event portraits' })).toHaveCount(0);
});
