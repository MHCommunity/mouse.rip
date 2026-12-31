import type { Page } from '@playwright/test';
import { expect, picked, test } from './fixtures';

async function pick(page: Page, label: string, text: string) {
  await page.getByRole('combobox', { name: label, exact: true }).fill(text);
  await page
    .getByRole('option', { name: new RegExp(text, 'i') })
    .first()
    .click();
  await picked(page);
}

test('the Fiery Warpath calculator plans every wave and follows the starting wave', async ({ page }) => {
  await page.goto('/fiery-warpath-calculator', { waitUntil: 'networkidle' });
  const results = page.locator('#results');
  await expect(results).toContainText('Choose a Physical weapon and a base.');
  await pick(page, 'Physical weapon', 'Rhinobot');
  await pick(page, 'Base', 'Clockwork');
  await expect(results.locator('dd')).toHaveCount(2);
  await expect(results).toContainText('From Wave 1 to the Warmonger');
  const waves = page.getByRole('region', { name: 'Waves', exact: true });
  await expect(waves.locator('tbody tr')).toHaveCount(5);
  await expect(page.getByRole('region', { name: 'Charms used' }).first()).toContainText('Super Warpath Warrior Charm');

  await page.getByRole('combobox', { name: 'Start at' }).selectOption('3');
  await expect(waves.locator('tbody tr')).toHaveCount(3);
  await expect(page.getByLabel('Wave 1 cheese')).toHaveCount(0);

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('combobox', { name: 'Start at' })).toHaveValue('3');
});

test('the Sunken City calculator estimates a dive and its treasure', async ({ page }) => {
  await page.goto('/sunken-city-calculator', { waitUntil: 'networkidle' });
  const results = page.locator('#results');
  await expect(results).toContainText('Choose a Hydro weapon and a base.');
  await pick(page, 'Hydro weapon', 'Oasis Water Node');
  await pick(page, 'Base', 'Clockwork');
  await expect(results.locator('dd')).toHaveCount(2);
  await expect(page.getByRole('region', { name: 'Treasure for one dive' }).first()).toContainText('Sand Dollar');
  await expect(page.getByRole('region', { name: 'Zones', exact: true }).locator('tbody tr')).toHaveCount(22);

  const canisters = page.getByLabel('Oxygen Canisters', { exact: true });
  await canisters.fill('5');
  await expect(results).toContainText('A dive takes at least 10 Oxygen Canisters.');
  await canisters.fill('300');
  await expect(results.locator('dd')).toHaveCount(2);

  await pick(page, 'Charm while travelling', 'Brilliant Water Jet');
  await expect(results).toContainText('zone lengths vary');
});
