import { test, expect } from './fixtures';

import { huntToolList } from '../src/lib/hunt-tools';

test('each lookup has a tool card, its own heading and canonical URL', async ({ page, request }) => {
  await page.goto('/tools');
  await expect(page.getByText('Hunting records')).toHaveCount(0);
  for (const { slug, title } of huntToolList) {
    await expect(page.locator(`main a[href="/${slug}"]`)).toHaveCount(1);
    const response = await request.get('/' + slug);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<link rel="canonical" href="https://mouse.rip/${slug}"`);
    expect(html).toContain(`>${title}</h1>`);
  }
});

test('Maps fits three tools per row on desktop and one on phones', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/tools');
  const cards = page.getByRole('region', { name: 'Maps', exact: true }).getByRole('listitem');
  const tops = () => cards.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
  await expect(cards).toHaveCount(4);
  const [first, second, third, fourth] = await tops();
  expect([second, third]).toEqual([first, first]);
  expect(fourth).toBeGreaterThan(first);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(new Set(await tops()).size).toBe(4);
});

test('filter tools by purpose and search the MHCT names', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('button', { name: 'Maps', exact: true }).click();
  const query = page.getByRole('searchbox', { name: 'Find a tool' });
  await query.fill('reverse mapper');
  await expect(page.locator('main .tool-card')).toHaveCount(1);
  await expect(page.locator('main .tool-card')).toHaveAttribute('href', '/maps-by-clue');
  await query.fill('looter');
  await page.getByRole('button', { name: 'Show all tools' }).click();
  await expect(query).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'Loot drops' })).toBeVisible();
});

test('old bookmarks keep the selected item and time period', async ({ page }) => {
  await page.goto('/hunt-data?view=loot&id=246&time=3_days');
  await expect(page).toHaveURL(/\/loot-drops\?id=246&time=3_days$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Loot drops');
  await expect(page.getByRole('combobox', { name: 'Item', exact: true })).toHaveValue('Scrap Metal');
  await expect(page.getByLabel('Time period')).toHaveValue('Last 3 Days');
  await page.goto('/hunt-data');
  await expect(page).toHaveURL(/\/tools$/);
});

test('loot search survives reload and time changes', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('link', { name: /^Loot drops/ }).click();
  await page.getByRole('combobox', { name: 'Item', exact: true }).fill('Scrap');
  await page.getByRole('option', { name: 'Scrap Metal' }).click();
  await expect(page.getByText('50%', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Catacombs', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Time period', exact: true }).fill('Last 3 Days');
  await page.getByRole('option', { name: 'Last 3 Days', exact: true }).click();
  await expect(page.getByText('MHCT has no records for this selection.')).toBeVisible();
  await expect(page).toHaveURL(/time=3_days/);
  await page.getByRole('button', { name: 'Search all time' }).click();
  await expect(page).toHaveURL(/loot-drops\?id=246$/);
  await expect(page.getByText('Catacombs', { exact: true })).toBeVisible();
});

test('scavenger groups matching items, flags unknowns and clears the results', async ({ page }) => {
  await page.goto('/scavenger-map-planner');
  await page.getByLabel('Paste one item per line').fill('Scrap Metal\nRadioactive Sludge\nMystery');
  await expect(page.getByText(/Couldn’t match Mystery/)).toBeVisible();
  await page.getByRole('button', { name: 'Find hunting spots (2)' }).click();
  await expect(page.getByText('2 of 2 items')).toBeVisible();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.getByText('2 of 2 items')).toHaveCount(0);
});

test('narrow screens show rates alongside the location without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/loot-drops?id=246');
  const entries = page.getByRole('list', { name: 'Drops by location' });
  await expect(entries).toContainText('Catacombs');
  await expect(entries).toContainText('50%');
  await page.getByRole('combobox', { name: 'Sort by', exact: true }).selectOption('3');
  await page.getByRole('button', { name: 'Descending ↓' }).click();
  await expect(page.getByRole('button', { name: 'Ascending ↑' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Tools' }).click();
  await expect(page).toHaveURL(/\/tools$/);
});

test('a map found by its clue links to that map’s clues', async ({ page }) => {
  const choices = { mousemaps: [{ value: '5', name: 'Glazy' }], map: [{ value: '77', name: 'Glazy Map' }] };
  const table = (first: string, name: string) => ({
    title: 'Results',
    columns: [first, 'Frequency %', 'Maps with clue', 'Maps sampled'],
    rows: [[name, 50, 5, 10]],
  });
  await page.route('**/hunt-data/records?*', (route) => {
    const params = new URL(route.request().url()).searchParams;
    const kind = params.get('kind') as keyof typeof choices;
    if (!params.has('id')) return route.fulfill({ json: choices[kind] });
    return route.fulfill({ json: kind === 'map' ? table('Mouse or item', 'Glazy') : table('Map', 'Glazy Map') });
  });
  await page.goto('/maps-by-clue');
  await page.getByRole('button', { name: 'Glazy' }).click();
  const map = page.locator('main table').getByRole('link', { name: 'Glazy Map' });
  await expect(map).toHaveAttribute('href', '/map-clues?id=77');
  await map.click();
  await expect(page).toHaveURL(/\/map-clues\?id=77$/);
  await expect(page.locator('main table').getByRole('link', { name: 'Glazy' })).toHaveAttribute(
    'href',
    '/maps-by-clue?id=5',
  );
});
