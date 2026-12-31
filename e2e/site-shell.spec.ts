import { readFile } from 'node:fs/promises';
import { CLASSIFICATION_ORDER } from '../src/lib/item-classifications';
import type { GameItem } from '../src/types';
import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

test('dismissing the MouseHunt Improved banner keeps it hidden on later visits', async ({ page }) => {
  await page.goto('/');
  const link = page.getByRole('link', { name: /Get MouseHunt Improved/ });
  const dismiss = page.getByRole('button', { name: 'Dismiss MouseHunt Improved banner' });
  await expect(link).toHaveAttribute('href', '/mousehunt-improved');
  await dismiss.press('Enter');
  await expect(link).toBeHidden();
  await expect(page).toHaveURL('/');
  await page.reload();
  await expect(link).toBeHidden();
  await expect(dismiss).toBeHidden();
});

test('the homepage links to the five newest inventory items in descending game ID order', async ({ page }) => {
  const catalog: GameItem[] = JSON.parse(await readFile('src/data/generated/game-items.json', 'utf8'));
  const newest = catalog
    .filter((item) => CLASSIFICATION_ORDER.includes(item.classification) && (!item.status || item.status === 'active'))
    .sort((a, b) => b.id - a.id)
    .slice(0, 5);
  await page.goto('/');
  const section = page.getByRole('region', { name: 'New items' });
  await expect(section.getByRole('link', { name: 'All items' })).toHaveAttribute('href', '/items');
  const links = section.getByRole('listitem').getByRole('link');
  await expect(links).toHaveCount(5);
  for (const [index, item] of newest.entries()) {
    await expect(links.nth(index)).toContainText(item.name);
    await expect(links.nth(index)).toHaveAttribute('href', `/items/${item.type.replaceAll('_', '-')}`);
  }
  await links.first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(newest[0].name);
});

test('the header opens a random mouse from the search index', async ({ page }) => {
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
  const menu = page.getByRole('navigation', { name: 'Mobile', exact: true });
  // Regions stay closed until asked for, so the menu never lists all 70 locations at once.
  await expect(menu.getByRole('link', { name: 'Meadow', exact: true })).toBeHidden();
  await menu.getByText('Locations', { exact: true }).click();
  await expect(menu.getByRole('link', { name: 'All locations' })).toHaveAttribute('href', '/locations');
  await menu.locator('summary').filter({ hasText: 'Gnawnia' }).click();
  await expect(menu.getByRole('link', { name: 'Gnawnia region' })).toHaveAttribute('href', '/regions/gnawnia');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await menu.getByRole('link', { name: 'Meadow', exact: true }).click();
  await expect(page).toHaveURL(/\/locations\/meadow$/);
  await expect(menu.getByRole('link', { name: 'Meadow', exact: true })).toBeHidden();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test('the phone menu opens on the current region, links the community, and closes from the dimmed page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/locations/meadow');
  const toggle = page.getByRole('button', { name: 'Open navigation' });
  await toggle.click();
  const menu = page.getByRole('navigation', { name: 'Mobile', exact: true });
  await expect(menu.getByRole('link', { name: 'Meadow', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(menu.getByRole('link', { name: 'Town of Gnawnia', exact: true })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Catacombs', exact: true })).toBeHidden();
  for (const name of [
    'Mice',
    'Items',
    'Tools',
    'Guides',
    'Events',
    'Extensions',
    'Userscripts',
    'Spreadsheets',
    'About',
  ]) {
    await expect(menu.getByRole('link', { name, exact: true }).locator('svg')).toHaveCount(1);
  }
  await expect(menu.getByRole('link', { name: /Discord/ })).toHaveAttribute('href', 'https://discord.gg/mousehunt');
  await expect(menu.getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/MHCommunity');
  // The page under the menu is dimmed, and a press on it closes the menu.
  await page.mouse.click(195, 820);
  await expect(menu.getByRole('link', { name: 'Mice', exact: true })).toBeHidden();
  await expect(page).toHaveURL(/\/locations\/meadow$/);
});

test('the header stays in view, with the smaller sections under More', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/guides/fort-rox');
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  for (const name of ['Mice', 'Items', 'Tools', 'Guides']) {
    await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
  }
  const more = nav.getByRole('button', { name: 'More' });
  await more.click();
  for (const name of ['Events', 'Extensions', 'Userscripts', 'Spreadsheets', 'About']) {
    await expect(nav.getByRole('link', { name, exact: true })).toHaveAttribute('href', '/' + name.toLowerCase());
    await expect(nav.getByRole('link', { name, exact: true }).locator('svg')).toHaveCount(1);
  }
  await page.keyboard.press('Escape');
  await expect(nav.getByRole('link', { name: 'Userscripts', exact: true })).toBeHidden();
  await page.mouse.wheel(0, 3000);
  await expect(more).toBeInViewport();
  await expect(page.getByRole('button', { name: /Search/ }).first()).toBeInViewport();
  // A contents link lands its heading below the header, not under it.
  await page.getByRole('navigation', { name: 'Contents' }).getByRole('link', { name: 'Cheese', exact: true }).click();
  const heading = page.getByRole('heading', { name: 'Cheese', exact: true });
  await expect(heading).toBeInViewport();
  const header = await page.locator('header').first().boundingBox();
  await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(header!.height);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(1280);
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
  const names = await home.getByRole('region', { name: 'Tools' }).locator('li strong').allTextContents();
  expect(names).toContain('Rank-up calculator');
  expect(names).toContain('Trap effects');
  await page.getByRole('searchbox').click();
  const options = page.getByRole('option');
  await expect(options).toHaveCount(6);
  await expect(options.locator('strong')).toHaveText(names);
  const field = page.getByRole('dialog', { name: 'Search' }).getByRole('combobox');
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/trap-special-effects$/);
});

test('the tools directory shows game artwork, and search uses the same icon as the calculator', async ({ page }) => {
  await page.goto('/tools');
  // Each tool has its own picture, so no two cards in a group look alike.
  const art = page.locator('main section li a > img');
  await expect.poll(() => art.count()).toBeGreaterThan(20);
  const sources = await art.evaluateAll((images) => images.map((image) => image.getAttribute('src')));
  expect(new Set(sources).size).toBe(sources.length);
  await expect(page.locator('main a[href="/catch-rate-estimator"] img')).toHaveAttribute(
    'src',
    '/images/field-guide/wooden-base-with-target.png',
  );
  await page.keyboard.press('ControlOrMeta+k');
  const calculator = page.getByRole('option').filter({ hasText: 'Catch rate estimator' });
  const path = await calculator.locator('svg path').first().getAttribute('d');
  expect(path).toBeTruthy();
  await page.getByRole('combobox').fill('cre');
  const result = calculator.filter({ hasText: 'Your catch rate for every mouse' });
  await expect(result.locator('svg path').first()).toHaveAttribute('d', path!);
  await result.click();
  await expect(page.locator('main header svg path').first()).toHaveAttribute('d', path!);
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
  await page.goto('/style-guide');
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
  const current = await readFile(await file.path(), 'utf8');
  const source = await readFile('src/components/field-guide/tokens.module.css', 'utf8');
  expect(current).toBe(
    source
      .replaceAll(":global(:root:not([data-theme='light']))", ":root:not([data-theme='light'])")
      .replaceAll(":global(:root[data-theme='dark'])", ":root[data-theme='dark']"),
  );
  await expect(swatch).toHaveText('#1a1412');
  const plain = await page.context().newPage();
  try {
    await plain.setContent(`<style>${current}</style><div class="tokens">Test</div>`);
    const paper = () =>
      plain.locator('.tokens').evaluate((el) => getComputedStyle(el).getPropertyValue('--paper').trim());
    await plain.emulateMedia({ colorScheme: 'dark' });
    expect(await paper()).toBe('#1a1412');
    await plain.evaluate(() => (document.documentElement.dataset.theme = 'light'));
    expect(await paper()).toBe('#fff9f6');
    await plain.emulateMedia({ colorScheme: 'light' });
    await plain.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
    expect(await paper()).toBe('#1a1412');
  } finally {
    await plain.close();
  }
});

test('the guide has working examples and leads to the minluck lookup on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/style-guide');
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
  await expect(page).toHaveURL(/\/minlucks$/);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await expect(page.getByRole('searchbox', { name: 'Search mice or groups' })).toBeVisible();
});

test('the header follows a hunter from a calculator to a location', async ({ page }) => {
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

test('the Locations menu fits a laptop screen and starts closed on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/mice');
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  await nav.getByRole('button', { name: 'Locations' }).click();
  const links = nav.locator('a[href^="/locations/"]');
  await expect(links.last()).toBeInViewport();
  await expect(nav.locator('a[href^="/regions/"] svg[aria-hidden="true"]')).toHaveCount(
    await nav.locator('a[href^="/regions/"]').count(),
  );
  await expect
    .poll(() =>
      links
        .locator('img[alt=""]')
        .evaluateAll((images) => images.filter((img) => (img as HTMLImageElement).naturalWidth > 0).length),
    )
    .toBe(await links.count());
  const panel = await links.last().evaluate((link) => {
    const scroller = link.closest('[data-menu-panel]') as HTMLElement;
    return { scroll: scroller.scrollHeight, client: scroller.clientHeight };
  });
  expect(panel.scroll).toBeLessThanOrEqual(panel.client);
  const total = await links.count();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const mobile = page.getByRole('navigation', { name: 'Mobile', exact: true });
  await expect(mobile.locator('a[href^="/locations/"]')).toHaveCount(total);
  await expect(mobile.locator('a[href^="/locations/"]:visible')).toHaveCount(0);
});

test('the saved site theme applies to the page and portalled search on reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/tools');
  const theme = page.getByRole('group', { name: 'Theme' });
  await theme.getByRole('button', { name: 'Dark' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(26, 20, 18)');

  await page.keyboard.press('ControlOrMeta+k');
  const panel = page.getByRole('dialog', { name: 'Search' }).locator('[data-slot="search-panel"]');
  await expect(panel).toHaveCSS('background-color', 'rgb(36, 29, 26)');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  await page.emulateMedia({ colorScheme: 'dark' });
  await theme.getByRole('button', { name: 'Light' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 249, 246)');

  await page.keyboard.press('ControlOrMeta+k');
  await expect(panel).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('search lists a recently opened page whose address has an underscore', async ({ page }) => {
  await page.goto('/groups/rift_walkers');
  await page.waitForFunction(() => localStorage.getItem('mouse.rip:field-notes')?.includes('/groups/rift_walkers'));
  await page.goto('/about');
  await hydrated(page, 'header nav a');
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.getByRole('dialog', { name: 'Search' }).getByText('Recent pages')).toBeVisible();
  await expect(page.getByRole('option', { name: 'Rift Walkers' })).toBeVisible();
});

test('Escape closes a menu that was opened without focusing its button, as a click does in Safari', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/mice');
  await hydrated(page, 'header nav button');
  const locations = page.getByRole('navigation', { name: 'Main', exact: true }).getByRole('button', {
    name: 'Locations',
  });
  // A scripted click leaves focus on the page, which is where Safari leaves it after a real one.
  await locations.evaluate((button: HTMLElement) => button.click());
  await expect(locations).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(locations).toHaveAttribute('aria-expanded', 'false');
  await expect(locations).toBeFocused();
});

test('a header link followed with Enter keeps keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/mice');
  await hydrated(page, 'header nav a');
  const items = page.getByRole('navigation', { name: 'Main', exact: true }).getByRole('link', { name: 'Items' });
  await items.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/items$/);
  await expect(items).toHaveAttribute('aria-current', 'page');
  await expect(items).toBeFocused();
});

test('a dismissed MouseHunt Improved banner is hidden before the page scripts run', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mouse.rip:improved-banner-dismissed', 'true'));
  // Without its scripts the page stays as the server sent it, which is what the first paint shows.
  await page.route('**/_next/static/**/*.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-improved-banner', 'dismissed');
  await expect(page.getByRole('link', { name: /Get MouseHunt Improved/ })).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the browser toolbar color follows the theme chosen in the footer', async ({ page }) => {
  // The first theme-color tag that applies is the one a browser uses.
  const toolbar = () =>
    page.evaluate(() => {
      const tags = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
      return tags.find((tag) => !tag.media || matchMedia(tag.media).matches)?.content.toLowerCase();
    });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/about');
  await hydrated(page, '[aria-label="Theme"] button');
  expect(await toolbar()).toBe('#fff9f6');
  const theme = page.getByRole('group', { name: 'Theme' });
  await theme.getByRole('button', { name: 'Dark' }).click();
  expect(await toolbar()).toBe('#1a1412');
  await page.reload();
  expect(await toolbar()).toBe('#1a1412');
  await hydrated(page, '[aria-label="Theme"] button');
  await theme.getByRole('button', { name: 'System' }).click();
  expect(await toolbar()).toBe('#fff9f6');
});

test('a plan query on the home page has no effect on the banner or its dismissal', async ({ page }) => {
  await page.goto('/?plan=true#main-content');
  await hydrated(page, 'main button');
  const dismiss = page.getByRole('button', { name: 'Dismiss MouseHunt Improved banner' });
  await expect(dismiss).toBeVisible();
  await dismiss.click();
  await expect(dismiss).toBeHidden();
  await expect(page).toHaveURL(/\?plan=true#main-content$/);
});
