import { expect, test } from './fixtures';

test('the Bountiful Beanstalk example plans a Great Hall run and a Tall Vine', async ({ page }) => {
  await page.goto('/bountiful-beanstalk-calculator', { waitUntil: 'networkidle' });
  await expect(page.locator('#results')).toContainText('Choose a Physical weapon and a base.');
  await page.getByRole('button', { name: 'Try an example' }).click();

  const results = page.locator('#results');
  await expect(results.locator('dd')).toHaveCount(3);
  await expect(results).toContainText('Rooms before the giant');
  await expect(results).toContainText(/60,000 Golden Goose Eggs takes about \d+ runs?/);
  await expect(page.getByRole('region', { name: 'Hunts in one run', exact: true })).toContainText('Giant Chase');
  const loot = page.getByRole('region', { name: 'Loot', exact: true });
  await expect(loot.getByRole('row', { name: /Golden Goose Egg/ })).toBeVisible();
  // Royal Beanster costs more Royal Ruby Beans than a Great Hall run drops.
  await expect(loot.getByRole('row', { name: /Royal Ruby Bean/ }).locator('td[data-label="Net"]')).toHaveText(/^−/);
  await expect(page.getByRole('region', { name: 'Routes to a Tall Vine', exact: true })).toContainText('Short Vines');

  // A run that wakes the giant later takes more hunts and harps to hold the meter down.
  const huntsPerRun = results.locator('dd').first();
  const before = Number((await huntsPerRun.innerText()).replaceAll(',', ''));
  await page.getByLabel('Wake the giant').selectOption('3');
  await expect.poll(async () => Number((await huntsPerRun.innerText()).replaceAll(',', ''))).toBeGreaterThan(before);
  await expect(page.getByText(/Golden Harp Strings, played to lower the meter/)).toBeVisible();
});

test('the Beanstalk plans a zone with standard cheese', async ({ page }) => {
  await page.goto('/bountiful-beanstalk-calculator', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.getByLabel('Area').selectOption('beanstalk');
  await expect(page.getByLabel('Room type')).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: /^Cheese/ })).toHaveValue('gouda_cheese');
  await page.getByLabel('Collect').selectOption('fabled_fertilizer_stat_item');
  await page.getByLabel('How many', { exact: true }).fill('100');
  await expect(page.locator('#results')).toContainText(/100 Fabled Fertilizer takes about 100 zones/);
  await expect(page.getByRole('region', { name: 'Hunts in one zone', exact: true })).toContainText('Vinneus Stalkhome');
});
