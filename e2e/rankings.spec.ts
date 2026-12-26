import type { Page } from '@playwright/test';

import { expect, picked, test } from './fixtures';
import { hydrated } from './hydrated';

const rows = 'main tbody tr';

/**
 * Scrolls to the bottom and waits for `count` rows.
 *
 * React replaces the prerendered table during hydration, so a reference to its button can go stale.
 * Scrolling the window brings the new button into view and triggers the next batch.
 */
async function loadMoreUntil(page: Page, count: number) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator(rows)).toHaveCount(count);
}

test('shows 100 mice and loads more on scroll', async ({ page }) => {
  await page.goto('/mice/rankings');
  await expect(page.locator(rows)).toHaveCount(100);
  await loadMoreUntil(page, 200);
});

test('ranks are shared on ties and kept when filtering', async ({ page }) => {
  await page.goto('/mice/rankings?by=points');
  const ranks = await page.locator(`${rows} td:first-child`).allInnerTexts();
  expect(ranks.slice(0, 5)).toEqual(['1', '2', '3', '3', '3']);

  await page.getByRole('searchbox', { name: 'Search mice by name' }).fill('glazy');
  await expect(page.locator(rows)).toHaveCount(1);
  await expect(page.locator(rows).first()).toContainText('Glazy Mouse');
  await expect(page.locator(`${rows} td:first-child`).first()).not.toHaveText('1');

  await page.getByRole('searchbox', { name: 'Search mice by name' }).fill('zzzz');
  await expect(page.getByText('No mice match "zzzz".')).toBeVisible();
});

test('sorting keeps the choice in the URL', async ({ page }) => {
  await page.goto('/mice/rankings');
  await page.getByRole('button', { name: 'Wisdom' }).click();
  await expect(page).toHaveURL(/by=wisdom/);
  await expect(page.getByRole('button', { name: 'Wisdom' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('combobox', { name: 'Group', exact: true }).fill('Event Mice');
  await page.getByRole('option', { name: 'Event Mice', exact: true }).click();
  await picked(page);
  await expect(page).toHaveURL(/group=Event\+Mice/);
});

test('a rank on a mouse page lands on that mouse, highlighted, even far down the list', async ({ page }) => {
  await page.goto('/mice/draconic-warden');
  await page
    .getByRole('link', { name: /^[\d,]+$/ })
    .nth(1)
    .click();
  await expect(page).toHaveURL(/\/mice\/rankings\?by=gold&mouse=draconic-warden/);
  const row = page.locator('#draconic-warden');
  await expect(row).toBeInViewport();
  await expect(row).toHaveClass(/bg-pink-50/);
  // Centred, not stuck under the header or at the bottom.
  const box = await row.boundingBox();
  expect(box?.y).toBeGreaterThan(200);
  expect(box?.y).toBeLessThan(700);
});

test('the name filter goes in the address, and an empty result can be cleared', async ({ page }) => {
  await page.goto('/mice/rankings');
  const search = page.getByRole('searchbox', { name: 'Search mice by name' });
  await search.fill('glazy');
  await expect(page).toHaveURL(/q=glazy/);

  await page.goto('/mice/rankings?by=gold&q=glazy');
  await expect(page.locator(rows)).toHaveCount(1);

  await search.fill('zzzz');
  await page.getByRole('button', { name: 'Clear the search' }).click();
  await expect(page.locator(rows)).toHaveCount(100);
  await expect(search).toBeFocused();
});

test('going to a mouse and Back returns to the same place in a long list', async ({ page }) => {
  await page.goto('/mice/rankings');
  for (const count of [200, 300]) await loadMoreUntil(page, count);
  const link = page.locator(rows).nth(250).getByRole('link');
  await link.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  await link.click();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Mouse rankings');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mouse rankings');
  expect(await page.locator(rows).count()).toBeGreaterThanOrEqual(300);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 400);
});

test('a link to a group the game does not have shows every group', async ({ page }) => {
  await page.goto('/mice/rankings?group=Bogus');
  await expect(page.getByRole('searchbox', { name: 'Search mice by name' })).toBeVisible();
  await hydrated(page);
  await expect(page.locator(rows)).toHaveCount(100);
  await expect(page.getByText(/No mice match/)).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Group', exact: true })).toHaveValue('');
});

test('clearing a search that found nothing in a group clears the group too', async ({ page }) => {
  await page.goto('/mice/rankings?group=Indigenous+Mice');
  await hydrated(page);
  const search = page.getByRole('searchbox', { name: 'Search mice by name' });
  const group = page.getByRole('combobox', { name: 'Group', exact: true });
  await expect(group).toHaveValue('Indigenous Mice');
  await search.fill('zzzz');
  await expect(page.getByText('No mice match "zzzz" in Indigenous Mice.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear the search and group' }).click();
  await expect(page.locator(rows)).toHaveCount(100);
  await expect(group).toHaveValue('');
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(page).not.toHaveURL(/group=/);
});

test('a name is found without its apostrophe', async ({ page }) => {
  await page.goto('/mice/rankings');
  await hydrated(page);
  await page.getByRole('searchbox', { name: 'Search mice by name' }).fill('fulmina');
  await expect(page.locator(rows)).toHaveCount(1);
  await expect(page.locator(rows)).toContainText("Ful'Mina the Mountain Queen");
});

test('new filters release a linked mouse and Back restores even a quick search', async ({ page }) => {
  await page.goto('/mice/rankings?by=gold&mouse=draconic-warden');
  await hydrated(page);
  await expect(page.locator('#draconic-warden')).toBeInViewport();
  const search = page.getByRole('searchbox', { name: 'Search mice by name' });
  await search.fill('glazy');
  await page.locator(rows).getByRole('link', { name: 'Glazy Mouse' }).click();
  await expect(page).toHaveURL(/\/mice\/glazed$/);
  await page.goBack();
  await expect(search).toHaveValue('glazy');
  await expect(page).toHaveURL(/by=gold&q=glazy$/);
  await search.clear();
  await expect(page.locator(rows)).toHaveCount(100);
  await expect(page.locator('tbody [aria-current]')).toHaveCount(0);
});

test('Back restores a manual scroll, then changing ranks follows the linked mouse again', async ({ page }) => {
  await page.goto('/mice/rankings?by=gold&mouse=draconic-warden');
  const linked = page.locator('#draconic-warden');
  await expect(linked).toBeInViewport();
  const first = page.locator(rows).first().getByRole('link').first();
  await first.click();
  await expect(page).toHaveURL(/\/mice\/[a-z0-9-]+$/);
  await page.goBack();
  await expect(first).toBeInViewport();
  await expect(linked).not.toBeInViewport();
  await page.getByRole('button', { name: 'Points', exact: true }).click();
  await expect(linked).toBeInViewport();
  await page.getByRole('button', { name: 'Gold', exact: true }).click();
  await expect(linked).toBeInViewport();
});
