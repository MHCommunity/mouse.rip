import { expect, picked, test } from './fixtures';
import { hydrated } from './hydrated';

const result = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Result' });

async function fillBaronToCount(page: import('@playwright/test').Page) {
  await page.getByLabel('Current title').fill('Baron');
  await page.getByRole('option', { name: 'Baron/Baroness', exact: true }).click();
  await picked(page);
  await page.getByLabel('Progress to the next title (%)').fill('42.5');
  await page.getByLabel('Target title').fill('Count');
  await page.getByRole('option', { name: 'Count/Countess', exact: true }).click();
  await picked(page);
}

test('works out the wisdom and catches needed', async ({ page }) => {
  await page.goto('/rank-up-calculator');
  await hydrated(page);
  await fillBaronToCount(page);
  await expect(result(page)).toContainText('4,900,621');
  await page.getByLabel(/Mouse to count catches for/).fill('Glazy');
  await page.getByRole('option', { name: 'Glazy Mouse' }).click();
  await picked(page);
  await expect(result(page)).toContainText('1,362 catches of Glazy Mouse');
  await expect(page).toHaveURL(/title=baron_baroness.*progress=42\.5.*mouse=Glazy/);
});

test('a shared link opens with its entries', async ({ page }) => {
  await page.goto('/rank-up-calculator?title=baron_baroness&target=count_countess&progress=42.5&mouse=Glazy');
  await hydrated(page);
  await expect(result(page)).toContainText('4,900,621');
  await expect(result(page)).toContainText('1,362 catches of Glazy Mouse');
});

test('a return visit picks up where it left off', async ({ page }) => {
  await page.goto('/rank-up-calculator');
  await hydrated(page);
  await fillBaronToCount(page);
  await expect(result(page)).toContainText('4,900,621');
  await page.goto('/rank-up-calculator');
  await hydrated(page);
  await expect(result(page)).toContainText('4,900,621');
  await expect(page.getByLabel('Current title')).toHaveValue('Baron/Baroness');
});

test('exact wisdom replaces the title and progress', async ({ page }) => {
  await page.goto('/rank-up-calculator');
  await hydrated(page);
  await page.getByLabel(/Exact wisdom/).fill('7500000');
  await expect(page.getByLabel(/Exact wisdom/)).toHaveValue('7,500,000');
  await expect(page.getByLabel('Progress to the next title (%)')).toBeDisabled();
  // On a first visit the target is Recruit; the wisdom is past that, so the target moves on from where it is.
  await expect(result(page)).toContainText('Wisdom needed for Count/Countess');
  await expect(page.getByLabel('Current title')).toBeDisabled();
  await page.getByLabel('Target title').click();
  await expect(page.getByRole('option').first()).toHaveText('Count/Countess');
});

test('the mouse list only loads when it is wanted', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  await page.goto('/rank-up-calculator', { waitUntil: 'networkidle' });
  await hydrated(page);
  const before = requested.length;
  await page.getByLabel(/Mouse to count catches for/).fill('Glaz');
  await expect(page.getByRole('option', { name: 'Glazy Mouse' })).toBeVisible();
  expect(requested.length).toBeGreaterThan(before);
});

test('entries from the last visit go into the address, and Start over clears them', async ({ page }) => {
  await page.goto('/rank-up-calculator');
  await hydrated(page);
  await fillBaronToCount(page);
  await expect(result(page)).toContainText('4,900,621');
  await page.goto('/rank-up-calculator');
  await hydrated(page);
  await expect(page).toHaveURL(/title=baron_baroness.*progress=42\.5/);

  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByLabel('Progress to the next title (%)')).toHaveValue('');
  await expect(page).toHaveURL(/\/rank-up-calculator$/);
  await page.reload();
  await expect(page.getByLabel('Current title')).toHaveValue('Novice');
});

test('wisdom per hunt from the estimator goes on top of the saved entries', async ({ page }) => {
  await page.goto('/rank-up-calculator');
  await hydrated(page);
  await fillBaronToCount(page);
  await expect(result(page)).toContainText('4,900,621');
  await page.goto('/rank-up-calculator?perhunt=500');
  await hydrated(page);
  await expect(result(page)).toContainText('4,900,621');
  await expect(result(page)).toContainText('About 9,802 hunts at 500 wisdom per hunt.');
  await expect(page).toHaveURL(/title=baron_baroness.*perhunt=500/);
});
