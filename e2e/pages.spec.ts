import { expect, stubOutsideServices, test } from './fixtures';
import { PAGES } from './pages';

for (const path of PAGES) {
  test(`${path} renders and hydrates`, async ({ page }) => {
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);
    if (path === '/style-guide' || path === '/style-guide/components')
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page).toHaveTitle(/\S/);
  });
}

for (const [path, title, section] of [
  ['/items/unstable-curd-convertible', 'Unstable Curd', "What's inside"],
  ['/mice/aged', 'Aged Mouse', 'How to catch it'],
  ['/mice/bark', 'Bark Mouse', 'Where to find it'],
]) {
  test(`${path} serves on-demand content and a canonical URL`, async ({ request }) => {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(title);
    expect(html).toContain(section.replaceAll("'", '&#x27;'));
    expect(html).toContain(`<link rel="canonical" href="https://mouse.rip${path}"`);
  });
}

test('an unknown page is a 404 with a way back', async ({ page, consoleErrors }) => {
  const response = await page.goto('/mice/not-a-real-mouse');
  expect(response?.status()).toBe(404);
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
  await main.getByRole('searchbox').fill('glazy');
  await expect(page.getByRole('dialog').getByRole('option').first()).toContainText('Glazy Mouse');
  // The browser logs the 404 response itself.
  consoleErrors.splice(0);
});

test('a mouse address typed from its name offers the mouse', async ({ page, consoleErrors }) => {
  await page.goto('/mice/glazy');
  const suggestions = page.getByRole('region', { name: 'Possible matches' });
  const mouse = suggestions.getByRole('link', { name: /Glazy Mouse/ });
  await expect(mouse).toHaveAttribute('href', '/mice/glazed');
  await expect(mouse.locator('img')).toHaveCSS('border-radius', '0px');
  consoleErrors.splice(0);
});

test('a missing page still suggests a mouse if the item index fails', async ({ page, consoleErrors }) => {
  await page.route('**/data/game-items-search.json', (route) => route.fulfill({ json: { error: 'Unavailable' } }));
  const response = await page.goto('/glazy.html');
  expect(response?.status()).toBe(404);
  const suggestions = page.getByRole('region', { name: 'Possible matches' });
  await expect(suggestions.getByRole('link').first()).toHaveAttribute('href', '/mice/glazed');
  expect(consoleErrors.splice(0)).toEqual([expect.stringContaining('404')]);
});

test('a missing item address preserves a plus sign in the item name', async ({ page, consoleErrors }) => {
  const response = await page.goto('/items/dlu%2B-gift-box.html');
  expect(response?.status()).toBe(404);
  const suggestions = page.getByRole('region', { name: 'Possible matches' });
  await expect(suggestions.getByRole('link').first()).toHaveAttribute('href', '/items/dlu-plus-box-convertible');
  expect(consoleErrors.splice(0)).toEqual([expect.stringContaining('404')]);
});

test('the Jungle of Dread guide keeps each icon beside its name on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/guides/jungle-of-dread-peppers');
  await page.evaluate(() => document.fonts.ready);
  // The seed table, which has an icon beside every name. The guide's later tables are plain links.
  const links = page.locator('article table').filter({ hasText: 'Target mouse' }).locator('tbody td a');
  await expect(links).toHaveCount(18);
  const split = await links.evaluateAll((links) =>
    links
      .filter((link) => {
        const icon = link.querySelector('img')!.getBoundingClientRect();
        const name = document.createRange();
        name.selectNodeContents(link.lastChild!);
        const text = name.getBoundingClientRect();
        return (
          name.getClientRects().length !== 1 ||
          text.left < icon.right ||
          text.top >= icon.bottom ||
          text.bottom <= icon.top
        );
      })
      .map((link) => link.textContent),
  );
  expect(split).toEqual([]);
});

test('group lore starts collapsed while hunting advice stays visible', async ({ page }) => {
  await page.goto('/groups/common');
  const toggle = page.getByText('Group description', { exact: true });
  const lore = toggle.locator('..').locator('p');
  await expect(page.getByRole('heading', { name: 'Where to hunt' })).toBeVisible();
  await expect(lore).toBeHidden();
  await toggle.press('Enter');
  await expect(lore).toBeVisible();
  await toggle.press('Space');
  await expect(lore).toBeHidden();
});

test('the /cre short link goes to the catch rate estimator', async ({ page }) => {
  await page.goto('/cre');
  await expect(page).toHaveURL(/\/catch-rate-estimator$/);
});

test('a linked page is fetched when its link is pointed at, not when it scrolls into view', async ({ page }) => {
  const fetched: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('_rsc=')) fetched.push(new URL(request.url()).pathname);
  });
  await page.goto('/groups/common', { waitUntil: 'networkidle' });
  await page.mouse.wheel(0, 4000);
  await page.waitForTimeout(500);
  expect(fetched).toEqual([]);

  const link = page.locator('main a[href^="/mice/"]').first();
  const href = await link.getAttribute('href');
  await link.hover();
  await expect.poll(() => fetched).toContain(href?.split('?')[0]);
});

test('the items and mice pages arrive with their content, not waiting on JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await stubOutsideServices(page);
  await page.goto('/items');
  await expect(page.getByRole('heading', { name: 'Browse by type' })).toBeVisible();
  const weapons = page.getByRole('link', { name: /^Weapons / });
  await expect(weapons).toBeVisible();
  await expect(weapons).toHaveAttribute('href', '/items/type/weapon');
  await page.goto('/mice');
  await expect(page.getByRole('heading', { name: 'Browse by group' })).toBeVisible();
  await context.close();
});

test('a trap effects link opens on its location, and the list is in the page without JavaScript', async ({
  page,
  browser,
}) => {
  await page.goto('/trap-special-effects?location=meadow');
  await expect(page.getByLabel('Location', { exact: true })).toHaveValue('Meadow');
  await expect(page).toHaveURL(/location=meadow/);
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Tools' })).toHaveAttribute(
    'href',
    '/tools',
  );
  await expect(page.getByRole('heading', { level: 2, name: 'Meadow' })).toBeVisible();

  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const plain = await context.newPage();
    await stubOutsideServices(plain);
    await plain.goto('/trap-special-effects', { waitUntil: 'domcontentloaded' });
    await expect(plain.getByRole('heading', { name: 'In many locations' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('item pages lead with the description and mouse pages lead with the hunt', async ({ page }) => {
  await page.goto('/items/acolyte-relic-125000-bonus-loot');
  const firstLink = page.getByRole('navigation', { name: 'On this page' }).getByRole('link').first();
  await expect(firstLink).toHaveAttribute('href', '#about-item');
  await expect(page.locator('main h2').first()).toHaveText('Description');
  await page.goto('/mice/lovely-sports');
  await expect(firstLink).toHaveAttribute('href', '#how-to-catch-heading');
  await expect(page.locator('main h2').first()).toHaveText('How to catch it');
  await page.locator('#lore summary').click();
  await expect(page.locator('#lore p').first()).toBeVisible();
  const catchInfo = page.getByRole('region', { name: 'How to catch it' });
  await expect(catchInfo).toContainText('17.3% of attractions');
  await expect(catchInfo).not.toContainText(/Attraction rate from|Data sources/);
  await expect(catchInfo).toContainText('All power types');
  await expect(catchInfo.getByText('19', { exact: true })).toBeVisible();
});

test('mouse profiles group effective power types and show their game art and minlucks', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 860 });
  const powers = page.getByRole('table', { name: 'Effective power types' });
  const groups = powers.locator('tbody').getByRole('row');
  await page.goto('/mice/bark');
  await expect(powers.locator('img')).toHaveCount(1);
  await expect(powers.locator('img')).toHaveAttribute('src', '/images/power-types/hydro.png');
  await expect(powers.getByRole('columnheader')).toHaveText(['Power type', 'Effectiveness', 'Minluck']);
  await expect(groups).toHaveCount(1);
  await expect(groups.getByRole('rowheader')).toHaveText('Hydro');
  await expect(groups.getByRole('cell')).toHaveText(['100%', '50']);
  await expect(page.getByText(/can't catch this mouse/)).toHaveCount(0);

  await page.goto('/mice/acolyte');
  await expect(groups).toHaveCount(2);
  await expect(groups.first()).toContainText('Forgotten');
  await expect(groups.first().getByRole('cell')).toHaveText(['175%', '68']);
  await expect(groups.last()).toContainText('Arcane');
  await expect(groups.last()).toContainText('Shadow');
  await expect(groups.last().getByRole('cell')).toHaveText(['25%', '380']);

  await page.goto('/mice/abominable-snow');
  await expect(page.getByRole('heading', { name: 'Where to find it' })).toHaveCount(0);
  await expect(page.getByText('Abominable Asiago Cheese')).toBeVisible();
  await expect(powers.getByRole('link', { name: 'Tactical' })).toHaveAttribute('href', '/mice?weakto=tactical');

  await page.goto('/mice/white');
  await expect(groups).toHaveCount(1);
  await expect(powers.locator('img')).toHaveCount(9);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});
