import { expect, marketHistory, test } from './fixtures';

for (const viewport of [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'phone', width: 390, height: 844 },
]) {
  test(`Tradable only stays put as the type chips change (${viewport.name})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/items');
    const toggle = page.getByRole('checkbox', { name: 'Tradable only' });
    await expect(toggle).toBeVisible();
    const before = await toggle.boundingBox();

    await page.getByRole('textbox', { name: 'Search items by name' }).fill('egg');
    await expect(page).toHaveURL(/q=egg/);
    expect(await toggle.boundingBox()).toEqual(before);

    await toggle.check();
    await expect(page).toHaveURL(/tradable=1/);
    expect(await toggle.boundingBox()).toEqual(before);
  });
}

test("Special items split into the game's own groups", async ({ page }) => {
  await page.goto('/items?type=stat');
  const groups = page.getByRole('group', { name: 'Special groups' });
  await expect(groups).toBeVisible();
  await groups.getByRole('button', { name: /Currency/ }).click();
  await expect(page).toHaveURL(/sub=currency/);
});

test('a type page links to each of its groups', async ({ page }) => {
  await page.goto('/items/type/stat');
  const nav = page.getByRole('navigation', { name: /by group/ });
  await expect(nav.getByRole('link')).not.toHaveCount(0);
});

test('a price shows its trend while the item is trading', async ({ page }) => {
  await page.goto('/items/super-brie-cheese');
  await expect(page.getByText(/over 90 days/)).toBeVisible();
  await expect(page.getByText(/Last traded/)).toHaveCount(0);
});

test('an item that stopped trading says when, instead of a trend', async ({ page }) => {
  await page.route(/^https:\/\/api\.markethunt\.win\/items\/\d+$/, (route) =>
    route.fulfill({ json: marketHistory(114, 400) }),
  );
  await page.goto('/items/super-brie-cheese');
  await expect(page.getByText(/^Last traded \w+ \d+, \d{4}$/)).toBeVisible();
  await expect(page.getByText(/over 90 days/)).toHaveCount(0);
});

test('a price response that has changed shape leaves the page standing', async ({ page }) => {
  await page.route(/^https:\/\/api\.markethunt\.win\/items\/\d+$/, (route) =>
    route.fulfill({ json: { market_data: [null, { date: 5 }, 'nope'] } }),
  );
  await page.goto('/items/super-brie-cheese', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/SUPER/);
  await expect(page.getByRole('heading', { name: 'Marketplace price' })).toHaveCount(0);
});

test('the price chart can be read as a table', async ({ page }) => {
  await page.goto('/items/super-brie-cheese');
  await page.getByText('Show these prices as a table').click();
  const table = page.getByRole('table', { name: 'Price and amount traded for each day in the chart' });
  await expect(table.getByRole('row')).toHaveCount(31);
});

test('Show all is still on after a visit to an item and Back, at the same place in the list', async ({ page }) => {
  const results = 'main ul a[href^="/items/"]';
  await page.goto('/items?tradable=1');
  await expect(page.locator(results)).toHaveCount(400);
  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(page.locator(results)).not.toHaveCount(400);

  const link = page.locator(results).nth(700);
  await link.scrollIntoViewIfNeeded();
  await expect(link.locator('img')).toBeVisible();
  expect(await page.locator(results).locator('img').count()).toBeLessThan(await page.locator(results).count());
  const before = await page.evaluate(() => window.scrollY);
  await link.click();
  await expect(page).toHaveURL(/\/items\/[a-z0-9-]+$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/items\?tradable=1$/);
  await expect.poll(() => page.locator(results).count()).toBeGreaterThan(700);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 400);
});

test('slow artwork leaves room for item navigation and resumes after Back', async ({ page }) => {
  await page.goto('/items');
  const artwork = Promise.withResolvers<void>();
  await page.route('**/images/items/icons/**', async (route) => {
    await artwork.promise;
    await route.fallback();
  });

  const results = page.locator('main ul a[href^="/items/"]');
  const link = results.nth(700);
  try {
    await page.getByText('Tradable only').click();
    await expect(results).toHaveCount(400);
    await expect(page).toHaveURL(/\/items\?tradable=1$/);
    await expect(results.locator('img').first()).toBeVisible();
    await page.getByRole('button', { name: 'Show all' }).click();
    await link.scrollIntoViewIfNeeded();
    // With every thumbnail stalled, even a jump into a new section should
    // leave only one small batch in flight. The text link still works.
    // Only thumbnails still loading count. One that the type cards already showed comes from the browser's cache at
    // once, without a request, and frees its place for another.
    const inFlight = await results
      .locator('img')
      .evaluateAll((images) => images.filter((image) => !(image as HTMLImageElement).complete).length);
    expect(inFlight).toBeLessThanOrEqual(16);
    await link.click();
    await expect(page).toHaveURL(/\/items\/[a-z0-9-]+$/);
  } finally {
    artwork.resolve();
  }

  await page.goBack();
  await expect(page).toHaveURL(/\/items\?tradable=1$/);
  await expect(link).toBeInViewport();
  await expect(link.locator('img')).toBeVisible();
  await expect.poll(() => link.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});
