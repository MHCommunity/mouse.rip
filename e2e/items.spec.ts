import { hydrated } from './hydrated';
import { expect, marketHistory, stubOutsideServices, test } from './fixtures';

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

test('a shared category search keeps its group and layout', async ({ page }) => {
  await page.goto('/items/type/stat');
  await hydrated(page);
  const groups = page.getByRole('group', { name: /by group/ });
  const currency = groups.getByRole('button', { name: /Currency/ });
  await currency.click();
  await expect(page).toHaveURL(/sub=currency/);
  await page.getByRole('button', { name: 'List', exact: true }).click();
  const search = page.getByRole('searchbox', { name: 'Search special items' });
  await search.fill('zzzzzz');
  await expect(page.getByText('No matching items')).toBeVisible();
  await page.reload();
  await expect(currency).toHaveAttribute('aria-pressed', 'true');
  await expect(search).toHaveValue('zzzzzz');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page).toHaveURL('/items/type/stat?view=list');
  await expect(page.locator('#currency')).toBeVisible();
});

test('category links and group anchors work without scripts', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await stubOutsideServices(page);
    await page.goto('/items/type/stat');
    await page
      .getByRole('navigation', { name: /by group/ })
      .getByRole('link', { name: /Currency/ })
      .click();
    await expect(page.locator('#currency')).toBeInViewport();
    const list = page.locator('#currency > ul');
    await expect(list).toHaveClass(/\S/);
    await expect(list).toHaveCSS('display', 'grid');
    const item = list.locator('li > a[href^="/items/"]').first();
    await expect(item).toBeVisible();
    await expect(item).toHaveCSS('display', 'flex');
  } finally {
    await context.close();
  }
});

test('potions can be found by what they make', async ({ page }) => {
  await page.goto('/items/type/potion');
  await hydrated(page);
  await page.getByRole('searchbox', { name: 'Search potions' }).fill('Runic Cheese');
  await expect(page.locator('main a[href="/items/runic-cheese-potion"]')).toContainText('Makes Runic Cheese');
});

test('adventure search keeps the rank across screen sizes and links to the hunt', async ({ page }) => {
  await page.goto('/items/type/adventure');
  await hydrated(page);
  await page
    .getByRole('group', { name: 'Adventures by rank' })
    .getByRole('button', { name: /Legendary/ })
    .click();
  const search = page.getByRole('searchbox', { name: /Search adventures/ });
  await search.fill('Acolyte Mouse');
  await expect(page.locator('main a[href="/locations/acolyte-realm"]')).toHaveText('Acolyte Realm');
  await page.setViewportSize({ width: 360, height: 800 });
  await page.reload();
  const select = page.getByRole('combobox', { name: 'Adventure rank' });
  await expect(select).toHaveValue('legendary');
  await expect(search).toHaveValue('Acolyte Mouse');
  await expect(page.locator('main a[href="/items/catch-acolyte-adv"]')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await search.fill('Forbidden Grove');
  await expect(page.locator('main a[href="/items/catch-acolyte-adv"]')).toBeVisible();
  await search.clear();
  await select.selectOption('past-adventures');
  await expect(page.locator('#past-adventures')).toBeVisible();
  await expect(page.locator('#legendary')).toHaveCount(0);
});

test('equipment cards and search fit a narrow phone at double text size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/items');
  await hydrated(page);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const input = page.getByRole('textbox', { name: 'Search items by name' });
  expect(await input.evaluate((el) => el.clientWidth)).toBeGreaterThan(150);
  const weapons = page.locator('main a[href="/items/type/weapon"]');
  const bases = page.locator('main a[href="/items/type/base"]');
  await expect(weapons).toBeVisible();
  expect((await bases.boundingBox())!.y).toBeGreaterThan((await weapons.boundingBox())!.y);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320);
});

test('large text leaves room for category names and filters on narrow phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/items/type/convertible');
  await hydrated(page);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const groups = page.getByRole('combobox', { name: /by group/ });
  await groups.selectOption('treasure_chests');
  await expect(page).toHaveURL(/sub=treasure_chests/);
  const heading = page.getByRole('heading', { level: 1 });
  await expect
    .poll(() => heading.evaluate((el) => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1))
    .toBe(true);
  await expect(page.locator('main li a[href="/items/catacombs-treasure-chest-convertible"]')).toContainText(
    'listed rewards',
  );
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320);
});

test('a price shows its trend while the item is trading', async ({ page }) => {
  const data = marketHistory(114);
  data.market_data.unshift(marketHistory(114, 90).market_data.at(-1)!);
  data.market_data[0].price = 900;
  await page.route(/^https:\/\/api\.markethunt\.win\/items\/\d+$/, (route) => route.fulfill({ json: data }));
  await page.goto('/items/super-brie-cheese');
  await expect(page.getByText(/43.3% over 90 days/)).toBeVisible();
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
  await expect(page.getByText('No price history for this item.')).toBeVisible();
});

test('the price chart can be read as a table', async ({ page }) => {
  await page.goto('/items/super-brie-cheese');
  await page.getByText('Show these prices as a table').click();
  const table = page.getByRole('table', { name: 'Price and amount traded for each day in the chart' });
  await expect(table.getByRole('row')).toHaveCount(31);
  const region = page.getByRole('region', { name: 'Daily prices' });
  await page.keyboard.press('Tab');
  await expect(region).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => region.evaluate((frame) => frame.scrollTop)).toBeGreaterThan(0);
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

test('opening a result immediately after selecting a group preserves the group on Back', async ({ page }) => {
  await page.goto('/items?type=stat');
  const currency = page.getByRole('group', { name: 'Special groups' }).getByRole('button', { name: /Currency/ });
  const link = page.locator('main ul a[href^="/items/"]').first();
  await expect(link).toBeVisible();
  await currency.click();
  await link.click();
  await expect(page).toHaveURL(/\/items\/[a-z0-9-]+$/);
  await page.goBack();
  await expect(currency).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/sub=currency/);
});

test('an old subgroup never silently filters out unrelated item types', async ({ page }) => {
  await page.goto('/items?type=base&sub=currency&q=Clockwork');
  await expect(page.getByRole('link', { name: 'Clockwork Base', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/type=base&q=Clockwork$/);
  await page.goto('/items?type=stat&sub=other');
  await expect(
    page.getByRole('group', { name: 'Special groups' }).getByRole('button', { name: /Other/ }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('a sparse price range never borrows an older sale, even on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const latest = marketHistory(114).market_data.at(-1)!;
  const previous = marketHistory(114, 180).market_data.at(-1)!;
  await page.route(/^https:\/\/api\.markethunt\.win\/items\/\d+$/, (route) =>
    route.fulfill({ json: { market_data: [{ ...previous, price: 10 }, latest] } }),
  );
  await page.goto('/items/super-brie-cheese');
  await page.getByText('Show these prices as a table').click();
  const rows = page.getByRole('table', { name: /Price and amount/ }).getByRole('row');
  await expect(rows).toHaveCount(2);
  await expect(page.getByRole('region', { name: 'Daily prices' })).toHaveCount(0);
  await expect(page.getByText(/Only one trading day/)).toBeVisible();
  await expect(page.getByRole('img', { name: /Price history/ })).toHaveCount(0);
  await page.getByRole('group', { name: 'Chart range' }).getByText('1y').click();
  await expect(rows).toHaveCount(3);
  await expect(page.getByRole('img', { name: /Price history/ })).toBeVisible();
  await expect(page.getByText(/12,800\.0% since/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('a long price chart keeps peaks between samples and handles missing SB prices on hover', async ({ page }) => {
  const data = Array.from({ length: 403 }, (_, i) => ({
    date: new Date(Date.now() - (403 - i) * 86_400_000).toISOString().slice(0, 10),
    price: i === 33 ? 9000 : 200,
  }));
  await page.route(/^https:\/\/api\.markethunt\.win\/items\/\d+$/, (route) =>
    route.fulfill({ json: { market_data: data } }),
  );
  await page.goto('/items/super-brie-cheese');
  await page.getByRole('group', { name: 'Chart range' }).getByText('All').click();
  const chart = page.getByRole('img', { name: /Price history/ });
  await expect(chart).toHaveAccessibleName(/ranging 200 to 9,000/);
  await expect(page.getByText(/Unchanged since/)).toBeVisible();
  await chart.hover();
  await expect(page.getByText('200 gold', { exact: true })).toBeVisible();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText('Average price: 200g');
  await expect(tip).not.toContainText('Volume');
  await page.mouse.move(0, 0);
  await expect(tip).toHaveCount(0);
});

test('reward values recover from a bad price list without a reload', async ({ page }) => {
  let broken = true;
  await page.route('https://api.markethunt.win/items', (route) =>
    route.fulfill({
      json: broken
        ? [{}]
        : [
            { item_info: { item_id: 106 }, latest_market_data: { price: 100 } },
            { item_info: { item_id: 157 }, latest_market_data: { price: 450 } },
          ],
    }),
  );
  await page.goto('/items/unstable-curd-convertible');
  await expect(page.getByRole('link', { name: 'Onyx Gorgonzola', exact: true }).first()).toBeVisible();
  const message = page.getByRole('alert').filter({ hasText: /reward prices/ });
  await expect(message).toBeVisible();
  broken = false;
  await message.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('~191 gold')).toBeVisible();
  await expect(page.getByText(/currently sells for/)).toHaveCount(0);
  await expect(page.getByText(/last Marketplace sale was 450 gold/)).toBeVisible();
});

test('map pieces link to locations by public name', async ({ page }) => {
  await page.goto('/items/zz-library-key-map-piece');
  const section = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Where to use it' }) });
  await expect(section.getByRole('link', { name: 'Crystal Library' })).toHaveAttribute(
    'href',
    '/locations/crystal-library',
  );
});

test('reading a price on a narrow screen leaves the chart under the pointer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/items/super-brie-cheese');
  const chart = page.getByRole('img', { name: /Price history/ });
  await chart.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  const before = await chart.boundingBox();
  await page.mouse.move(before!.x + before!.width / 2, before!.y + 3);
  await expect(page.getByText(/^\d+ traded$/)).toBeVisible();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText(/Average price: [\d,]+g.*Volume: \d+/);
  const box = (await tip.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(await chart.boundingBox()).toEqual(before);
});

test('price and volume repaint in place with the theme and keep the selected range', async ({ page }) => {
  const data = marketHistory(114);
  data.market_data.unshift(marketHistory(114, 180).market_data.at(-1)!);
  let requests = 0;
  await page.route(/^https:\/\/api\.markethunt\.win\/items\/\d+$/, (route) => {
    requests++;
    return route.fulfill({ json: data });
  });
  await page.goto('/items/super-brie-cheese');
  const ranges = page.getByRole('group', { name: 'Chart range' });
  const year = ranges.getByRole('button', { name: '1y' });
  await year.click();
  const chart = page.getByRole('img', { name: /Price history/ });
  await expect(chart).toBeVisible();
  const theme = page.getByRole('group', { name: 'Theme', exact: true }).first();
  await theme.getByRole('button', { name: 'Light', exact: true }).click();
  const bars = () =>
    chart.evaluate((canvas: HTMLCanvasElement) => {
      const y = Math.floor(canvas.height * 0.9);
      const pixels = canvas.getContext('2d')!.getImageData(0, y, canvas.width, 1).data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] === 255) return pixels[i];
      }
      return -1;
    });
  await expect.poll(bars).toBeGreaterThan(150);
  await theme.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect
    .poll(async () => {
      const channel = await bars();
      return channel >= 0 && channel < 150;
    })
    .toBe(true);
  await expect(year).toHaveAttribute('aria-pressed', 'true');
  await expect(chart).toHaveCount(1);
  expect(requests).toBe(1);
});
