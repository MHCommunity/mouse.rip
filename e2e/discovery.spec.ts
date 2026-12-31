import { expect, picked, test } from './fixtures';

test('the Guides filters fit on a phone and lead to Mouse rankings from Reference', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/guides');
  const filters = page.getByRole('group', { name: 'Filter guides' });
  const hunters = page.getByRole('region', { name: 'Player guides' });
  const rankings = page.getByRole('region', { name: 'Reference' }).getByRole('link', { name: /Mouse rankings/ });
  await page.evaluate(() => document.fonts.ready);
  const tops = await filters.getByRole('button').evaluateAll((els) => els.map((b) => b.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);
  await expect(hunters).toBeVisible();
  await expect(rankings).toHaveAttribute('href', '/mice/rankings');
  await filters.getByRole('button', { name: 'Reference' }).click();
  await expect(hunters).toBeHidden();
  await expect(rankings).toBeVisible();
  await filters.getByRole('button', { name: 'Player guides' }).click();
  await expect(rankings).toBeHidden();
  await filters.getByRole('button', { name: 'All' }).click();
  await expect(hunters).toBeVisible();
  await expect(rankings).toBeVisible();
});

test('find a hunting area by mouse or drop and go straight to its records', async ({ page }) => {
  await page.goto('/locations');
  const search = page.getByRole('searchbox', { name: 'Find a location, mouse, or drop' });
  await page.getByRole('combobox', { name: 'Filter by region', exact: true }).fill('Varmint Valley');
  await page.getByRole('option', { name: 'Varmint Valley', exact: true }).click();
  await picked(page);
  await search.fill('Nightmancer');
  await expect(page.getByRole('status').filter({ hasText: 'location' })).toHaveText('1 location');
  const area = page.getByRole('link', { name: /Fort Rox/ });
  await expect(area).toHaveAttribute('href', '/locations/fort-rox#local-mice');
  await search.fill('Howlite');
  await expect(area).toHaveAttribute('href', '/locations/fort-rox#local-loot');
  await area.click();
  await expect(page.locator('#local-loot')).toContainText('Howlite');
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Locations' }).click();
  await search.fill('leprechaun');
  await expect(page.getByText('No locations match "leprechaun".')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Search mice for “leprechaun”' })).toHaveAttribute(
    'href',
    '/mice?q=leprechaun',
  );
  await expect(page).toHaveURL(/\/locations\?q=leprechaun$/);
  await page.reload();
  await expect(search).toHaveValue('leprechaun');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(search).toHaveValue('');
  await expect(page).toHaveURL(/\/locations$/);
  await expect(page.getByLabel('Filter by region')).toHaveValue('');
});

test('a shop price links to the exact listing, including on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/items/aqua-base');
  // Sixteen shops sell it for the same price, so they share one row.
  const more = page.getByText('15 more shops', { exact: true });
  await more.click();
  const price = page.getByText('115,000 gold', { exact: true });
  await expect(price).toBeInViewport();
  await page.getByRole('link', { name: "King's Gauntlet", exact: true }).click();
  const row = page.locator('#shop-aqua_base');
  await expect(row).toBeInViewport();
  await expect(row).toContainText('115,000 gold');
  await expect(row.getByRole('link')).toHaveAttribute('href', '/items/aqua-base');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('an item links to its own bait selection and crafting quantities', async ({ page }) => {
  await page.goto('/items/ancient-cheese');
  await page
    .getByRole('link', { name: 'Catacombs', exact: true })
    .and(page.locator('[href^="/catch-rate-estimator"]'))
    .click();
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
  const search = page.getByRole('searchbox', { name: 'Search tools by name or abbreviation' });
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
  await page.getByRole('combobox', { name: 'Time period', exact: true }).fill('All time');
  await page.getByRole('option', { name: 'All time', exact: true }).click();
  await picked(page);
  await expect(page.getByRole('link', { name: 'Catacombs', exact: true })).toHaveAttribute(
    'href',
    '/locations/catacombs',
  );
});

test('a search can expand beyond the current region or category without retyping', async ({ page }) => {
  await page.goto('/locations');
  const place = page.getByRole('searchbox', { name: 'Find a location, mouse, or drop' });
  await page.getByLabel('Filter by region', { exact: true }).fill('Varmint Valley');
  await page.getByRole('option', { name: 'Varmint Valley', exact: true }).click();
  await picked(page);
  await place.fill('Zugzwang');
  await page.getByRole('button', { name: 'Search all regions' }).click();
  await expect(place).toBeFocused();
  await expect(place).toHaveValue('Zugzwang');
  await expect(page.locator('main .tool-card').first()).toBeVisible();
  await page.goto('/tools');
  await page.getByRole('button', { name: 'Maps', exact: true }).click();
  const tool = page.getByRole('searchbox', { name: 'Search tools by name or abbreviation' });
  await tool.fill('MoPi');
  await page.getByRole('button', { name: /in all categories/ }).click();
  await expect(tool).toBeFocused();
  await expect(tool).toHaveValue('MoPi');
  await expect(page.locator('main .tool-card[href="/moussu-picchu-calculator"]')).toBeVisible();
});

test('item and mouse searches accept names without punctuation and reset from a match', async ({ page }) => {
  for (const [directory, query, name] of [
    ['items', 'superbrie', 'SUPER|brie+'],
    ['items', 'metal scrap', 'Scrap Metal'],
    ['mice', 'assistant keepers', "Keeper's Assistant Mouse"],
    ['mice', 'keepers assistant', "Keeper's Assistant Mouse"],
  ]) {
    await page.goto('/' + directory);
    const search = page.getByLabel('Search ' + directory + ' by name');
    await search.fill(query);
    await expect(page.locator('main').getByRole('link', { name, exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
    await expect(page).toHaveURL(new RegExp('/' + directory + '$'));
  }
});

test('on a phone, find a recipe by its output, return to search and reopen the chosen batch', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/reference/crafting?item=unknown');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Recipe not found');
  await expect(page.locator('#recipe-detail')).toHaveCount(0);
  const search = page.getByLabel('Search recipes');
  await search.fill('Ultimate Charm');
  await expect(page.locator('#recipe-name')).toHaveText('Ultimate Charm');
  await search.fill('ss huntington');
  await page.getByRole('button', { name: /Christened Ship/ }).click();
  await expect(page.locator('#recipe-detail')).toBeFocused();
  await expect(page.getByRole('heading', { name: 'S.S. Huntington IV' })).toBeInViewport();
  await page.getByRole('button', { name: 'Find another recipe' }).click();
  await expect(search).toBeFocused();
  await search.fill('ancient cheese');
  await page.getByRole('button', { name: 'Ancient Cheese (6 pieces)' }).click();
  await page.getByLabel('Quantity needed').fill('100');
  await expect(page).toHaveURL(/item=ancient_cheese_6_pieces&quantity=100/);
  await page.reload();
  await expect(page.getByText('17 batches make 102.')).toBeVisible();
  await expect(page.getByText(/Already have an ingredient/)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await search.fill('xyzzy');
  await expect(page.getByText('No matching recipes.')).toBeVisible();
  await page.getByRole('button', { name: 'Show all recipes' }).click();
  await expect(search).toBeFocused();
  await expect(page).toHaveURL(/\/reference\/crafting$/);
});

test('Minlucks matches a mouse across its name, group and subgroup', async ({ page }) => {
  await page.goto('/minlucks');
  const search = page.getByLabel('Search mice or groups');
  await search.fill('dragon fulmina picchu');
  await expect(page.locator('main a[href="/mice/ful-mina-mountain-queen"]')).toBeVisible();
  await search.fill('dragon fulmina gnawnia');
  await expect(page.getByText(/No mice match/)).toBeVisible();
});

for (const [path, prefix] of [
  ['/mice?q=mouse', '/mice/'],
  ['/items?tradable=1', '/items/'],
]) {
  test('keyboard expansion continues at the first new result on ' + path, async ({ page }) => {
    await page.goto(path);
    const links = page.locator('main ul a[href^="' + prefix + '"]');
    await expect(links).toHaveCount(400);
    await page.getByRole('button', { name: /^Show all/ }).press('Enter');
    await expect(links.nth(400)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(links.nth(401)).toBeFocused();
  });
}

test('keyboard expansion continues at the next recipe or currency, including a lazy load', async ({ page }) => {
  await page.goto('/reference/crafting');
  const recipes = page.locator('main button[aria-pressed]');
  await expect(recipes).toHaveCount(12);
  await page.getByRole('button', { name: 'Show 24 more recipes' }).press('Enter');
  await expect(recipes.nth(12)).toBeFocused();
  await page.getByLabel('Search recipes').fill('cheese ancient');
  await expect(page.getByRole('button', { name: 'Ancient Cheese (6 pieces)' })).toBeVisible();
  await page.goto('/reference/currencies');
  const section = page.getByRole('region', { name: 'currencies, shops, or purchases' });
  await section.getByRole('button', { name: /Show \d+ more/ }).press('Enter');
  await expect(section.locator(':scope > ul > li').nth(24)).toBeFocused();
});

test('Minlucks saves the typed search before the next result paint', async ({ page }) => {
  await page.goto('/minlucks?power=physical#main-content');
  await expect(page.locator('main ul a[href^="/mice/"]').first()).toBeVisible();
  const search = page.getByLabel('Search mice or groups');
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await search.fill('glazy');
  await expect(page).toHaveURL(/q=glazy&power=physical#main-content$/);
  await page.clock.resume();
});

test('recipe searches keep the live selection and amount in a shared link', async ({ page }) => {
  await page.goto('/reference/crafting?item=ancient_cheese_6_pieces&quantity=100');
  const search = page.getByLabel('Search recipes');
  await expect(search).toHaveValue('Ancient Cheese (6 pieces)');
  await search.fill('ss huntington');
  await expect(page.locator('#recipe-name')).toHaveText('S.S. Huntington IV');
  await expect(page.getByLabel('Quantity needed')).toHaveValue('100');
  await page.reload();
  await expect(page.locator('#recipe-name')).toHaveText('S.S. Huntington IV');
  await expect(search).toHaveValue('ss huntington');
  await expect(page.getByLabel('Quantity needed')).toHaveValue('100');
});

test('a shared recipe found past the first page stays visible in its search', async ({ page }) => {
  await page.goto('/reference/crafting');
  const search = page.getByLabel('Search recipes');
  await search.fill('cheese');
  await page.getByRole('button', { name: /Show \d+ more recipes/ }).click();
  const selection = page.locator('main button[aria-pressed]').nth(12);
  await selection.click();
  await expect(selection).toHaveAttribute('aria-pressed', 'true');
  const recipe = await selection.innerText();
  await page.reload();
  await expect(search).toHaveValue('cheese');
  await expect(selection).toHaveAttribute('aria-pressed', 'true');
  await expect(selection).toHaveText(recipe, { useInnerText: true });
});

test('exact item aliases win over partial names in the directory and stat tables', async ({ page }) => {
  for (const [query, slug, kind] of [
    ['sb', 'super-brie-cheese', 'bait'],
    ['sb+', 'super-brie-cheese', 'bait'],
    ['ssdb', 'upgraded-denture-base', 'base'],
  ]) {
    const q = encodeURIComponent(query);
    await page.goto('/items?q=' + q);
    await expect(page.locator('main a[href^="/items/"]:not([href^="/items/type/"])').first()).toHaveAttribute(
      'href',
      '/items/' + slug,
    );
    await page.goto('/items/type/' + kind + '?q=' + q);
    await expect(page.locator('main tbody th a').first()).toHaveAttribute('href', '/items/' + slug);
  }
  await page.goto('/items?type=weapon&q=sb');
  await expect(page.getByRole('link', { name: 'Goldfrost Crossbow Trap', exact: true })).toBeVisible();
  await expect(page.locator('main a[href="/items/super-brie-cheese"]')).toHaveCount(0);
});

test('tool abbreviations and category survive a visit and Back', async ({ page }) => {
  await page.goto('/tools?category=by-region&from=home');
  const search = page.getByRole('searchbox', { name: 'Search tools by name or abbreviation' });
  await expect(page.getByRole('button', { name: 'By region' })).toHaveAttribute('aria-pressed', 'true');
  await search.pressSequentially('FI');
  const cards = page.locator('main .tool-card');
  await expect(cards).toHaveCount(1);
  await cards.first().click();
  await expect(page).toHaveURL(/floating-islands-calculator/);
  await page.goBack();
  await expect(search).toHaveValue('FI');
  await expect(page.getByRole('button', { name: 'By region' })).toHaveAttribute('aria-pressed', 'true');
  await search.fill('VR');
  await expect(cards).toHaveCount(2);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page).toHaveURL(/\/tools\?from=home$/);
  await expect(search).toBeFocused();
  await page.goto('/tools?category=gone&q=map+planner');
  await expect(cards).toHaveCount(1);
  await expect(cards).toHaveAttribute('href', '/map-planner');
  await expect(page).toHaveURL(/\/tools\?q=map\+planner$/);
});

test('userscripts keep working tag links and installation help beside the download', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/userscripts');
  const main = page.locator('main');
  await main.getByRole('link', { name: /Minluck and catch rate tool/ }).click();
  await expect(main.getByRole('link', { name: /Install on Greasy Fork/ })).toHaveAttribute(
    'href',
    /^https:\/\/greasyfork\.org\/en\/scripts\/447193-/,
  );
  await expect(main.getByRole('link', { name: 'MouseHunt Improved' })).toHaveAttribute('href', '/mousehunt-improved');
  await main.getByText('Userscript managers by browser').press('Enter');
  await expect(main.getByText(/Allow User Scripts/)).toBeVisible();
  await main.getByRole('link', { name: 'Stats', exact: true }).click();
  await expect(page).toHaveURL(/userscripts\/tags\/stats$/);
  await expect(main.getByRole('link', { name: /Minluck and catch rate tool/ })).toBeVisible();
});
