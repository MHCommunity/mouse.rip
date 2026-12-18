import { readFile } from 'node:fs/promises';
import { expect, test, timers } from './fixtures';

test('the spotlight compares attraction over repeated hunts and keeps the selection when paging', async ({ page }) => {
  await page.goto('/');
  const spotlight = page.getByRole('region', { name: 'Mouse spotlight' });
  const mouse = spotlight.getByRole('heading', { level: 3 });
  const initial = await mouse.innerText();
  const odds = spotlight.locator('meter').first();
  const rate = Number(await odds.getAttribute('value'));
  const hunts = spotlight.getByRole('button', { name: '5 hunts' });
  await hunts.click();
  expect(Number(await odds.getAttribute('value'))).toBeCloseTo(1 - (1 - rate) ** 5);
  await spotlight.getByRole('button', { name: 'Next mouse' }).click();
  await expect(mouse).not.toHaveText(initial);
  await expect(hunts).toHaveAttribute('aria-pressed', 'true');
  await spotlight.getByRole('button', { name: 'Previous mouse' }).click();
  await expect(mouse).toHaveText(initial);
});

test('the field guide opens a random mouse from the search index', async ({ page }) => {
  await page.route('**/data/mice-search.json', (route) => route.fulfill({ json: [{ type: 'abominable_snow' }] }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Random mouse' }).click();
  await expect(page).toHaveURL(/\/mice\/abominable-snow$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Abominable Snow');
});

test('locations can be browsed by region from the desktop menu', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const header = page.getByRole('navigation', { name: 'Main', exact: true });
  await header.getByText('Locations', { exact: true }).click();
  await expect(header.getByRole('link', { name: 'Gnawnia', exact: true })).toHaveAttribute('href', '/regions/gnawnia');
  await expect(header.getByRole('link', { name: 'Meadow', exact: true })).toHaveAttribute('href', '/locations/meadow');
  await page.keyboard.press('Escape');
  await expect(header.getByRole('link', { name: 'Meadow', exact: true })).toBeHidden();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(1280);
});

test('locations can be browsed by region from the phone menu', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('navigation', { name: 'Mobile', exact: true }).getByRole('link', { name: 'Locations' }).click();
  await expect(page).toHaveURL(/\/locations$/);
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: 'Gnawnia', exact: true })).toHaveAttribute('href', '/regions/gnawnia');
  await expect(main.getByRole('link', { name: /^Meadow/ })).toHaveAttribute('href', '/locations/meadow');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test('a hunter can see the last reported Relic Hunter location before opening the tracker', async ({ page }) => {
  await page.goto('/');
  const tracker = page.getByRole('link', { name: /Relic Hunter/ });
  await expect(tracker).toContainText('Last seen in Laboratory, 20 minutes ago');
  await expect(tracker).toHaveAttribute('href', '/relic-hunter');
});

test('opening search offers the same six shortcuts as the homepage', async ({ page }) => {
  await page.goto('/');
  const home = page.locator('main');
  await expect(home.getByRole('link', { name: /Valour Rift floors|Essence calculator/i })).toHaveCount(0);
  const names = await home.getByRole('region', { name: 'Hunter’s toolkit' }).locator('li strong').allTextContents();
  expect(names).toContain('Rank-up calculator');
  expect(names).toContain('Trap effects');
  await page.getByRole('searchbox').click();
  const options = page.getByRole('option');
  await expect(options).toHaveCount(6);
  await expect(options.locator('strong')).toHaveText(names);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/trap-special-effects$/);
});

test('changing the Living Garden stage keeps the number of hunts and updates attraction', async ({ page }) => {
  await page.goto('/field-guide/bark');
  const odds = page.locator('meter').first();
  await page.getByRole('button', { name: '5 hunts' }).click();
  const before = await odds.getAttribute('value');
  await page.getByRole('button', { name: 'Poured', exact: true }).click();
  await expect(odds).not.toHaveAttribute('value', before!);
  await expect(page.getByRole('button', { name: '5 hunts' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Original page' })).toHaveAttribute('href', '/mice/bark');
});

test('container rewards can be ranked and searched by name on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto('/field-guide/super-brie');
  await page.getByRole('link', { name: /Find it in/ }).click();
  const rows = page.locator('#containers tbody tr');
  await expect(rows).toHaveCount(8);
  await page.getByLabel('Sort containers').selectOption('quantity');
  const amounts = (await rows.locator('td:nth-child(2)').allTextContents()).map((v) => Number.parseInt(v, 10));
  expect(amounts).toEqual([...amounts].sort((a, b) => b - a));
  await page.getByLabel('Filter containers').fill('Jumbo Festive Gift Basket');
  await expect(rows.first()).toContainText('Jumbo Festive Gift Basket');
  await expect(rows.first().locator('td').nth(1)).toHaveText('200');
  await expect(rows.first().locator('td').last()).toHaveText('100%');
  await page.getByLabel('Filter containers').fill('zzznothing');
  await expect(page.getByText(/No matching containers/)).toBeVisible();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test('the seasonal calendar pairs the current and next season with their power types', async ({ page }) => {
  const data = timers();
  const location = data.locations[0];
  await page.route('https://api.mouse.rip/timers', (route) =>
    route.fulfill({
      json: {
        ...data,
        locations: [
          {
            id: 'seasonal_garden',
            name: 'Seasonal Garden',
            current: { ...location.current, name: 'Summer', power_type: 'tactical' },
            upcoming: [{ ...location.upcoming[0], name: 'Fall', power_type: 'shadow' }],
          },
        ],
      },
    }),
  );
  await page.goto('/field-guide/seasonal-garden');
  const calendar = page.getByRole('region', { name: 'Garden seasons' });
  await expect(calendar.locator('[aria-current=time]')).toContainText(/Summer.*Tactical.*Ends in/);
  await expect(calendar).toContainText(/Fall.*Shadow.*Starts/);
  await expect(calendar.getByRole('heading', { name: 'Summer mice' })).toBeVisible();
  await calendar.getByRole('button', { name: /Fall/ }).click();
  await expect(calendar.getByRole('heading', { name: 'Fall mice' })).toBeVisible();
  const familiar = calendar.getByRole('listitem').filter({ hasText: 'Fall Familiar Mouse' });
  await familiar.getByRole('button', { name: 'Try SUPER|brie+' }).click();
  await expect(familiar).toContainText('attraction');
  await expect(calendar.getByRole('button', { name: 'SUPER|brie+', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await calendar.getByRole('button', { name: /Spring/ }).click();
  await calendar.getByRole('button', { name: 'Brie', exact: true }).click();
  await expect(calendar.getByRole('button', { name: 'Try SUPER|brie+' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Find your best setup' })).toHaveAttribute(
    'href',
    '/best-setup?location=seasonal_garden',
  );
});

test('trial wisdom estimates keep saved calculator inputs intact', async ({ page }) => {
  const key = 'mouse.rip:rank-up-calculator';
  await page.goto('/field-guide/rank-up');
  await page.evaluate((k) => localStorage.setItem(k, '{"progress":"12"}'), key);
  const estimate = page.getByRole('region', { name: 'Rank estimate' });
  await page.getByLabel('Average wisdom per hunt').fill('100');
  await expect(estimate).toContainText('About 125 hunts');
  await page.getByLabel('Or enter exact wisdom').fill('2,500');
  await expect(estimate).toContainText('About 100 hunts');
  await expect(page.getByLabel('Current title')).toBeDisabled();
  await expect(estimate.getByRole('link')).toHaveAttribute('href', /wisdom=2500&perhunt=100/);
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe('{"progress":"12"}');
});

test('the Gnawnia map compares a mouse across locations and switches back to the local list', async ({ page }) => {
  await page.goto('/field-guide/gnawnia');
  const map = page.getByRole('group', { name: 'Gnawnia locations' });
  const records = page.getByRole('region', { name: 'Hunting records' });
  const finder = page.getByLabel('Find a mouse');
  await finder.selectOption('white');
  await expect(records.getByRole('listitem')).toHaveCount(5);
  await expect(records.getByRole('listitem').filter({ hasText: 'Meadow' })).toContainText('MH-Tools');
  await expect(records.getByRole('listitem').filter({ hasText: 'Town of Gnawnia' })).toContainText('hunts');
  await finder.selectOption('pirate');
  await expect(records.getByRole('listitem')).toHaveCount(1);
  const harbour = map.getByRole('button', { name: /Harbour lists Pirate Mouse/ });
  await harbour.press('Enter');
  await expect(finder).toHaveValue('');
  await expect(records.getByRole('heading')).toHaveText('Harbour');
  await records.getByRole('button', { name: /Show all/ }).click();
  await expect(records.getByText(/On Bounty/).first()).toBeVisible();
  await map.getByRole('button', { name: 'Meadow' }).click();
  await expect(records.getByRole('listitem')).toHaveCount(6);
  await records.getByRole('button', { name: /Show all/ }).click();
  await expect(records.getByText('No attraction data').first()).toBeVisible();
});

test('filtering rankings preserves shared ranks and changing rewards reorders the matches', async ({ page }) => {
  await page.goto('/field-guide/rankings');
  const rows = page.getByRole('table').locator('tbody tr');
  const search = page.getByRole('searchbox', { name: 'Find a mouse' });
  await expect(rows).toHaveCount(20);
  await page.getByRole('button', { name: 'Show 40 more' }).click();
  await expect(rows).toHaveCount(60);
  const pirate = page.locator('table a[href="/mice/pirate"]');
  await search.fill('Pirate Mouse');
  const rank = await pirate.locator('xpath=ancestor::tr').locator('td').first().innerText();
  await search.fill('Ninja Mouse');
  const ninja = page.locator('table tr').filter({ has: page.locator('a[href="/mice/ninja"]') });
  await expect(ninja.locator('td').first()).toHaveText(rank);
  await page.getByRole('button', { name: 'Wisdom' }).click();
  await expect(ninja.locator('td').last()).toHaveText('275');
  await search.fill('zzzznothing');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(rows).toHaveCount(20);
});

test('the phone preview picker opens rankings and the quiz counts each guess once', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/field-guide/gnawnia');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await page.getByLabel('Design preview', { exact: true }).selectOption('rankings');
  await expect(page).toHaveURL(/field-guide\/rankings$/);
  await page.getByText('Play the quiz').click();
  const quiz = page.getByRole('region', { name: 'Reward quiz' });
  await expect(quiz).toBeInViewport();
  await quiz.getByRole('button', { name: 'It’s a tie' }).press('Enter');
  await expect(quiz).toContainText('Both give 2,750 gold.');
  await expect(quiz).toContainText('1 of 1 correct');
  await expect(quiz.getByRole('button', { name: 'Ninja Mouse' })).toBeDisabled();
  await quiz.getByRole('button', { name: 'Next pair' }).press('Enter');
  await expect(quiz.getByRole('heading')).toContainText('more points');
  await expect(quiz.getByRole('button').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(quiz).toContainText('of 2 correct');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test('the guide copies the active color and exports the actual token stylesheet', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    });
  });
  await page.goto('/field-guide/style-guide');
  const swatch = page.getByRole('button', { name: /Copy --paper hex/ });
  const day = await swatch.innerText();
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await expect(swatch).not.toHaveText(day);
  await swatch.click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', (await swatch.innerText()).trim());
  await page.getByRole('button', { name: 'Copy CSS variable --ink' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', 'var(--ink)');
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download tokens' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('mouse-rip-tokens.css');
  expect(await readFile(await file.path(), 'utf8')).toBe(
    await readFile('src/components/field-guide/tokens.module.css', 'utf8'),
  );
});

test('the guide has working examples and leads to the minluck preview on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/field-guide/style-guide');
  await page.getByRole('link', { name: 'Components', exact: true }).click();
  const hunts = page.getByRole('button', { name: '10 hunts' });
  await hunts.click();
  await page.getByRole('button', { name: 'Poured', exact: true }).click();
  await expect(hunts).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Glazy', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Search' }).getByRole('option').first()).toContainText('Glazy Mouse');
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await page.getByRole('link', { name: 'Check your luck' }).click();
  await expect(page).toHaveURL(/\/field-guide\/minlucks$/);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await expect(page.getByRole('link', { name: 'Original page' })).toHaveAttribute('href', '/minlucks');
});

test('minlucks includes ties at the next threshold and never counts missing values', async ({ page }) => {
  await page.goto('/field-guide/minlucks');
  const results = page.getByRole('region', { name: 'Minluck results' });
  const count = results.locator('meter');
  await expect(count).toHaveAttribute('value', '5');
  await expect(results).toContainText('Calalilly Mouse and Thorn Mouse');
  await page.getByRole('button', { name: 'Try 55 luck' }).click();
  await expect(count).toHaveAttribute('value', '7');
  await expect(page.getByRole('slider')).toHaveValue('55');
  await page.getByLabel('Power type').selectOption('rift');
  await expect(count).toHaveCount(0);
  await expect(results).toContainText('No Rift minlucks recorded');
  await results.getByRole('button', { name: 'Hydro' }).click();
  await page.getByRole('combobox', { name: 'Location', exact: true }).selectOption('seasonal-garden');
  await page.getByRole('textbox', { name: 'Trap luck' }).fill('100');
  await expect(count).toHaveAttribute('value', '6');
  await expect(results).toContainText('No recorded Hydro minluck (18)');
  await page.getByRole('slider').press('Home');
  await expect(count).toHaveAttribute('value', '0');
});

test('minlucks finds any mouse and returns to the same hunting setup', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/field-guide/minlucks');
  const input = page.getByRole('combobox', { name: 'Search for a mouse' });
  const suggestion = page.getByRole('listbox').getByRole('option').first();
  await input.fill('acolyte');
  await expect(suggestion).toContainText('Acolyte Mouse');
  await input.press('Enter');
  const results = page.getByRole('region', { name: 'Mouse minlucks' });
  await expect(results).toContainText('Forgotten');
  await expect(results).toContainText('Need 18 more');
  await results.getByRole('button', { name: 'Try 68 luck' }).click();
  await expect(results).toContainText('Reached');
  await expect(results.getByText('Need 312 more')).toHaveCount(2);
  await expect(results.getByRole('link', { name: 'Acolyte Realm' })).toHaveAttribute(
    'href',
    '/locations/acolyte-realm',
  );
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await input.fill('zyxqqq');
  await expect(page.getByText(/No matching mice/)).toBeVisible();
  await input.press('Escape');
  await expect(input).toHaveValue('Acolyte Mouse');
  await input.fill('fulmina');
  await expect(suggestion).toContainText("Ful'Mina");
  await input.fill('leprechaun');
  await suggestion.click();
  await expect(results.getByRole('heading', { level: 2 })).toHaveText('Leprechaun Mouse');
  await page.getByRole('button', { name: 'Clear mouse' }).click();
  await expect(page.getByRole('combobox', { name: 'Location', exact: true })).toHaveValue('living-garden');
  await expect(page.getByLabel('Power type')).toHaveValue('hydro');
  await expect(page.getByRole('slider')).toHaveValue('68');
});

test('homepage comparison switches between working designs at phone width', async ({ page }) => {
  await page.goto('/field-guide/experiments');
  const frame = page.frameLocator('iframe');
  await expect(frame.getByRole('heading', { level: 1 })).toContainText('Gazette');
  await page.getByRole('button', { name: 'Phone' }).click();
  await expect(page.locator('iframe')).toHaveCSS('width', '390px');
  const headline = frame.getByRole('article').getByRole('heading', { level: 2 }).first();
  const previous = await headline.innerText();
  await frame.getByRole('button', { name: /Next story/ }).click();
  await expect(headline).not.toHaveText(previous);
  await page.getByRole('button', { name: 'Observatory' }).click();
  const back = frame.getByRole('button', { name: 'Back to now' });
  await expect(back).toBeDisabled();
  await frame.getByRole('button', { name: /Next change/ }).click();
  await expect(back).toBeEnabled();
  await back.click();
  await expect(back).toBeDisabled();
  await page.getByRole('button', { name: 'Cheese Cabinet' }).click();
  await frame.getByRole('button', { name: 'Swiss', exact: true }).click();
  await expect(frame.getByRole('heading', { level: 2, name: /Swiss Cheese/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Full page' })).toHaveAttribute('href', '/field-guide/cabinet');
  await page.getByRole('button', { name: 'Field Guide' }).click();
  await expect(frame.getByRole('heading', { level: 1 })).toContainText('MouseHunt Field Guide');
});

test('field guide navigation follows a hunter from a calculator to a location', async ({ page }) => {
  await page.goto('/catch-rate-estimator');
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  await expect(nav.getByRole('link', { name: 'Tools' })).toHaveAttribute('aria-current', 'location');
  const locations = nav.getByRole('button', { name: 'Locations' });
  await locations.click();
  await nav.getByRole('link', { name: 'Meadow', exact: true }).click();
  await expect(page).toHaveURL(/\/locations\/meadow$/);
  await expect(locations).toHaveAttribute('aria-current', 'location');
  await expect(locations).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meadow');
});

test('profile titles have the full row on narrow phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  for (const path of ['/mice/cluttergrin-the-commodore-of-curiosities', '/items/super-brie-cheese']) {
    await page.goto(path);
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toBeVisible();
    const title = await heading.boundingBox();
    const art = await page.locator('main header img').first().boundingBox();
    expect(title!.y + title!.height).toBeLessThanOrEqual(art!.y);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  }
});

test('the Locations menu fits a laptop screen and is one link on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/mice');
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  await nav.getByRole('button', { name: 'Locations' }).click();
  const links = nav.locator('a[href^="/locations/"]');
  await expect(links.last()).toBeInViewport();
  const panel = await links.last().evaluate((link) => {
    const scroller = link.closest('[id^="headlessui-popover-panel"]') as HTMLElement;
    return { scroll: scroller.scrollHeight, client: scroller.clientHeight };
  });
  expect(panel.scroll).toBeLessThanOrEqual(panel.client);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const mobile = page.getByRole('navigation', { name: 'Mobile', exact: true });
  await expect(mobile.getByRole('link', { name: 'Locations', exact: true })).toHaveAttribute('href', '/locations');
  await expect(mobile.locator('a[href^="/locations/"]')).toHaveCount(0);
});
