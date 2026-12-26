import { expect, test } from './fixtures';

test('amounts pasted from the Crafting Table fill every box, wherever the cursor is', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/essence-calculator');
  await page.evaluate(() => navigator.clipboard.writeText('12 Aleth Essence\n5 Ber Essence\n1,250 Cynd Essence'));
  // With a box focused, as it has to be on a phone, the pasted text used to be typed into that box as well.
  await page.getByLabel('Aleth').click();
  await page.keyboard.press('ControlOrMeta+v');
  await expect(page.getByLabel('Aleth')).toHaveValue('12');
  await expect(page.getByLabel('Ber')).toHaveValue('5');
  await expect(page.getByLabel('Cynd')).toHaveValue('1250');
});

test('a plain number pastes into the box it was pasted in', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/essence-calculator');
  await page.evaluate(() => navigator.clipboard.writeText('40'));
  await page.getByLabel('Ber').click();
  await page.keyboard.press('ControlOrMeta+v');
  await expect(page.getByLabel('Ber')).toHaveValue('40');
  await expect(page.getByLabel('Aleth')).toHaveValue('');
});

test('invalid pasted quantities leave the inventory intact, and search owns its own paste', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/essence-calculator');
  const aleth = page.getByLabel('Aleth');
  await aleth.fill('45');
  await page.evaluate(() => navigator.clipboard.writeText('12.5 Aleth Essence\n5 Ber Essence'));
  await aleth.press('ControlOrMeta+v');
  await expect(page.getByRole('alert').filter({ hasText: 'Whole numbers only.' })).toBeVisible();
  await expect(aleth).toHaveValue('45');
  await expect(page.getByLabel('Ber')).toHaveValue('');
  await page.keyboard.press('ControlOrMeta+k');
  await page.evaluate(() => navigator.clipboard.writeText('77 Aleth Essence'));
  const box = page.getByRole('combobox');
  await box.press('ControlOrMeta+v');
  await expect(box).toHaveValue('77 Aleth Essence');
  await box.press('Escape');
  await expect(aleth).toHaveValue('45');
});

test('undoing an inventory paste restores only the amounts it replaced', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/essence-calculator');
  const aleth = page.getByLabel('Aleth', { exact: true });
  const ber = page.getByLabel('Ber', { exact: true });
  const cynd = page.getByLabel('Cynd', { exact: true });
  const undo = page.getByRole('button', { name: 'Undo paste' });
  await aleth.fill('12');
  await page.evaluate(() => navigator.clipboard.writeText('0 Aleth Essence\n8 Ber Essences'));
  await aleth.press('ControlOrMeta+v');
  await expect(ber).toHaveValue('8');
  await expect(aleth).toHaveValue('0');
  await cynd.fill('22');
  await undo.press('Enter');
  await expect(aleth).toBeFocused();
  await expect(aleth).toHaveValue('12');
  await expect(ber).toHaveValue('');
  await expect(cynd).toHaveValue('22');
  await expect(undo).toHaveCount(0);
  await page.reload();
  await expect(aleth).toHaveValue('12');
  await expect(cynd).toHaveValue('22');
  await aleth.press('ControlOrMeta+v');
  await expect(undo).toBeVisible();
  await ber.fill('40');
  await expect(undo).toHaveCount(0);
  await page.evaluate(() => navigator.clipboard.writeText('10 Ber Essence\n8 Ber Essence\n10 Cynd Essence'));
  await ber.press('ControlOrMeta+v');
  await expect(page.getByRole('alert').filter({ hasText: /one count/i })).toBeVisible();
  await expect(ber).toHaveValue('40');
  await expect(cynd).toHaveValue('22');
});
