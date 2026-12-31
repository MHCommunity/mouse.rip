import { expect, test } from './fixtures';

// These need their resources.json entries (added at integration) to resolve.
const GUIDES = [
  {
    path: '/guides/folklore-forest',
    title: 'Folklore Forest guide',
    section: 'Table of Contents mice',
    location: '/locations/table-of-contents',
  },
  {
    path: '/guides/rift-progression',
    title: 'Rift progression guide',
    section: 'The Rift set bonus',
    location: '/locations/burroughs-rift',
  },
  {
    path: '/guides/seasonal-garden-and-zugzwangs-tower',
    title: "Seasonal Garden and Zugzwang's Tower guide",
    section: 'Kings, Checkmate, and the double run',
    location: '/locations/zugzwangs-tower',
  },
  {
    path: '/guides/sandtail-desert',
    title: 'Living Garden, Lost City, and Sand Dunes guide',
    section: 'The cheese chain',
    location: '/locations/sand-dunes',
  },
];

for (const { path, title, section, location } of GUIDES) {
  test(`${path} renders its sections and tables`, async ({ page }) => {
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Contents' })).toBeVisible();
    await expect(page.locator('article').getByRole('heading', { name: section })).toBeVisible();
    expect(await page.locator('article table').count()).toBeGreaterThan(3);
  });

  test(`${location} lists ${title}`, async ({ page }) => {
    await page.goto(location);
    await expect(page.getByRole('link', { name: title }).first()).toBeAttached();
  });
}

test('the Rift guide links each Rift area and the Essence calculator', async ({ page }) => {
  await page.goto('/guides/rift-progression');
  const article = page.locator('article');
  for (const href of [
    '/locations/gnawnia-rift',
    '/locations/burroughs-rift',
    '/locations/whisker-woods-rift',
    '/locations/furoma-rift',
    '/guides/bristle-woods-rift',
    '/guides/valour-rift',
    '/essence-calculator',
  ])
    await expect(article.locator(`a[href="${href}"]`).first()).toBeAttached();
});
