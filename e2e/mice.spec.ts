import { expect, test } from './fixtures';

const results = 'main ul a[href^="/mice/"]';

test('Show all is still on after a visit to a mouse and Back, at the same place in the list', async ({ page }) => {
  await page.goto('/mice?q=mouse');
  await expect(page.locator(results)).toHaveCount(400);
  await page.getByRole('button', { name: /^Show all/ }).click();
  await expect(page.locator(results)).not.toHaveCount(400);

  const link = page.locator(results).nth(700);
  await link.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  await link.click();
  await expect(page).toHaveURL(/\/mice\/[a-z0-9-]+$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/mice\?q=mouse$/);
  await expect.poll(() => page.locator(results).count()).toBeGreaterThan(700);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 400);

  // A different filter starts capped again.
  await page.getByLabel('Search mice by name').fill('mous');
  await expect(page.locator(results)).toHaveCount(400);
});

test('Back through rankings and a mouse keeps the original expanded directory', async ({ page }) => {
  await page.goto('/mice?q=mouse');
  await page.getByRole('button', { name: /^Show all/ }).click();
  const mouse = page.locator(results).nth(700);
  await mouse.scrollIntoViewIfNeeded();
  await mouse.click();
  await page.locator('main a[href^="/mice/rankings?by=points"]').first().click();
  await expect(page).toHaveURL(/rankings.*mouse=/);
  await expect(page.getByRole('heading', { name: 'Mouse rankings', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.locator('main a[href^="/mice/rankings?by=points"]').first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/mice\?q=mouse$/);
  await expect(mouse).toBeInViewport();
});

test('a new visit to the same mouse search starts with the first page', async ({ page }) => {
  await page.goto('/mice?q=mouse');
  await page.getByRole('button', { name: /^Show all/ }).click();
  await page.locator(results).nth(700).click();
  await expect(page).toHaveURL(/\/mice\/[a-z0-9-]+$/);
  await page.goto('/mice?q=mouse');
  await expect(page.locator(results)).toHaveCount(400);
});

test('Back restores an expanded search without the Navigation API', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined }));
  await page.goto('/mice?q=mous');
  await expect(page.locator(results)).toHaveCount(400);
  await page.getByLabel('Search mice by name').fill('mouse');
  await expect(page).toHaveURL(/mice\?q=mouse$/);
  await page.getByRole('button', { name: /^Show all/ }).click();
  const mouse = page.locator(results).nth(700);
  await mouse.scrollIntoViewIfNeeded();
  await mouse.click();
  await expect(page).toHaveURL(/\/mice\/[a-z0-9-]+$/);
  await page.goBack();
  await expect(mouse).toBeInViewport();
});

test('blocked session storage leaves the directory usable after Back', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new DOMException('Storage unavailable', 'SecurityError');
      },
    });
  });
  await page.goto('/mice?q=mouse');
  await page.getByRole('button', { name: /^Show all/ }).click();
  await page.locator(results).nth(700).click();
  await expect(page).toHaveURL(/\/mice\/[a-z0-9-]+$/);
  await page.goBack();
  await expect(page.locator(results)).toHaveCount(400);
  await page.getByRole('button', { name: /^Show all/ }).click();
  await expect(page.locator(results).nth(700)).toBeVisible();
});
