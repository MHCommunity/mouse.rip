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
