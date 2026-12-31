import { expect, picked, stubMhct, test } from './fixtures';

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

test('Maps pairs the clue lookups in a single row on desktop and stacks cards on phones', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/tools');
  const cards = page.getByRole('region', { name: 'Maps', exact: true }).getByRole('listitem');
  const tops = () => cards.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
  await expect(cards).toHaveCount(3);
  await expect(cards.last().getByRole('link')).toHaveText(['Map clues', 'Maps by clue']);
  expect(new Set(await tops()).size).toBe(1);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(new Set(await tops()).size).toBe(3);
  const loot = page.getByRole('region', { name: 'Loot', exact: true });
  await expect(loot.getByRole('listitem').filter({ hasText: 'Convertible contents' }).getByRole('link')).toHaveText([
    'Convertible contents',
    'Convertibles by item',
  ]);
});

test('filter tools by purpose and search the MHCT names', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('button', { name: 'Maps', exact: true }).click();
  const query = page.getByRole('searchbox', { name: 'Search tools by name or abbreviation' });
  await query.fill('mapper');
  await expect(page.locator('main .tool-card')).toHaveAttribute('href', '/map-clues');
  await query.fill('reverse mapper');
  await expect(page.locator('main .tool-card')).toHaveCount(1);
  await expect(page.locator('main .tool-card')).toHaveAttribute('href', '/maps-by-clue');
  await query.fill('converter');
  await page.getByRole('button', { name: /Show 1 match in all categories/ }).click();
  await expect(page.locator('main .tool-card')).toHaveAttribute('href', '/convertible-contents');
  await query.fill('reverse converter');
  await expect(page.locator('main .tool-card')).toHaveAttribute('href', '/convertibles-by-item');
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
  await expect(page.getByText('No records for this selection.')).toBeVisible();
  await expect(page).toHaveURL(/time=3_days/);
  await page.getByRole('button', { name: 'Search all time' }).click();
  await expect(page).toHaveURL(/loot-drops\?id=246$/);
  await expect(page.getByRole('button', { name: 'Show options for time period' })).toBeFocused();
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
  await expect(page.getByRole('combobox', { name: 'Sort by', exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('navigation', { name: 'Mobile' }).getByRole('link', { name: 'Tools' }).click();
  await expect(page).toHaveURL(/\/tools$/);
});

test('a map on a mouse page opens its clues with the map selected', async ({ page }) => {
  await stubMhct(page, {
    ids: { map: [{ mhct_id: 146, name: 'Nice List', kind: 'map' }] },
    records: () => [{ mouse: 'Toy', rate: 3930, seen_maps: 393, total_maps: 1000 }],
  });
  await page.goto('/mice/toy');
  await page.getByRole('link', { name: /^Nice List .*%/ }).click();
  await expect(page).toHaveURL(/\/map-clues\?id=146$/);
  await expect(page.getByRole('combobox', { name: 'Map', exact: true })).toHaveValue('Nice List');
  await expect(page.locator('main table')).toContainText('Toy');
});

test('a map found by its clue links to that map’s clues', async ({ page }) => {
  await stubMhct(page, {
    ids: {
      mousemaps: [{ mhct_id: 5, name: 'Glazy', kind: 'mouse', id: 192, type: 'glazed' }],
      map: [{ mhct_id: 77, name: 'Glazy Map', kind: 'map' }],
    },
    records: (kind) =>
      kind === 'map'
        ? [{ mouse: 'Glazy', rate: 5000, seen_maps: 5, total_maps: 10 }]
        : [{ map: 'Glazy Map', rate: 5000, seen_maps: 5, total_maps: 10 }],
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
  const row = { stage: null, cheese: 'Gouda', min_amt: 1, max_amt: 1 };
  await stubMhct(page, {
    ids: { loot: [{ mhct_id: 246, name: 'Scrap Metal', kind: 'item', id: 246, type: 'scrap_metal_craft_item' }] },
    records: () => [
      { ...row, location: 'Catacombs', total_hunts: 500, total_catches: 250, total_drops: 50, drop_pct: 20 },
      { ...row, location: 'Meadow', total_hunts: 120, total_catches: 2, total_drops: 2, drop_pct: 100 },
      { ...row, location: 'Laboratory', total_hunts: 400, total_catches: 200, total_drops: 80, drop_pct: 40 },
    ],
  });
  await page.goto('/loot-drops?id=246');
  const rows = page.getByRole('list', { name: 'Drops by location' }).getByRole('listitem');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('Laboratory');
  await expect(rows.nth(1)).toContainText('Catacombs');
  await expect(rows.nth(2)).toContainText('Meadow');
  await expect(rows.nth(2)).toContainText('small sample');
  await expect(rows.nth(0)).toContainText('1 per drop, 0.2 per hunt');
  await page.setViewportSize({ width: 320, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const sort = page.getByRole('combobox', { name: 'Sort by', exact: true });
  await expect(sort).toHaveValue('3');
  expect(await sort.evaluate((el) => el.clientWidth)).toBeGreaterThan(260);
  await page.getByRole('button', { name: 'Descending ↓' }).click();
  await expect(page.getByRole('button', { name: 'Ascending ↑' })).toBeVisible();
  await expect(rows.first()).toContainText('Catacombs');
});

test('the chosen mouse links to its own page, though MHCT leaves off “Mouse”', async ({ page }) => {
  await stubMhct(page, {
    ids: { mouse: [{ mhct_id: 5, name: 'Glazy', kind: 'mouse', id: 192, type: 'glazed' }] },
    records: () => [],
  });
  await page.goto('/mouse-attraction?id=5');
  await expect(page.getByRole('link', { name: 'Go to the Glazy Mouse page' })).toHaveAttribute('href', '/mice/glazed');
});

test('an area MHCT names by itself shows the picture and link of the location it is part of', async ({ page }) => {
  await stubMhct(page, {
    records: () => [
      {
        location: 'Twisted Garden',
        stage: null,
        cheese: 'Duskshade Camembert',
        total_hunts: 400,
        total_catches: 200,
        total_drops: 100,
        min_amt: 1,
        max_amt: 1,
        drop_pct: 50,
      },
    ],
  });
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

test('a failed scavenger lookup stays unknown and retries only that item', async ({ page }) => {
  const requests: string[] = [];
  await stubMhct(page, {
    records: (_kind, id) => {
      requests.push(id);
      if (id === '3' && requests.filter((value) => value === id).length === 1) return [{ error: 'Unavailable' }];
      const drop = {
        location: 'Catacombs',
        stage: null,
        total_drops: 20,
        total_hunts: 200,
        total_catches: 100,
        cheese: 'Gouda',
        drop_pct: 20,
      };
      return [{ ...drop, total_hunts: 1, total_catches: 1, total_drops: 1, cheese: 'Brie', drop_pct: 100 }, drop];
    },
  });
  await page.goto('/scavenger-map-planner');
  const box = page.getByLabel('Paste one item per line');
  await box.fill('1. Scrap Metal × 3\n2. Radioactive Sludge');
  await page.getByRole('button', { name: 'Find hunting spots (2)' }).click();
  await expect(page.getByText(/Couldn’t load Radioactive Sludge/)).toBeVisible();
  await expect(page.getByText('1 of 1 item checked')).toBeVisible();
  await expect(page.getByText(/Missing Radioactive/)).toHaveCount(0);
  await expect(page.getByText('Gouda', { exact: true })).toBeVisible();
  await expect(page.getByText('Brie', { exact: true })).toBeHidden();
  await page.getByText('Other cheeses (1)').click();
  await expect(page.getByText(/1 catch in 1 hunt, small sample/)).toBeVisible();
  await page.getByRole('button', { name: 'Retry failed items' }).click();
  await expect(page.getByText('2 of 2 items')).toBeVisible();
  expect(requests.sort()).toEqual(['246', '3', '3']);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(box).toBeFocused();
});

test('keyboard expansion reaches new hunting spots and loot records', async ({ page }) => {
  await stubMhct(page, {
    records: () =>
      Array.from({ length: 30 }, (_, index) => ({
        location: 'Area ' + (index + 1),
        stage: null,
        total_drops: 20,
        total_hunts: 200,
        total_catches: 100,
        cheese: 'Gouda',
        drop_pct: 20,
      })),
  });
  await page.goto('/scavenger-map-planner');
  await page.getByLabel('Paste one item per line').fill('Scrap Metal');
  await page.getByRole('button', { name: 'Find hunting spots (1)' }).click();
  await page.getByRole('button', { name: /Show more/ }).press('Enter');
  await expect(page.locator('main details > summary').nth(10)).toBeFocused();
  await page.goto('/loot-drops?id=246');
  await page.getByRole('button', { name: /Show more/ }).press('Enter');
  await expect(page.getByRole('list', { name: 'Drops by location' }).getByRole('listitem').nth(25)).toBeFocused();
});

for (const width of [390, 1280]) {
  test('keyboard expansion uses the visible hunt records at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await stubMhct(page, {
      ids: { mousemaps: [{ mhct_id: 5, name: 'Glazy', kind: 'mouse' }] },
      records: () =>
        Array.from({ length: 30 }, (_, i) => ({ map: 'Map ' + i, rate: 5000, seen_maps: 5, total_maps: 10 })),
    });
    await page.goto('/maps-by-clue?id=5');
    await page.getByRole('button', { name: /Show more/ }).press('Enter');
    const row =
      width < 1024
        ? page.getByRole('list', { name: 'Maps with this clue' }).getByRole('listitem')
        : page.locator('main tbody tr');
    await expect(row.nth(25)).toBeFocused();
  });
}

test('singular and plural loot names search and count as one MHCT item', async ({ page }) => {
  const ids = {
    loot: [
      { mhct_id: 175, name: 'Bolt of Cloth', kind: 'item', type: 'bolt_of_cloth_craft_item' },
      { mhct_id: 175, name: 'Bolts of Cloth', kind: 'item', type: null },
    ],
  };
  await stubMhct(page, { ids });
  await page.goto('/loot-drops');
  const item = page.getByRole('combobox', { name: 'Item', exact: true });
  await item.fill('Bolts of Cloth');
  await page.getByRole('option', { name: 'Bolt of Cloth', exact: true }).click();
  await picked(page);
  await expect(item).toHaveValue('Bolt of Cloth');
  await expect(page.getByRole('link', { name: 'Go to the Bolt of Cloth page' })).toHaveAttribute(
    'href',
    '/items/bolt-of-cloth-craft-item',
  );
  await page.goto('/scavenger-map-planner');
  await page.getByLabel('Paste one item per line').fill('2 Bolts of Cloth\nBolt of Cloth (1/2)');
  await page.getByRole('button', { name: 'Find hunting spots (1)' }).click();
  await expect(page.getByText('1 of 1 item')).toBeVisible();
});

test('loot quantities sort numerically and include the average per catch', async ({ page }) => {
  await stubMhct(page, {
    records: () =>
      [
        { location: 'Meadow', min_amt: 2, max_amt: 4, total_drops: 150 },
        { location: 'Catacombs', min_amt: 10, max_amt: 12, total_drops: 550 },
        { location: 'Laboratory', min_amt: 5, max_amt: 7, total_drops: 250 },
      ].map((row) => ({ ...row, stage: null, cheese: 'Gouda', total_hunts: 200, total_catches: 100, drop_pct: 50 })),
  });
  await page.goto('/loot-drops?id=246');
  const rows = page.getByRole('list', { name: 'Drops by location' }).getByRole('listitem');
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption({ label: 'Quantity' });
  await expect(rows.nth(0)).toContainText('Catacombs');
  await expect(rows.nth(1)).toContainText('Laboratory');
  await expect(rows.nth(2)).toContainText('Meadow');
  await expect(rows.nth(0)).toContainText('5.5 per catch');
  await page.getByRole('button', { name: 'Descending ↓' }).click();
  await expect(rows.nth(0)).toContainText('Meadow');
  await expect(rows.nth(2)).toContainText('Catacombs');
});

test('impossible loot records are retryable without losing the chosen item', async ({ page }) => {
  await stubMhct(page, {
    records: () => [
      { location: 'Meadow', cheese: 'Brie', total_hunts: 20, total_catches: 10, total_drops: 20, drop_pct: 120 },
    ],
  });
  await page.goto('/loot-drops?id=246');
  const retry = page.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await stubMhct(page);
  await retry.press('Enter');
  await expect(page.getByRole('button', { name: 'Show options for item' })).toBeFocused();
  await expect(page.getByRole('list', { name: 'Drops by location' })).toContainText('Catacombs');
  await expect(page.getByRole('combobox', { name: 'Item', exact: true })).toHaveValue('Scrap Metal');
});

test('retrying the scavenger item list keeps the map and keyboard focus', async ({ page }) => {
  await page.route('https://api.mouse.rip/mhct/ids/loot', (route) => route.fulfill({ json: { error: 'Unavailable' } }));
  await page.goto('/scavenger-map-planner');
  const box = page.getByLabel('Paste one item per line');
  await box.fill('1,200 × Scrap Metal');
  const retry = page.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  await stubMhct(page);
  await retry.press('Enter');
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('1,200 × Scrap Metal');
  await expect(page.getByRole('button', { name: 'Find hunting spots (1)' })).toBeEnabled();
});

test('loot yields keep the linked item and omit target times', async ({ page }) => {
  await stubMhct(page);
  await page.goto('/items/scrap-metal-craft-item#tools');
  const drops = page.getByRole('heading', { name: 'Hunting drops' }).locator('..');
  await drops.getByRole('link', { name: 'Compare drops by location' }).click();
  await expect(page).toHaveURL(/loot-drops\?item=scrap_metal_craft_item$/);
  await page.getByText('Compare drops per hunt with my trap').click();
  await page.getByText('Enter stats', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Power type' }).fill('Phys');
  await page.getByRole('option', { name: 'Physical' }).click();
  await picked(page);
  await page.getByLabel('Power', { exact: true }).fill('20000');
  await page.getByLabel('Luck', { exact: true }).fill('40');
  await expect(page.getByText(/Long-run averages for Scrap Metal/)).toBeVisible();
  await expect(page.locator('details a[href^="/catch-rate-estimator?"]').first()).toBeVisible();
  const evidence = page.locator('details details').filter({ hasText: 'drop chance' }).first();
  await expect(evidence.locator('summary')).not.toContainText(/MHCT|MH-Tools|[\d,]+ attractions/);
  await evidence.locator('summary').click();
  await expect(evidence.getByText(/visit per hunt × .* catch per visit × .* drop chance/).first()).toBeVisible();
  await page.getByLabel('Power', { exact: true }).fill('0');
  await page.getByLabel('Luck', { exact: true }).fill('0');
  await expect(page.getByText(/No catches predicted/)).toBeVisible();
});

test('record lookups accept full mouse names and prioritize bait abbreviations before partial matches', async ({
  page,
}) => {
  const items = [
    ...Array.from({ length: 85 }, (_, i) => ({ mhct_id: 500 + i, name: 'Oasis Bead ' + i })),
    { mhct_id: 114, name: 'SUPER|brie+', kind: 'item', type: 'super_brie_cheese' },
  ];
  const mice = [{ mhct_id: 165, name: 'Acolyte', kind: 'mouse', type: 'acolyte' }];
  await stubMhct(page, {
    ids: { loot: items, itemconvertibles: items, mousemaps: [...items, ...mice], mouse: mice },
    records: () => [],
  });
  for (const route of ['loot-drops', 'convertibles-by-item', 'maps-by-clue', 'mouse-attraction']) {
    await page.goto('/' + route);
    const field = page.locator('main').getByRole('combobox').first();
    const mouse = route === 'mouse-attraction';
    await field.fill(mouse ? 'Acolyte Mouse' : 'SB+');
    const first = page.getByRole('option').first();
    await expect(first).toHaveText(mouse ? 'Acolyte' : 'SUPER|brie+');
    await first.click();
    await expect(page).toHaveURL(mouse ? /id=165/ : /id=114/);
  }
});

test('changing loot and returning from an estimate keeps the trap until the comparison is closed', async ({ page }) => {
  await page.goto('/loot-drops?item=scrap_metal_craft_item');
  const toggle = page.getByText('Compare drops per hunt with my trap');
  await toggle.click();
  await page.getByText('Enter stats', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Power type' }).fill('Phys');
  await page.getByRole('option', { name: 'Physical' }).click();
  const power = page.getByLabel('Power', { exact: true });
  await power.fill('5000');
  await page.getByLabel('Luck', { exact: true }).fill('20');
  await expect(page.getByText(/Long-run averages for Scrap Metal/)).toBeVisible();
  await page.getByRole('combobox', { name: 'Item', exact: true }).fill('Sludge');
  await page.getByRole('option', { name: 'Radioactive Sludge' }).click();
  await expect(page.getByText(/Long-run averages for Radioactive Sludge/)).toBeVisible();
  await expect(power).toHaveValue('5000');
  await page.locator('details a[href^="/catch-rate-estimator?"]').first().click();
  await expect(page).toHaveURL(/catch-rate-estimator\?.*power=5000/);
  await page.goBack();
  await expect(power).toHaveValue('5000');
  await expect(page.getByLabel('Luck', { exact: true })).toHaveValue('20');
  await toggle.click();
  await expect(page).not.toHaveURL(/trap=/);
  await expect(page).toHaveURL(/id=3/);
  await toggle.click();
  await expect(power).toHaveValue('5000');
});

test('loot and scavenger rank a drop by the catches behind it, not attempts', async ({ page }) => {
  const row = { location: 'Catacombs', stage: null, total_hunts: 200, min_amt: 1, max_amt: 1 };
  await stubMhct(page, {
    records: () => [
      { ...row, cheese: 'Brie', total_catches: 10, total_drops: 8, drop_pct: 80 },
      { ...row, cheese: 'Gouda', total_catches: 100, total_drops: 20, drop_pct: 20 },
    ],
  });
  await page.goto('/loot-drops?id=246');
  const rows = page.getByRole('list', { name: 'Drops by location' }).getByRole('listitem');
  await expect(rows.first()).toContainText('Gouda');
  await expect(rows.last()).toContainText('small sample');
  await page.goto('/scavenger-map-planner');
  await page.getByLabel('Paste one item per line').fill('Scrap Metal');
  await page.getByRole('button', { name: 'Find hunting spots (1)' }).click();
  await expect(page.getByText('Gouda', { exact: true })).toBeVisible();
  await page.getByText('Other cheeses (1)').click();
  await expect(page.getByText(/10 catches in 200 hunts, small sample/)).toBeVisible();
});

test('an unavailable period list offers one recovery without silently changing the requested period', async ({
  page,
}) => {
  await page.route('https://api.mouse.rip/mhct/filters', (route) => route.fulfill({ json: { error: 'Unavailable' } }));
  await page.goto('/loot-drops?id=246&time=3_days');
  await expect(page.locator('main').getByRole('alert')).toContainText('Couldn’t load time periods.');
  await expect(page.getByRole('combobox', { name: 'Time period' })).toHaveCount(0);
  await expect(page.getByText('Catacombs', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Search all time' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Show options for item' })).toBeFocused();
  await expect(page.locator('main').getByRole('alert')).toContainText('Only all-time results are available.');
  await expect(page.getByText('Catacombs', { exact: true })).toBeVisible();
  await stubMhct(page);
  await page.getByRole('button', { name: 'Try again' }).press('Enter');
  await expect(page.getByRole('combobox', { name: 'Time period' })).toHaveValue('All time');
  await expect(page.getByRole('combobox', { name: 'Item', exact: true })).toHaveValue('Scrap Metal');
});
