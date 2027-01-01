import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

test('the search box finds a mouse and opens its page', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.keyboard.press('ControlOrMeta+k');
  const box = page.getByRole('dialog', { name: 'Search' }).getByRole('combobox');
  await expect(box).toBeFocused();
  await box.fill('glazy');
  await expect(page.getByRole('option').first()).toContainText('Glazy Mouse');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/mice\/glazed$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Glazy/);
});

test('search keeps labels for pages that share a name', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await hydrated(page);
  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog', { name: 'Search' });
  const options = dialog.getByRole('option');
  const box = dialog.getByRole('combobox');
  await box.fill('browser add-ons');
  await expect(options.first()).toHaveText('Extensions');
  await box.fill('spring egg hunt');
  await expect(dialog.getByRole('option', { name: 'Spring Egg Hunt Egg lookup', exact: true })).toBeVisible();
  await expect(dialog.getByRole('option', { name: 'Spring Egg Hunt Event', exact: true })).toBeVisible();
});

test.describe('touch search', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('tapping search focuses the open list without a second tap', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    await page.getByRole('searchbox').tap();
    const box = page.getByRole('combobox');
    await expect(box).toBeFocused();
    await expect(box).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.type('glazy');
    await expect(page.getByRole('option').first()).toContainText('Glazy Mouse');
  });
});

test('search copes with typos and everyday words', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.keyboard.press('ControlOrMeta+k');
  const box = page.getByRole('dialog', { name: 'Search' }).getByRole('combobox');
  await expect(box).toBeFocused();
  for (const [query, first] of [
    ['relc hunter', 'Relic Hunter'],
    ['where can I catch a Lycan?', 'Lycan Mouse'],
    ['where to get scrap metal', 'Scrap Metal'],
    ["i'm new", 'MouseHunt Essentials Guide'],
    ['tse', 'Trap effects'],
  ]) {
    await box.fill(query);
    await expect(page.getByRole('option').first()).toContainText(first);
  }
});

test('search knows location abbreviations and answers a question with the tool for it', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.keyboard.press('ControlOrMeta+k');
  const box = page.getByRole('dialog', { name: 'Search' }).getByRole('combobox');
  await expect(box).toBeFocused();
  for (const [query, first] of [
    ['GES', 'Gnawnian Express Station'],
    ['sg', 'Seasonal Garden'],
    ['cheese for zokor', 'Zokor'],
  ]) {
    await box.fill(query);
    await expect(page.getByRole('option').first()).toContainText(first);
  }
  await box.fill('best trap for sunken city');
  await expect(page.getByRole('option').first()).toContainText('Sunken City');
  await page.getByRole('option', { name: /Best setup at Sunken City/ }).click();
  await expect(page).toHaveURL(/\/best-setup\?(.*&)?location=sunken_city/);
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

test('typing in the home field hands the query and keyboard to the dialog', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.getByRole('searchbox').fill('glazy');
  const input = page.getByRole('dialog', { name: 'Search' }).getByRole('combobox');
  await expect(input).toHaveValue('glazy');
  await expect(input).toBeFocused();
  await expect(page.getByRole('option').first()).toContainText('Glazy Mouse');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/mice\/glazed$/);
});

test('toggling search with the shortcut keeps the edited query until a result is chosen', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  const field = page.getByRole('searchbox');
  await field.fill('glazy');
  const box = page.getByRole('dialog').getByRole('combobox');
  await expect(box).toBeFocused();
  await box.fill('zombie');
  await page.keyboard.press('ControlOrMeta+k');
  await expect(field).toHaveValue('zombie');
  await expect(field).toBeFocused();
  await page.keyboard.press('ControlOrMeta+k');
  await expect(box).toHaveValue('zombie');
  await expect(page.getByRole('option').first()).toContainText('Zombie Mouse');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/mice\/zombie$/);
  await page.keyboard.press('ControlOrMeta+k');
  await expect(box).toHaveValue('');
});

test('Tab moves from a highlighted search result to Clear without opening it', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.getByRole('searchbox').fill('glazy');
  const dialog = page.getByRole('dialog');
  const box = dialog.getByRole('combobox');
  await expect(dialog.getByRole('option').first()).toContainText('Glazy Mouse');
  await box.press('ArrowDown');
  await expect(box).toHaveAttribute('aria-activedescendant', /.+/);
  await box.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Clear search' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('glazy');
});

test('an Enter used to confirm composed text leaves search open', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.getByRole('searchbox').fill('glazy');
  const dialog = page.getByRole('dialog');
  const box = dialog.getByRole('combobox');
  await expect(dialog.getByRole('option').first()).toContainText('Glazy Mouse');
  await box.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await box.dispatchEvent('keydown', { key: 'Escape', isComposing: true });
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('glazy');
  await box.press('Escape');
  await expect(page.getByRole('searchbox')).toHaveValue('glazy');
});

test('Enter immediately after replacing a query opens only the newly typed name', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.getByRole('searchbox').fill('glazy');
  const box = page.getByRole('dialog').getByRole('combobox');
  await expect(page.getByRole('option').first()).toContainText('Glazy Mouse');
  await box.fill('floatingislands');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/locations\/floating-islands$/);
});

test('tool and site search take gold questions to catch rewards with the right goal', async ({ page }) => {
  await page.goto('/tools');
  const tools = page.getByRole('searchbox', { name: 'Search tools by name or abbreviation' });
  for (const [query, path] of [
    ['map route', '/map-planner'],
    ['trap upgrade', '/best-setup'],
    ['best trap', '/best-setup'],
    ['farm gold', '/best-setup?aim=gold'],
  ]) {
    await tools.fill(query);
    await expect(page.locator(`main a[href="${path}"]`).first()).toBeVisible();
  }
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByRole('dialog', { name: 'Search' }).getByRole('combobox').fill('gold farming');
  await expect(page.getByRole('option').first()).toContainText('before bait and charm costs');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('radio', { name: 'Most gold' })).toHaveAttribute('aria-checked', 'true');
});

test('search and profiles keep hunting requirements without repeating attraction counts', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.keyboard.press('ControlOrMeta+k');
  const box = page.getByRole('dialog', { name: 'Search' }).getByRole('combobox');
  await box.fill('where to hunt Acolyte');
  const answer = page.getByRole('option').first();
  await expect(answer).toContainText('Runic Cheese');
  await expect(answer).toContainText('Share of attractions');
  await expect(answer).toContainText('Acolyte Realm');
  await expect(answer).not.toContainText(/[\d,]+ attractions|MHCT|MH-Tools/);
  await box.fill('Absolute Acolyte');
  const gate = 'Drain the Absolute Acolyte’s sand first.';
  await expect(answer).toContainText(gate);
  await page.keyboard.press('Enter');
  const hunt = page.getByRole('region', { name: 'How to catch it' });
  await expect(hunt).toContainText(gate);
  await expect(hunt).not.toContainText(/[\d,]+ attractions|MHCT|MH-Tools/);
  await expect(hunt).toContainText('124');
});
