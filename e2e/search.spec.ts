import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

test('the search box finds a mouse and opens its page', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('ControlOrMeta+k');
  const box = page.getByRole('combobox').or(page.getByRole('searchbox')).last();
  await box.fill('glazy');
  await expect(page.getByRole('option').first()).toContainText('Glazy Mouse');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/mice\/glazed$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Glazy/);
});

test('search copes with typos and everyday words', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('ControlOrMeta+k');
  const box = page.getByRole('combobox').or(page.getByRole('searchbox')).last();
  for (const [query, first] of [
    ['relc hunter', 'Relic Hunter'],
    ["i'm new", 'MouseHunt Essentials Guide'],
    ['tse', 'Trap effects'],
  ]) {
    await box.fill(query);
    await expect(page.getByRole('option').first()).toContainText(first);
  }
});

test('searching from the phone header closes the open navigation menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/about');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page
    .getByRole('banner')
    .getByRole('button', { name: /Search/ })
    .click();
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
  const box = page.getByRole('combobox');
  await expect(box).toBeFocused();
  await box.fill('glazy');
  await expect(page.getByRole('option').first()).toContainText('Glazy Mouse');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/mice\/glazed$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
});

test('"timers" opens the site\'s own timers', async ({ page }) => {
  await page.goto('/about');
  // The shortcut is handled by the page's script, so it does nothing until that has loaded.
  await hydrated(page, 'header button');
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('combobox').fill('timers');
  await expect(page.getByRole('option').first()).toContainText('Location timers');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/#timers-heading$/);
  await expect(page.getByRole('heading', { name: 'Location timers' })).toBeInViewport();
});

test('clearing a phone search keeps the dialog ready for a second search', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/about');
  // The shortcut is handled by the page's script, so it does nothing until that has loaded.
  await hydrated(page, 'header button');
  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog');
  const box = dialog.getByRole('combobox');
  await box.fill('glazy');
  await expect(dialog.getByRole('option').first()).toContainText('Glazy Mouse');
  await dialog.getByRole('button', { name: 'Clear search' }).click();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('');
  await box.fill('zombie');
  await expect(dialog.getByRole('option').first()).toContainText('Zombie Mouse');
});
