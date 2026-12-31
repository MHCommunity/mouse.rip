import { expect, picked, test } from './fixtures';

const results = 'main ul a[href^="/mice/"]';

test('the mice browser filters by location and sorts by power, and keeps both in the address', async ({ page }) => {
  await page.goto('/mice');
  await page.getByRole('combobox', { name: 'Location', exact: true }).fill('cinnamon');
  await page.getByRole('option', { name: 'Cinnamon Hill' }).click();
  await picked(page);
  await expect(page).toHaveURL(/location=cinnamon-hill/);
  await expect(page.locator('main a[href="/mice/glazed"]')).toBeVisible();

  await page.getByLabel('Sort by').selectOption('power');
  await expect(page).toHaveURL(/sort=power/);
  await page.reload();
  await expect(page.getByLabel('Sort by')).toHaveValue('power');
  await expect(page.getByRole('combobox', { name: 'Location', exact: true })).toHaveValue('Cinnamon Hill');
  await expect(page.locator(results).first()).toBeVisible();
});

test('the mice browser filters by region, group and subgroup, and event from a link', async ({ page }) => {
  await page.goto('/mice?group=Event+Mice&subgroup=Great+Winter+Hunt');
  await expect(page.getByLabel('Subgroup')).toHaveValue('Great Winter Hunt');
  await expect(page.locator('main a[href="/mice/glazed"]')).toBeVisible();

  await page.goto('/mice?region=gnawnia&event=none');
  await expect(page.getByLabel('Region')).toHaveValue('gnawnia');
  await expect(page.locator('main a[href="/mice/white"]')).toBeVisible();
  await expect(page.locator('main a[href="/mice/glazed"]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear filters' }).first().click();
  await expect(page).toHaveURL(/\/mice$/);
  await expect(page.getByRole('heading', { name: 'Browse by group' })).toBeVisible();
});

test('the mice browser ignores a location, group, or event it does not have', async ({ page }) => {
  await page.goto('/mice?location=atlantis&group=Bogus&event=bogus');
  await expect(page.getByRole('heading', { name: 'Browse by group' })).toBeVisible();
});

test('Minlucks shows each mouse’s power and filters by location, region, and group', async ({ page }) => {
  await page.goto('/minlucks?q=glazy');
  const glazy = page.locator('main li', { has: page.locator('a[href="/mice/glazed"]') });
  await expect(glazy).toContainText(/Power\s*[\d,]+/);

  await page.goto('/minlucks?location=meadow');
  await expect(page.getByRole('combobox', { name: 'Location', exact: true })).toHaveValue('Meadow');
  await expect(page.locator('main a[href="/mice/white"]')).toBeVisible();
  await expect(page.locator('main a[href="/mice/glazed"]')).toHaveCount(0);

  await page.getByLabel('Region').selectOption('riftopia');
  // Meadow isn't in the Rift Plane, so the location is cleared rather than leaving no mice.
  await expect(page.getByRole('combobox', { name: 'Location', exact: true })).toHaveValue('');
  await expect(page).toHaveURL(/region=riftopia/);
  await expect(page).not.toHaveURL(/location=/);

  await page.getByRole('combobox', { name: 'Group', exact: true }).fill('event');
  await page.getByRole('option', { name: 'Event Mice' }).click();
  await picked(page);
  await expect(page).toHaveURL(/group=Event\+Mice/);
});

test('rankings sort by power, and a mouse page can link to its row', async ({ page }) => {
  await page.goto('/mice/rankings?by=power&mouse=glazed');
  await expect(page.getByRole('button', { name: 'Power' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('columnheader', { name: 'Power' })).toHaveAttribute('aria-sort', 'descending');
  await expect(page.locator('tr#glazed')).toBeInViewport();
});

test('minluck results show conditions that still apply at the threshold', async ({ page }) => {
  for (const [query, mouse, requirement] of [
    ['absolute', 'rift-acolyte', 'Drain the Absolute Acolyte’s sand first.'],
    ['warmonger', 'desert-boss', '12 Theurgy Wardens'],
    ['artillery commander', 'desert-artillery-commander', 'Clear the guards'],
    ['zurreal', 'library-boss', 'Scholar Charm to attract Zurreal and Zurreal’s Folly to catch him'],
  ]) {
    await page.goto('/minlucks?q=' + encodeURIComponent(query));
    const row = page.locator(`main li:has(a[href="/mice/${mouse}"])`);
    await expect(row).toContainText(requirement);
    if (mouse === 'rift-acolyte') await expect(row).toContainText('124');
  }
});

test('phone minlucks keep the search result in view and identify collapsed location filters', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/minlucks?q=white');
  const location = page.getByRole('combobox', { name: 'Location', exact: true });
  await expect(location).toBeHidden();
  await expect(page.locator('main a[href="/mice/white"]').first()).toBeInViewport();
  await page.getByRole('button', { name: 'Location and group' }).press('Enter');
  await location.fill('Meadow');
  await page.getByRole('option', { name: 'Meadow', exact: true }).click();
  await picked(page);
  await page.getByRole('button', { name: 'Hide filters' }).press('Enter');
  await expect(page.getByRole('button', { name: /Location and group.*Meadow/ })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await expect(page).toHaveURL(/location=meadow/);
  await page.reload();
  await expect(location).toHaveValue('Meadow');
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(location).toBeVisible();
});

test('exact mouse names lead alphabetical searches but respect stat sorting', async ({ page }) => {
  await page.goto('/mice?q=white');
  const links = page.locator('main ul a[href^="/mice/"]');
  await expect(links.first()).toHaveText('White Mouse');
  await page.getByLabel('Sort by').selectOption('power');
  await expect(links.first()).not.toHaveAttribute('href', '/mice/white');
  await expect(links.filter({ hasText: /^White Mouse/ })).toHaveCount(1);
});
