import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

test('pasted catches and example gear rank spots, and the paste is kept after a reload', async ({ page }) => {
  await page.goto('/crown-planner');
  const counts = page.getByLabel('Catch counts');
  await hydrated(page, 'main textarea');
  await counts.fill('Glazy Mouse\t96\nBionic Mouse\t7\nSteel Mouse\t9\nNot A Mouse\t4');
  await expect(page.getByRole('status').filter({ hasText: 'Read catches for 3 mice.' })).toBeVisible();
  await expect(page.getByText('No mouse matches Not A Mouse.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Best spot for crowns' })).toBeVisible();
  await expect(page.getByText('Choose a weapon and a base.').first()).toBeVisible();

  await page.getByRole('button', { name: 'Try an example' }).click();
  await expect(page.getByRole('region', { name: 'Where to hunt' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Closest to the next crown' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Steel Mouse/ }).first()).toBeVisible();

  await page.getByRole('button', { name: /^Gold/ }).click();
  await expect(page.getByText(/mice short of a Gold crown/).first()).toBeVisible();

  await expect(page.getByRole('row', { name: /Bionic Mouse/ }).first()).not.toContainText(/[\d,]+ attractions/);

  await expect(
    page
      .getByRole('region', { name: 'Closest to the next crown' })
      .getByRole('row', { name: /Bionic Mouse/ })
      .getByRole('link', { name: /with/ }),
  ).toHaveAttribute('href', /target=bionic/);
  await page.reload();
  await hydrated(page, 'main textarea');
  await expect(page.getByLabel('Catch counts')).toHaveValue(/Glazy Mouse\t96/);
  await expect(page.getByRole('button', { name: /^Gold/ })).toHaveAttribute('aria-pressed', 'true');
});

test('MouseHunt Improved’s King’s Crowns export is read count first', async ({ page }) => {
  await page.goto('/crown-planner');
  await hydrated(page, 'main textarea');
  await page
    .getByLabel('Catch counts')
    .fill('Gold Crown (1)\nEarned at 500 catches\n612\nAbominable Snow Mouse\nNo Crown (1)\n4\nGlazy Mouse');
  await expect(page.getByRole('status').filter({ hasText: 'Read catches for 2 mice.' })).toBeVisible();
});
