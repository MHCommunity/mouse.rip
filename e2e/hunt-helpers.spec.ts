import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

const TRAP = 'trap=' + encodeURIComponent('weapon=tacky_glue_trap_weapon&base=wooden_base');

test('a location page says how to buy or make its cheese', async ({ page }) => {
  await page.goto('/locations/meadow');
  const section = page.getByRole('region', { name: 'How to get the cheese' });
  await expect(section.getByRole('heading', { name: 'Cheddar Cheese', exact: true })).toBeVisible();
  await expect(section).toContainText('Buy here');
  await expect(section.getByRole('link', { name: 'Brie Potion' })).toHaveCount(0);
  await expect(section.getByRole('link', { name: 'Cheddar Cheese', exact: true })).toHaveAttribute(
    'href',
    '/items/cheddar-cheese#obtain',
  );
});

test('the rank-up calculator ranks places by wisdom for a trap', async ({ page }) => {
  await page.goto('/rank-up-calculator?title=journeyman&target=master&' + TRAP);
  await hydrated(page);
  const places = page.getByRole('region', { name: 'Where to earn wisdom' });
  const table = places.getByRole('table');
  await expect(table.getByRole('columnheader', { name: 'Hunts to Master' })).toBeVisible();
  await expect(table.getByRole('row')).not.toHaveCount(1);
  await places
    .getByRole('button', { name: /^Use .* wisdom per hunt from/ })
    .first()
    .click();
  await expect(page.getByRole('region', { name: 'Result' })).toContainText(/About [\d,]+ hunts? at/);
  await expect(page).toHaveURL(/perhunt=/);
});

test('the rank-up calculator leaves out boss stages unless asked', async ({ page }) => {
  const starter = 'trap=' + encodeURIComponent('weapon=500_pound_spiked_crusher_weapon&base=wooden_base_with_target');
  await page.goto('/rank-up-calculator?title=recruit&target=apprentice&' + starter);
  await hydrated(page);
  const places = page.getByRole('region', { name: 'Where to earn wisdom' });
  const firstRow = places.getByRole('table').getByRole('row').nth(1);
  await expect(firstRow).toBeVisible();
  await expect(firstRow).not.toContainText('Ice Fortress (Boss)');
  await places.getByRole('checkbox', { name: 'Include stages with only one mouse, such as bosses' }).check();
  await expect(firstRow).toContainText('Ice Fortress (Boss)');
  await expect(page).toHaveURL(/bosses=1/);
});

test('the rank-up calculator only loads catch rate data once a trap is wanted', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('/rank-up-calculator');
  await hydrated(page);
  expect(requests.some((url) => url.includes('/data/catch-rate.json'))).toBe(false);
  await page.getByRole('button', { name: 'Choose a weapon, base, and charm' }).click();
  await expect(page.getByLabel('Weapon')).toBeVisible();
});

test('the map planner weights hunting spots by the catch rate', async ({ page }) => {
  await page.goto('/map-planner?' + TRAP);
  await page
    .getByRole('textbox')
    .first()
    .fill('Uncaught mice (4)\nMeadow\nGlazy\nWhite\nBrown\nTown of Gnawnia\nDwarf');
  await expect(page.getByText('Not recognized')).toHaveCount(0);
  await expect(page.getByText('Count your catch rates (on)')).toBeVisible();
  // The first setup card, after the breadcrumb's list.
  await expect(page.locator('main ol.space-y-3 > li').first()).toContainText('catch');
  await expect(page).toHaveURL(/trap=/);
});
