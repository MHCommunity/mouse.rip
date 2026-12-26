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
  await page.getByLabel(/Exact wisdom/).fill('7,500,000');
  await page.getByLabel(/Exact wisdom/).blur();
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
  await page.goto('/rank-up-calculator?perhunt=500#results');
  await hydrated(page);
  await expect(result(page)).toContainText('4,900,621');
  await expect(result(page)).toContainText('About 9,802 hunts at 500 wisdom per hunt.');
  await expect(page).toHaveURL(/title=baron_baroness.*perhunt=500#results$/);
  await page.getByLabel('Progress to the next title (%)').fill('43');
  await expect(page).toHaveURL(/progress=43.*#results$/);
});

test('exact wisdom can be typed or corrected one digit at a time', async ({ page }) => {
  await page.goto('/rank-up-calculator');
  await hydrated(page);
  const wisdom = page.getByLabel(/Exact wisdom/);
  await wisdom.pressSequentially('7500000');
  await expect(page).toHaveURL(/wisdom=7500000/);
  await wisdom.press('Backspace');
  await wisdom.blur();
  await expect(wisdom).toHaveValue('750,000');
  await expect(page).toHaveURL(/wisdom=750000(?:&|$)/);
  await wisdom.fill('1,23');
  await expect(page.getByRole('alert').filter({ hasText: 'Whole numbers only.' })).toBeVisible();
  await expect(page).toHaveURL(/wisdom=750000(?:&|$)/);
});

test('invalid wisdom in a link cannot change the title or yield a hunt estimate', async ({ page }) => {
  await page.goto('/rank-up-calculator?wisdom=450.0&perhunt=-25');
  await hydrated(page);
  const wisdom = page.getByLabel(/Exact wisdom/);
  await expect(wisdom).toHaveAttribute('aria-invalid', 'true');
  await expect(result(page)).toContainText('whole number');
  await wisdom.fill('4,500');
  const average = page.getByLabel(/Wisdom per hunt/);
  await expect(average).toHaveAttribute('aria-invalid', 'true');
  await expect(result(page)).not.toContainText('20 hunts');
  await average.fill('25,5');
  await expect(result(page)).toContainText('About 20 hunts at 25.5 wisdom per hunt.');
  await average.fill('1e3');
  await expect(average).toHaveAttribute('aria-invalid', 'true');
  await expect(result(page)).not.toContainText('About');
  await wisdom.clear();
  const progress = page.getByLabel('Progress to the next title (%)');
  await progress.fill('100.1');
  await expect(result(page)).not.toContainText('already reached');
  await progress.fill('42,5%');
  await expect(result(page)).toContainText('1,150');
});

test('exact wisdom lets a hunter choose a target below a previously selected title', async ({ page }) => {
  await page.goto('/rank-up-calculator?title=baron_baroness&target=count_countess');
  await hydrated(page);
  await page.getByLabel(/Exact wisdom/).fill('4500');
  await page.getByLabel('Target title').fill('Apprentice');
  await page.getByRole('option', { name: 'Apprentice', exact: true }).click();
  await picked(page);
  await expect(result(page)).toContainText('Wisdom needed for Apprentice');
  await expect(page).toHaveURL(/target=apprentice/);
  await page.reload();
  await expect(result(page)).toContainText('Wisdom needed for Apprentice');
  await page.getByLabel(/Exact wisdom/).clear();
  await expect(result(page)).toContainText('Wisdom needed for Count/Countess');
});

test('Backspace and Delete can cross an automatic thousands separator', async ({ page }) => {
  await page.goto('/rank-up-calculator?wisdom=7500');
  await hydrated(page);
  const wisdom = page.getByLabel(/Exact wisdom/);
  await expect(wisdom).toHaveValue('7,500');
  await wisdom.press('Home');
  await wisdom.press('ArrowRight');
  await wisdom.press('ArrowRight');
  await wisdom.press('Backspace');
  await wisdom.press('Backspace');
  await expect(wisdom).toHaveValue('500');
  await wisdom.fill('7500');
  await wisdom.press('Home');
  await wisdom.press('ArrowRight');
  await wisdom.press('Delete');
  await wisdom.press('Delete');
  await expect(wisdom).toHaveValue('700');
});
