import { expect, test } from './fixtures';

for (const [path, title, section, tool] of [
  ['/guides/floating-islands', 'Floating Islands', 'The Sky Palace', '/floating-islands-calculator'],
  ['/guides/queso-canyon', 'Queso Canyon', 'Queso Geyser', '/queso-pump-calculator'],
  ['/guides/furoma-rift', 'Furoma Rift', 'The Grand Pagoda', '/furoma-rift-calculator'],
  ['/guides/sunken-city', 'Sunken City', 'Oxygen and Fishy Fromage', '/sunken-city-calculator'],
]) {
  test(`${path} renders its contents, mouse tables, and calculator link`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(title);

    const contents = page.getByRole('navigation', { name: 'Contents' });
    await contents.getByRole('link', { name: section }).click();
    await expect(page.getByRole('heading', { level: 2, name: section })).toBeInViewport();

    const article = page.locator('article');
    await expect(article.locator('table').first()).toBeVisible();
    await expect(article.locator('a[href^="/mice/"]').first()).toBeVisible();
    await expect(article.locator(`a[href="${tool}"]`).first()).toBeVisible();
  });
}
