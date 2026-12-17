import { expect, stubOutsideServices, test } from './fixtures';
import { PAGES } from './pages';

for (const path of PAGES) {
  test(`${path} renders and hydrates`, async ({ page }) => {
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);
    if (path.startsWith('/field-guide/'))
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
  await expect(page.getByRole('link', { name: /home/i }).first()).toBeVisible();
  // The browser logs the 404 response itself.
  consoleErrors.splice(0);
});

test('a mouse address typed from its name offers the mouse', async ({ page, consoleErrors }) => {
  await page.goto('/mice/glazy');
  const suggestions = page.getByRole('region', { name: 'Were you looking for one of these?' });
  await expect(suggestions.getByRole('link', { name: /Glazy Mouse/ })).toHaveAttribute('href', '/mice/glazed');
  consoleErrors.splice(0);
});

test('the Jungle of Dread guide keeps each icon beside its name on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/guides/jungle-of-dread-peppers');
  await page.evaluate(() => document.fonts.ready);
  const links = page.locator('article tbody td a');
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
  await expect.poll(() => fetched).toContain(href);
});

test('the items and mice pages arrive with their content, not waiting on JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await stubOutsideServices(page);
  await page.goto('/items');
  await expect(page.getByRole('heading', { name: 'Browse by type' })).toBeVisible();
  await expect(page.locator('a[href="/items/type/weapon"]')).toBeVisible();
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
  await expect(
    page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Tools' }),
  ).toHaveAttribute('href', '/tools');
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

test('mouse profiles group effective power types and show their game art and minlucks', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 860 });
  const powers = page.getByRole('list', { name: 'Effective power types' });
  await page.goto('/mice/bark');
  await expect(powers.locator('img')).toHaveCount(1);
  await expect(powers.locator('img')).toHaveAttribute('src', '/images/power-types/hydro.png');
  await expect(powers).toContainText('100% effectiveness');
  await expect(powers).toContainText('Minluck 50');
  await expect(page.getByText(/can't catch this mouse/)).toHaveCount(0);

  await page.goto('/mice/acolyte');
  const groups = powers.getByRole('listitem');
  await expect(groups).toHaveCount(2);
  await expect(groups.first()).toContainText('Forgotten');
  await expect(groups.first()).toContainText('175% effectiveness');
  await expect(groups.last()).toContainText('Arcane');
  await expect(groups.last()).toContainText('Shadow');
  await expect(groups.last()).toContainText('Minluck 380');

  await page.goto('/mice/abominable-snow');
  await expect(page.getByRole('heading', { name: 'Where to find it' })).toHaveCount(0);
  await expect(page.getByText('Abominable Asiago Cheese')).toBeVisible();
  await expect(powers.getByRole('link', { name: 'Tactical' })).toHaveAttribute('href', '/mice?weakto=tactical');

  await page.goto('/mice/white');
  await expect(groups).toHaveCount(1);
  await expect(powers.locator('img')).toHaveCount(9);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});
