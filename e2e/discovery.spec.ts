import { expect, test } from './fixtures';

test('find a hunting area by mouse or drop and go straight to its records', async ({ page }) => {
  await page.goto('/locations');
  const search = page.getByRole('searchbox', { name: 'Find a location, mouse or drop' });
  await page.getByRole('combobox', { name: 'Filter by region', exact: true }).fill('Varmint Valley');
  await page.getByRole('option', { name: 'Varmint Valley', exact: true }).click();
  await search.fill('Nightmancer');
  const area = page.getByRole('link', { name: /Fort Rox/ });
  await expect(area).toHaveAttribute('href', '/locations/fort-rox#local-mice');
  await search.fill('Howlite');
  await expect(area).toHaveAttribute('href', '/locations/fort-rox#local-loot');
  await area.click();
  await expect(page.locator('#local-loot')).toContainText('Howlite');
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Locations' }).click();
  await search.fill('no such place');
  await page.getByRole('button', { name: 'Show all locations' }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByLabel('Filter by region')).toHaveValue('');
});

test('a shop price links to the exact listing, including on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/items/aqua-base');
  await page.getByRole('link', { name: "King's Gauntlet", exact: true }).click();
  const row = page.locator('#shop-aqua_base');
  await expect(row).toBeInViewport();
  await expect(row).toContainText('115,000 gold');
  await expect(row.getByRole('link')).toHaveAttribute('href', '/items/aqua-base');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('an item links to its own bait selection and crafting quantities', async ({ page }) => {
  await page.goto('/items/ancient-cheese');
  await page.getByRole('link', { name: 'Catacombs', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Cheese', exact: true })).toHaveValue('Ancient Cheese');
  await page.goBack();
  await page.getByRole('link', { name: 'Ancient Cheese (6 pieces)' }).click();
  const quantity = page.getByLabel('Quantity needed');
  for (const invalid of ['2.5', '0', '1000001', '']) {
    await quantity.fill(invalid);
    await expect(quantity).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText(/Enter a whole number/)).toBeVisible();
    await expect(page.getByText(/batches make/)).toHaveCount(0);
  }
  await quantity.fill('100');
  await expect(page.getByText('17 batches make 102.')).toBeVisible();
});

test('the tool finder accepts community abbreviations and crafting searches', async ({ page }) => {
  await page.goto('/tools');
  const search = page.getByRole('searchbox', { name: 'Find a tool' });
  for (const [query, path] of [
    ['MoPi', '/moussu-picchu-calculator'],
    ['crafting', '/reference/crafting'],
    ['CRE', '/catch-rate-estimator'],
  ]) {
    await search.fill(query);
    await expect(page.locator('main .tool-card[href="' + path + '"]')).toBeVisible();
  }
});

test('an unavailable period on a saved link can be corrected without losing the item', async ({ page }) => {
  await page.goto('/loot-drops?id=246&time=unavailable');
  await expect(page.getByText('Choose an available time period to see records.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Time period', exact: true }).fill('All Time');
  await page.getByRole('option', { name: 'All Time', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Catacombs', exact: true })).toHaveAttribute(
    'href',
    '/locations/catacombs',
  );
});
