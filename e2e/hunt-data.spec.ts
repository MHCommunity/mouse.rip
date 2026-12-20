import { expect, picked, test } from './fixtures';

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

test('Other sites lists each community tool collection once', async ({ page }) => {
  await page.goto('/tools');
  const sites = page.getByRole('region', { name: 'Other sites' });
  const tsitu = sites.locator('a[href*="tsitu.github.io"]');
  const mhct = sites.locator('a[href*="mhct.win"], a[href*="m-h-c-t.github.io"]');
  await expect(tsitu).toHaveAttribute('href', 'https://tsitu.github.io/MH-Tools/');
  await expect(tsitu.getByRole('heading')).toHaveText("Tsitu's MH Tools");
  await expect(mhct).toHaveAttribute('href', 'https://mhct.win/');
  await expect(mhct.getByRole('heading')).toHaveText('MHCT');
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
  const query = page.getByRole('searchbox', { name: 'Search tools by name or abbreviation' });
  await query.fill('reverse mapper');
  await expect(page.locator('main .tool-card')).toHaveCount(1);
  await expect(page.locator('main .tool-card')).toHaveAttribute('href', '/maps-by-clue');
  await query.fill('looter');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(query).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'Loot drops' })).toBeVisible();
});

test('old bookmarks keep the selected item and time period', async ({ page }) => {
  await page.goto('/hunt-data?view=loot&id=246&time=3_days');
  await expect(page).toHaveURL(/\/loot-drops\?id=246&time=3_days$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Loot drops');
  await expect(page.getByRole('combobox', { name: 'Item', exact: true })).toHaveValue('Scrap Metal');
  await expect(page.getByLabel('Time period')).toHaveValue('Last 3 days');
  await page.goto('/hunt-data');
  await expect(page).toHaveURL(/\/tools$/);
});

test('loot search survives reload and time changes', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('link', { name: /^Loot drops/ }).click();
  await page.getByRole('combobox', { name: 'Item', exact: true }).fill('Scrap');
  await page.getByRole('option', { name: 'Scrap Metal' }).click();
  await picked(page);
  await expect(page.getByText('50%', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Catacombs', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Time period', exact: true }).fill('Last 3 days');
  await page.getByRole('option', { name: 'Last 3 days', exact: true }).click();
  await picked(page);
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
  // Results open ranked by drop chance, highest first.
  await expect(page.getByRole('combobox', { name: 'Sort by', exact: true })).toHaveValue('3');
  await page.getByRole('button', { name: 'Descending ↓' }).click();
  await expect(page.getByRole('button', { name: 'Ascending ↑' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Tools' }).click();
  await expect(page).toHaveURL(/\/tools$/);
});

test('a map on a mouse page opens its clues with the map selected', async ({ page }) => {
  await page.route('**/hunt-data/records?kind=map', (route) =>
    route.fulfill({ json: [{ value: '146', name: 'Nice List' }] }),
  );
  await page.route('**/hunt-data/records?kind=map&id=146', (route) =>
    route.fulfill({
      json: {
        title: 'Clues on this map',
        columns: ['Mouse or item', 'Frequency %', 'Maps with clue', 'Maps sampled'],
        rows: [['Toy', 39.3, 393, 1000]],
      },
    }),
  );
  await page.goto('/mice/toy');
  await page.getByRole('link', { name: /^Nice List .*%/ }).click();
  await expect(page).toHaveURL(/\/map-clues\?id=146$/);
  await expect(page.getByRole('combobox', { name: 'Map', exact: true })).toHaveValue('Nice List');
  await expect(page.locator('main table')).toContainText('Toy');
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

test('loot opens ranked by drop chance, with small samples after the rest', async ({ page }) => {
  const row = { stage: '', cheese: 'Gouda', min_amt: 1, max_amt: 1 };
  await page.route('**/hunt-data/records?*', (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get('kind') === 'periods') return route.fulfill({ json: [{ value: 'all_time', name: 'All time' }] });
    if (!params.has('id')) return route.fulfill({ json: [{ value: '246', name: 'Scrap Metal' }] });
    return route.fulfill({
      json: [
        { ...row, location: 'Catacombs', total_hunts: 500, total_catches: 250, total_drops: 50, drop_pct: 20 },
        { ...row, location: 'Meadow', total_hunts: 5, total_catches: 2, total_drops: 2, drop_pct: 100 },
        { ...row, location: 'Laboratory', total_hunts: 400, total_catches: 200, total_drops: 80, drop_pct: 40 },
      ],
    });
  });
  await page.goto('/loot-drops?id=246');
  const rows = page.getByRole('list', { name: 'Drops by location' }).getByRole('listitem');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('Laboratory');
  await expect(rows.nth(1)).toContainText('Catacombs');
  await expect(rows.nth(2)).toContainText('Meadow');
  await expect(rows.nth(2)).toContainText('small sample');
  await expect(rows.nth(0)).toContainText('1 per drop · 0.2 per hunt');
});

test('the chosen mouse links to its own page, though MHCT leaves off “Mouse”', async ({ page }) => {
  await page.route('**/hunt-data/records?*', (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get('kind') === 'periods') return route.fulfill({ json: [{ value: 'all_time', name: 'All time' }] });
    if (!params.has('id')) return route.fulfill({ json: [{ value: '5', name: 'Glazy' }] });
    return route.fulfill({
      json: {
        title: 'Attraction by location',
        columns: ['Location', 'Stage', 'Cheese', 'Attraction %', 'Margin of error %', 'Hunts'],
        rows: [],
        sort: 3,
      },
    });
  });
  await page.goto('/mouse-attraction?id=5');
  await expect(page.getByRole('link', { name: 'Go to the Glazy Mouse page' })).toHaveAttribute('href', '/mice/glazed');
});

test('an area MHCT names by itself shows the picture and link of the location it is part of', async ({ page }) => {
  await page.route('**/hunt-data/records?kind=loot&id=246*', (route) =>
    route.fulfill({
      json: [
        {
          location: 'Twisted Garden',
          stage: '',
          cheese: 'Duskshade Camembert',
          total_hunts: 400,
          total_catches: 200,
          total_drops: 100,
          min_amt: 1,
          max_amt: 1,
          drop_pct: 50,
        },
      ],
    }),
  );
  await page.goto('/loot-drops?id=246');
  const entries = page.getByRole('list', { name: 'Drops by location' });
  await expect(entries.getByRole('link', { name: 'Twisted Garden', exact: true })).toHaveAttribute(
    'href',
    '/locations/living-garden',
  );
  await expect(entries.locator('img[src$="/images/locations/living-garden.png"]')).toBeVisible();
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('the picker’s clear and show-options buttons are 44px each and side by side', async ({ page }) => {
    await page.goto('/loot-drops?id=246');
    await expect(page.getByRole('combobox', { name: 'Item', exact: true })).toHaveValue('Scrap Metal');
    const clear = await page.getByRole('button', { name: 'Clear item' }).boundingBox();
    const show = await page.getByRole('button', { name: 'Show options for item' }).boundingBox();
    const field = await page.getByRole('combobox', { name: 'Item', exact: true }).boundingBox();
    if (!clear || !show || !field) throw new Error('The picker did not render');
    for (const box of [clear, show]) expect([Math.round(box.width), Math.round(box.height)]).toEqual([44, 44]);
    expect(clear.x + clear.width).toBeLessThanOrEqual(show.x);
    // The picked name stops before the buttons.
    const padding = await page
      .getByRole('combobox', { name: 'Item', exact: true })
      .evaluate((input) => parseFloat(getComputedStyle(input).paddingRight));
    expect(field.x + field.width - padding).toBeLessThanOrEqual(clear.x);
  });
});
