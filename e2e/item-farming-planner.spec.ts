import { expect, picked, test } from './fixtures';

const RELIC = '/item-farming-planner?item=ancient-relic-collectible&quantity=20&type=arcane&power=20000&luck=40';

test('a shared plan ranks spots and links each one to the estimator', async ({ page }) => {
  await page.goto(RELIC);
  await expect(page.getByRole('combobox', { name: 'Item' })).toHaveValue('Ancient Relic');
  const results = page.locator('#results');
  await expect(results.getByRole('heading', { name: 'Where to farm Ancient Relic' })).toBeVisible();
  await expect(results.locator('dl dt')).toHaveText(['Best drops per hunt', 'Hunts for 20', 'Cheese for 20']);
  await expect(results.locator('dl dd').first()).toHaveText(/^[\d.,]+$/);
  const rows = results.getByRole('table').locator('tbody tr');
  await expect(rows.first()).toBeVisible();
  await results.getByRole('button', { name: 'Every spot' }).click();
  expect(await rows.count()).toBeGreaterThan(1);
  await rows.first().getByRole('link', { name: 'Catch rates in the estimator' }).click();
  await expect(page).toHaveURL(/\/catch-rate-estimator\?location=.*type=arcane&power=20000&luck=40/);
});

test('the item, quantity, and gear stay in the address', async ({ page }) => {
  await page.goto('/item-farming-planner');
  await expect(page.getByText('Pick an item and your trap to see where to farm it.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Item' }).fill('Ancient Rel');
  await page.getByRole('option', { name: 'Ancient Relic', exact: true }).click();
  await picked(page);
  await expect(page.getByText('Pick a weapon and base to rank where to farm Ancient Relic.')).toBeVisible();
  await page.getByLabel('How many you need').fill('5');
  await page.getByRole('combobox', { name: 'Weapon' }).fill('S.T.I.N');
  await page.getByRole('option', { name: /S\.T\.I\.N\.G\.E\.R\. Trap/ }).click();
  await picked(page);
  await page.getByRole('combobox', { name: 'Base' }).fill('Rainbow Diamond');
  await page.getByRole('option', { name: /Rainbow Diamond Refractor Base/ }).click();
  await picked(page);
  await expect(page.locator('#results dl dt').nth(1)).toHaveText('Hunts for 5');
  await expect(page).toHaveURL(/item=ancient-relic-collectible/);
  await expect(page).toHaveURL(/quantity=5/);
  await expect(page).toHaveURL(/weapon=floating_law_upgraded_weapon/);
  await expect(page.getByRole('heading', { name: 'Other ways to get it' })).toBeVisible();
});

test('an item page link keeps the trap from the last estimate', async ({ page }) => {
  await page.goto('/catch-rate-estimator?location=meadow&cheese=cheddar_cheese&type=arcane&power=20000&luck=40');
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
  await page.goto('/item-farming-planner?item=ancient-relic-collectible');
  await expect(page.getByRole('heading', { name: 'Where to farm Ancient Relic' })).toBeVisible();
  await expect(page).toHaveURL(/type=arcane&power=20000&luck=40/);
  await expect(page).not.toHaveURL(/location=/);
});
