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
  const start = page.getByRole('combobox', { name: 'Start at' });
  await expect(start).toHaveValue('3');
  const commander = page.getByRole('combobox', { name: 'Super Warpath Commander’s Charm' });
  await commander.selectOption('4');
  await start.selectOption('4');
  await expect(commander).toBeHidden();
  await expect(page.getByLabel('Tactical weapon (Cavalry)')).toBeHidden();
  await expect(page.getByLabel('Wave 4 charm', { exact: true })).toBeVisible();
  await expect(results).toContainText('12 Theurgy Wardens');
  await expect(page.getByRole('heading', { name: 'Streak value' })).toBeHidden();
  await start.selectOption('3');
  await expect(commander).toHaveValue('4');
});
