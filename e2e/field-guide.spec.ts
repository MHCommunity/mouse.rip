import { readFile } from 'node:fs/promises';
import { CLASSIFICATION_ORDER } from '../src/lib/item-classifications';
import type { GameItem } from '../src/types';
import { expect, test } from './fixtures';

test('dismissing the MouseHunt Improved banner keeps it hidden on later visits', async ({ page }) => {
  await page.goto('/');
  const link = page.getByRole('link', { name: /Get MouseHunt Improved/ });
  const dismiss = page.getByRole('button', { name: 'Dismiss MouseHunt Improved banner' });
  await expect(link).toHaveAttribute('href', '/extensions#mousehunt-improved');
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
  const names = await home.getByRole('region', { name: 'Tools' }).locator('li strong').allTextContents();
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

test('the tools directory and search use the same icon as the calculator', async ({ page }) => {
  await page.goto('/tools');
  const card = page.locator('main a[href="/catch-rate-estimator"]');
  const path = await card.locator('svg path').first().getAttribute('d');
  expect(path).toBeTruthy();
  await page.keyboard.press('ControlOrMeta+k');
  const calculator = page.getByRole('option').filter({ hasText: 'Catch rate estimator' });
  await expect(calculator.locator('svg path').first()).toHaveAttribute('d', path!);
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
  await page.getByRole('button', { name: /^Field Guide/ }).click();
  await expect(swatch).toHaveText('#191822');
  const legacyDownload = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download Field Guide (previous)' }).click();
  const legacy = await legacyDownload;
  expect(legacy.suggestedFilename()).toBe('mouse-rip-field-guide.css');
  const plain = await page.context().newPage();
  try {
    for (const [css, light, dark] of [
      [current, '#fff9f6', '#1a1412'],
      [await readFile(await legacy.path(), 'utf8'), '#faf5ea', '#191822'],
    ]) {
      await plain.setContent(`<style>${css}</style><div class="tokens">Test</div>`);
      const paper = () =>
        plain.locator('.tokens').evaluate((el) => getComputedStyle(el).getPropertyValue('--paper').trim());
      await plain.emulateMedia({ colorScheme: 'dark' });
      expect(await paper()).toBe(dark);
      await plain.evaluate(() => (document.documentElement.dataset.theme = 'light'));
      expect(await paper()).toBe(light);
      await plain.emulateMedia({ colorScheme: 'light' });
      await plain.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
      expect(await paper()).toBe(dark);
    }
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
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const mobile = page.getByRole('navigation', { name: 'Mobile', exact: true });
  await expect(mobile.getByRole('link', { name: 'Locations', exact: true })).toHaveAttribute('href', '/locations');
  await expect(mobile.locator('a[href^="/locations/"]')).toHaveCount(0);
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
