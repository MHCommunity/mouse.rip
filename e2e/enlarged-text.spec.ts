import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

test('search and trap selection fit at 320px with double text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    '/catch-rate-estimator?location=acolyte_realm&cheese=runic_cheese&target=acolyte&weapon=mouse_deathbot_weapon&base=stone_base',
  );
  await hydrated(page);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog', { name: 'Search' });
  const query = dialog.getByRole('combobox');
  await query.fill('how to catch acolyte');
  await expect(dialog.getByRole('option').first()).toContainText('Runic Cheese');
  expect(await query.evaluate((el) => el.clientWidth)).toBeGreaterThan(90);
  expect(await dialog.getByRole('listbox').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.keyboard.press('Escape');

  const weapon = page.getByRole('combobox', { name: 'Weapon', exact: true });
  await weapon.click();
  await weapon.fill('zzzzzz');
  const list = page.getByRole('listbox');
  await expect(list).toContainText('Nothing matches');
  await weapon.fill('partybot');
  await expect(list.getByRole('option').first()).toContainText(/PartyBot/i);
  expect(
    await list.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth && el.scrollWidth <= el.clientWidth + 1;
    }),
  ).toBe(true);
  await weapon.press('ArrowDown');
  await weapon.press('Enter');
  await expect(weapon).toHaveValue(/PartyBot/i);
  await expect(page.getByRole('combobox', { name: 'Target mouse', exact: true })).toHaveValue('Acolyte Mouse');
});
