import regions from '../src/data/locations.json';
import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

const cards = 'main a.tool-card';
const total = regions.reduce((sum, region) => sum + region.locations.length, 0);

test('a location is found when its apostrophe or periods are left out', async ({ page }) => {
  await page.goto('/locations');
  await hydrated(page);
  const search = page.getByRole('searchbox', { name: 'Find a location, mouse, or drop' });
  for (const [query, id, name] of [
    ['balacks cove', 'balacks-cove', "Balack's Cove"],
    ['kings arms', 'kings-arms', "King's Arms"],
    ['zugzwangs tower', 'zugzwangs-tower', "Zugzwang's Tower"],
    ['ss huntington', 'ss-huntington-iv', 'S.S. Huntington IV'],
  ]) {
    await search.fill(query);
    const card = page.locator(`${cards}[href="/locations/${id}"]`);
    await expect(card).toBeVisible();
    await expect(card).toContainText(name);
    await expect(page.getByText(/No locations/)).toHaveCount(0);
  }
  await search.fill('zzzz');
  await expect(page.getByText('No locations match "zzzz".')).toBeVisible();
});

test('a link to a region the site does not have shows every region', async ({ page }) => {
  await page.goto('/locations?region=bogus');
  await hydrated(page);
  await expect(page.locator(cards)).toHaveCount(total);
  await expect(page.getByText(/No locations/)).toHaveCount(0);
  // The address drops the region it couldn't use.
  await expect(page).toHaveURL(/\/locations$/);

  const region = regions[1];
  await page.goto('/locations?region=' + region.id);
  await hydrated(page);
  await expect(page.locator(cards)).toHaveCount(region.locations.length);
  await expect(page.getByRole('heading', { name: region.name, exact: true })).toBeVisible();
});
