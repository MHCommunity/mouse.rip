import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

const rows = 'main tbody tr';
const firstName = 'main tbody tr:first-child th';

test('the weapons table sorts by any column and keeps the order in the URL', async ({ page }) => {
  await page.goto('/items/type/weapon');
  await expect(page.locator(rows)).not.toHaveCount(0);
  await hydrated(page);
  const power = page.getByRole('columnheader', { name: 'Power', exact: true });
  await expect(power).toHaveAttribute('aria-sort', 'descending');

  await page.getByRole('button', { name: 'Luck', exact: true }).click();
  await expect(page).toHaveURL(/sort=luck/);
  await expect(page.getByRole('columnheader', { name: 'Luck', exact: true })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await page.getByRole('button', { name: 'Luck', exact: true }).press('Enter');
  await expect(page).toHaveURL(/order=asc/);

  await page.reload();
  await hydrated(page);
  await expect(page.getByRole('columnheader', { name: 'Luck', exact: true })).toHaveAttribute('aria-sort', 'ascending');
});

test('weapon filters narrow the table and come back from a shared link', async ({ page }) => {
  await page.goto('/items/type/weapon');
  await hydrated(page);
  await page.getByRole('combobox', { name: 'Power type' }).selectOption('arcane');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Usable at rank' })).toBeVisible();
  await expect(page).toHaveURL(/powertype=arcane/);
  await page.getByRole('textbox', { name: 'Power from' }).fill('5,000');
  await expect(page).toHaveURL(/minpower=5000/);
  await expect(page.getByRole('status')).toContainText(/of \d+ weapons/);
  for (const cell of await page.locator('main tbody tr td:nth-child(2)').allInnerTexts()) expect(cell).toBe('Arcane');

  await page.goto('/items/type/weapon?powertype=zzz&minpower=999999999');
  await hydrated(page);
  await expect(page.getByText('No weapons match these filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator(rows)).not.toHaveCount(0);
});

test('a shared cost view keeps the chosen stat, item order, and filters', async ({ page }) => {
  await page.goto('/items/type/weapon?powertype=physical&sort=luck');
  await hydrated(page);
  const first = await page.locator(firstName).innerText();
  await expect(page.getByRole('columnheader', { name: 'Shop price' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cost & source' }).click();
  await expect(page).toHaveURL(/view=cost/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Cost & source' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(firstName)).toHaveText(first);
  await expect(page.getByRole('columnheader', { name: 'Luck' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Shop price' })).toBeVisible();
  await page.getByRole('button', { name: 'Stats', exact: true }).click();
  await expect(page).not.toHaveURL(/view=cost/);
  await expect(page).toHaveURL(/sort=luck/);
});

test('charms have no power type or rank columns', async ({ page }) => {
  await page.goto('/items/type/trinket');
  await expect(page.getByRole('columnheader', { name: 'Name' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Power type' })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Usable at rank' })).toHaveCount(0);
});

test('the bait table links recipes to the crafting planner and filters to tradable bait', async ({ page }) => {
  await page.goto('/items/type/bait');
  await expect(page.locator(firstName)).toContainText('Cheddar Cheese');
  await expect(page.locator('main tbody a[href^="/reference/crafting?item="]').first()).toBeVisible();
  await hydrated(page);
  await page.getByRole('combobox', { name: 'Show' }).selectOption('tradable');
  await expect(page).toHaveURL(/show=tradable/);
  for (const cell of await page.locator('main tbody tr td:last-child').allInnerTexts()) expect(cell).toBe('Yes');
});

test('searching bait by location reveals the matching hunt and keeps the rest expandable', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/items/type/bait');
  await hydrated(page);
  const search = page.getByRole('searchbox', { name: 'Search bait or location' });
  await search.fill('Acolyte Realm');
  await page.reload();
  await expect(search).toHaveValue('Acolyte Realm');
  const row = page.getByRole('row').filter({ hasText: 'Runic Cheese' });
  const place = row.getByRole('link', { name: 'Acolyte Realm' });
  await expect(place).toBeInViewport();
  await expect(place).toHaveAttribute('href', /catch-rate-estimator[?]location=acolyte_realm&cheese=runic_cheese/);
  await search.fill('Bazaar');
  const gouda = page.getByRole('row').filter({ hasText: 'Gouda Cheese' });
  await expect(gouda.getByRole('link', { name: 'Bazaar' })).toBeVisible();
  await gouda.locator('summary').click();
  await expect(gouda.getByRole('link', { name: 'Cape Clawed' })).toBeVisible();
});

test('the table scrolls inside itself at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/items/type/weapon');
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
  await hydrated(page);
  const second = page.locator('main thead th:nth-child(2)');
  await expect(second).toHaveText('Power');
  await page.getByRole('button', { name: 'Luck', exact: true }).click();
  await expect(second).toHaveText('Luck');
  await expect(second).toBeInViewport({ ratio: 1 });
  await expect(page.locator('main tbody tr:first-child td').first()).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Cost & source' }).click();
  await expect(second).toHaveText('Shop price');
  await expect(second).toBeInViewport({ ratio: 1 });
});

test('extra gear filters stay visible when following a filtered link on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/items/type/weapon');
  await hydrated(page);
  const luck = page.getByRole('textbox', { name: 'Luck from' });
  await expect(luck).toBeHidden();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await luck.fill('10');
  await page.reload();
  await hydrated(page);
  await expect(luck).toBeVisible();
  await expect(luck).toHaveValue('10');
});

test('an expanded gear table still scrolls with the keyboard on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/items/type/weapon');
  await hydrated(page);
  await page.getByRole('button', { name: /Show all .* rows/ }).click();
  await expect(page.getByRole('button', { name: 'Show fewer rows' })).toBeVisible();
  const frame = page.getByRole('region', { name: 'Weapons and their stats' });
  await expect(frame).toHaveAttribute('tabindex', '0');
  await frame.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => frame.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});

test('other item types still list their items', async ({ page }) => {
  await page.goto('/items/type/potion');
  await expect(page.locator('main table')).toHaveCount(0);
  await expect(page.locator('main li a[href^="/items/"]')).not.toHaveCount(0);
});

test('an inverted power range tells the player what to fix', async ({ page }) => {
  await page.goto('/items/type/weapon?minpower=3000&maxpower=1');
  await expect(page.getByText('Maximum power is below minimum power.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Power up to' }).fill('4000');
  await expect(page.locator(firstName)).toBeVisible();
});

for (const kind of ['weapon', 'base', 'trinket', 'bait']) {
  test(`${kind} keeps the first stat reachable at double text size`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/items/type/' + kind);
    await hydrated(page);
    const name = page.locator(firstName);
    await expect(name).toHaveCSS('position', 'sticky');
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await expect(name).toHaveCSS('position', 'static');
    await expect(page.locator('main thead th').first()).toHaveCSS('position', 'static');
    await expect(page.getByRole('button', { name: 'Open navigation' })).toBeInViewport({ ratio: 1 });
    const button = page.locator('main thead th:nth-child(2) button');
    await button.focus();
    await button.press('Enter');
    await expect(button).toBeFocused();
    // The browser rounds the scroll offset to a CSS pixel.
    await expect(button).toBeInViewport({ ratio: 0.99 });
    const frame = page.locator('main table').locator('..');
    await frame.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    await expect(name).not.toBeInViewport();
    await expect(page.locator('main thead th').last()).toBeInViewport();
    await name.locator('a').focus();
    await expect(name).toBeInViewport();
  });
}
