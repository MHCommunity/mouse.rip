import { hydrated } from './hydrated';
import { expect, test } from './fixtures';

test('an Ultimate Charm push needs no power or luck and reports the chance of each Eclipse', async ({ page }) => {
  await page.goto('/valour-rift-simulator', { waitUntil: 'domcontentloaded' });
  await hydrated(page);
  const results = page.locator('#results');
  await expect(results).toContainText('Enter your trap’s power and luck.');
  await page.getByRole('combobox', { name: /^Speed/ }).selectOption('10');
  await page.getByRole('combobox', { name: /^Sync/ }).selectOption('7');
  await page.getByRole('combobox', { name: /^Siphon/ }).selectOption('5');
  await page.getByLabel(/Ultimate Umbra/).check();
  await page.getByLabel(/Super Siphon/).check();
  await page.getByLabel(/String Stepping/).check();
  await page.getByRole('combobox', { name: /^Champion’s Fire/ }).selectOption('all');
  await page.getByRole('combobox', { name: /^Ultimate Charm/ }).selectOption('all');
  await expect(results).toContainText('The most common finish is past Eclipse 17');
  const table = page.getByRole('region', { name: 'Chance by Eclipse' });
  await expect(table.getByRole('row', { name: /Eclipse 17/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Loot and supplies per run' })).toContainText('Cores of the Eclipse');
});

test('a run in progress starts from its floor and a retreat floor ends it', async ({ page }) => {
  await page.goto('/valour-rift-simulator', { waitUntil: 'domcontentloaded' });
  await hydrated(page);
  await page.getByLabel('Power', { exact: true }).fill('20000');
  await page.getByLabel('Luck', { exact: true }).fill('60');
  const steps = page.getByRole('textbox', { name: /^Steps/ });
  await expect(steps).toBeHidden();
  await page.getByText('Run in progress, upgrades and retreat').click();
  await steps.fill('351');
  await expect(page.getByText('Floor 16', { exact: true })).toBeVisible();
  await page.getByLabel('Retreat at floor').fill('17');
  await expect(page.locator('#results')).toContainText('starting on floor 16');
  await expect(page.locator('#results dd').first()).toHaveText(/^1[67](\.\d)?$/);
  await page.reload();
  await expect(steps).toBeVisible();
  await expect(steps).toHaveValue('351');
  await page.getByLabel('Retreat at floor').clear();
  await steps.clear();
  await expect(steps).toBeFocused();
});

test('the floors tool lists the next floors’ mice and switches to Ultimate Umbra', async ({ page }) => {
  await page.goto('/valour-rift-floors?floor=30', { waitUntil: 'networkidle' });
  const own = page.getByRole('region', { name: 'Each floor’s own mice' });
  await expect(own).toContainText('Fallen Champion Footman Mouse');
  await expect(own).toContainText('Shade of the Eclipse Mouse');
  await page.getByLabel('Ultimate Umbra').check();
  await expect(page).toHaveURL(/umbra=1/);
  await expect(own).toContainText('The Total Eclipse');
  await expect(page.getByRole('region', { name: 'Mice on every floor' })).toContainText('Bulwark of Ascent Mouse');
});
