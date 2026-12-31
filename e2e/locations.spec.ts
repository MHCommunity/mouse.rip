import regions from '../src/data/locations.json';
import eventAreas from '../src/data/generated/environments-events.json';
import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

const cards = 'main a.tool-card';
const total = regions.reduce((sum, region) => sum + region.locations.length, 0);
/** The directory lists the event areas after the regions. */
const listed = total + eventAreas.length;

test('location cards keep the required rank when filtering by mouse or drop', async ({ page }) => {
  await page.goto('/locations');
  await hydrated(page);
  await expect(page.locator(`${cards} img[src^="/images/titles/"]`)).toHaveCount(listed);
  const fort = page.locator(`${cards}[href^="/locations/fort-rox"]`);
  const badge = fort.locator('img[title="Baron/Baroness or higher"]');
  await expect(fort).toHaveAccessibleName('Fort Rox Baron/Baroness or higher');
  await expect(badge).toHaveAttribute('src', '/images/titles/baron-baroness.png');
  const search = page.getByRole('searchbox', { name: 'Find a location, mouse, or drop' });
  for (const query of ['Nightmancer', 'Howlite']) {
    await search.fill(query);
    await expect(fort).toContainText(query);
    await expect(badge).toBeVisible();
  }
});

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
  await expect(page.locator(cards)).toHaveCount(listed);
  await expect(page.getByText(/No locations/)).toHaveCount(0);
  // The address drops the region it couldn't use.
  await expect(page).toHaveURL(/\/locations$/);

  const region = regions[1];
  await page.goto('/locations?region=' + region.id);
  await hydrated(page);
  await expect(page.locator(cards)).toHaveCount(region.locations.length);
  await expect(page.getByRole('heading', { name: region.name, exact: true })).toBeVisible();
});

test('a location page says which rank and travel item it needs', async ({ page }) => {
  await page.goto('/locations/fort-rox');
  const plan = page.getByRole('navigation', { name: 'Plan your hunt' });
  await expect(plan.getByRole('link', { name: 'Fort Rox calculator' })).toHaveAttribute('href', '/fort-rox-calculator');
  await expect(plan.getByRole('link', { name: 'Catch rates here' })).toHaveAttribute(
    'href',
    /catch-rate-estimator[?]location=.+/,
  );
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByText('Varmint Valley')).toHaveAttribute(
    'href',
    '/regions/varmint-valley',
  );
  const panel = page.getByRole('region', { name: 'Getting here' });
  await expect(panel.getByRole('link', { name: 'Baron/Baroness or higher' })).toHaveAttribute(
    'href',
    '/titles#baron_baroness',
  );
  await expect(panel.getByRole('link', { name: 'Fort Rox Battle Summons' })).toHaveAttribute(
    'href',
    '/items/fort-rox-map-piece',
  );
  await expect(panel.getByRole('link', { name: /MouseHunt Essentials Guide/ })).toHaveAttribute(
    'href',
    'https://guide.mouse.rip/guide/baron-baroness#fort-rox',
  );

  await expect(page.getByRole('heading', { name: 'Local guides and tools' })).toHaveCount(0);
  await expect(page.locator('#local-guides')).toHaveAttribute('href', '/guides/fort-rox');
  await page.goto('/locations/meadow#local-guides');
  await expect(page.locator('#local-guides')).toHaveAttribute('href', 'https://guide.mouse.rip/guide/novice#meadow');
  await expect(page.locator('#local-guides')).toBeInViewport();

  // No item opens the route to Muridae Market, so only its rank shows.
  await page.goto('/locations/muridae-market');
  const market = page.getByRole('region', { name: 'Getting here' });
  await expect(market.getByRole('link', { name: 'Baron/Baroness or higher' })).toBeVisible();
  await expect(market.getByText(/Travel item/)).toHaveCount(0);
});

test('the titles page links each rank to the locations it opens', async ({ page }) => {
  await page.goto('/titles#baron_baroness');
  const rank = page.locator('#baron_baroness');
  await expect(rank.getByText(new RegExp(`^\\d+ of ${total} locations$`))).toBeVisible();
  await expect(rank.getByRole('link', { name: 'Muridae Market' })).toHaveAttribute('href', '/locations/muridae-market');
  await expect(page.locator('#viceroy').getByText(`All ${total} locations`)).toBeVisible();
});
