import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

const groupHeadings = (page: import('@playwright/test').Page) => page.locator('#local-mice h3');

test('a staged location lists its mice by stage in game order, with how to reach each', async ({ page }) => {
  await page.goto('/locations/seasonal-garden');
  await hydrated(page, 'header nav a');
  const headings = await groupHeadings(page).allTextContents();
  const order = ['Spring', 'Summer', 'Fall', 'Winter'].map((season) =>
    headings.findIndex((heading) => heading.startsWith(season)),
  );
  expect(order.every((index) => index >= 0)).toBe(true);
  expect(order).toEqual(order.toSorted((a, b) => a - b));
  await expect(page.getByText('Spring, when Physical is the strongest power type.')).toBeVisible();
  await expect(
    page
      .locator('#local-mice')
      .getByText(/of attractions with/)
      .first(),
  ).toBeVisible();
});

test('the running stage is tagged once the timer loads', async ({ page }) => {
  await page.goto('/locations/forbidden-grove');
  await hydrated(page, 'header nav a');
  const open = groupHeadings(page).filter({ hasText: /^Open/ });
  await expect(open.getByText('Running now')).toBeVisible();
  await expect(
    groupHeadings(page)
      .filter({ hasText: /^Closed/ })
      .getByText('Running now'),
  ).toHaveCount(0);
});

test('a location without stages keeps its cheese groups', async ({ page }) => {
  await page.goto('/locations/meadow');
  await hydrated(page, 'header nav a');
  await expect(groupHeadings(page).filter({ hasText: /^Cheddar Cheese/ })).toBeVisible();
  await expect(page.getByText('Every stage')).toHaveCount(0);
});

test('a mouse page row says how to reach its stage', async ({ page }) => {
  await page.goto('/mice/firefly');
  await hydrated(page, 'header nav a');
  await expect(
    page.locator('#attraction').locator('..').getByText('Summer, when Tactical is the strongest power type.').first(),
  ).toBeVisible();
});

test('location minlucks carry boss gates, even for charm-only mice', async ({ page }) => {
  await page.goto('/locations/bristle-woods-rift');
  const here = page.locator('#local-mice');
  await expect(here.getByText('Drain the Absolute Acolyte’s sand first.')).toBeVisible();
  await page.goto('/locations/crystal-library');
  await expect(here.getByText(/Scholar Charm to attract Zurreal/)).toBeVisible();
  await expect(here.getByText(/of attractions with Scholar Charm/).first()).toBeVisible();
});

test('Fort Rox shows the phase plan before the area-wide tally and links to the wall and night advice', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/locations/fort-rox');
  const advice = page.getByRole('region', { name: 'What to hunt' });
  await expect(advice).toContainText(/Law.*Shadow at Twilight and Midnight.*Arcane from Pitch.*Dawn Dust/);
  const counts = advice.getByRole('link', { name: /Arcane/ });
  await expect(counts).toBeHidden();
  await advice.locator('summary').press('Enter');
  await expect(counts).toBeVisible();
  const plan = page.getByRole('navigation', { name: 'Plan your hunt' });
  await expect(plan.getByRole('link', { name: /Fort Rox calculator/ })).toHaveAttribute('href', '/fort-rox-calculator');
  await plan.getByRole('link', { name: 'Fort Rox guide' }).click();
  await expect(page.locator('article')).toContainText('ACRONYM');
});

test('area guides stay beside the applicable tool without promoting a pump for an eruption', async ({ page }) => {
  for (const [location, guide] of [
    ['queso-geyser', 'queso-canyon'],
    ['moussu-picchu', 'moussu-picchu'],
    ['floating-islands', 'floating-islands'],
    ['furoma-rift', 'furoma-rift'],
    ['bristle-woods-rift', 'bristle-woods-rift'],
    ['valour-rift', 'valour-rift'],
    ['bountiful-beanstalk', 'bountiful-beanstalk'],
  ]) {
    await page.goto('/locations/' + location);
    const plan = page.getByRole('navigation', { name: 'Plan your hunt' });
    await expect(plan.locator(`a[href="/guides/${guide}"]`)).toBeVisible();
    if (location === 'queso-geyser') await expect(plan.locator('a[href="/queso-pump-calculator"]')).toHaveCount(0);
  }
});

test('large text keeps travel requirements and mouse stats on screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  for (const path of ['/locations/fort-rox', '/locations/meadow', '/minlucks?q=Warmonger']) {
    await page.goto(path);
    await page.addStyleTag({ content: ':root { font-size: 200% !important }' });
    const row = page
      .locator(path.startsWith('/locations/') ? '#local-mice li' : 'main li:has(a[href="/mice/desert-boss"])')
      .first();
    await row.scrollIntoViewIfNeeded();
    await expect(row.locator('.minluck-badge').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const name = await row.locator('a[href^="/mice/"]').first().boundingBox();
    const badge = await row.locator('.minluck-badge').first().boundingBox();
    expect(badge!.y).toBeGreaterThanOrEqual(name!.y + name!.height);
  }
});

test('a shared stage appears once and still travels with each bait', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto('/mice/dawn-guardian');
  const spots = page.locator('#attraction').locator('..');
  await expect(spots.getByText(/Stay on Arcane for Dawn Dust/)).toHaveCount(1);
  await expect(spots.locator('tbody')).not.toContainText('(Dawn)');
  const link = spots.getByRole('link', { name: 'Catch rate in Fort Rox (Dawn) with Crescent Cheese' });
  await expect(link).toHaveAttribute('href', /[?&]stage=Dawn/);
  await expect(link).toHaveAttribute('href', /[?&]target=dawn_guardian/);

  await page.goto('/mice/white');
  const table = spots.getByRole('table');
  await expect(table.getByRole('link', { name: 'Catch rate in Town of Gnawnia with Cheddar Cheese' })).toBeVisible();
  expect(await table.evaluate((el) => el.scrollWidth <= el.parentElement!.clientWidth)).toBe(true);
});
