import { expect, test } from './fixtures';

for (const [path, title, section, tool] of [
  ['/guides/floating-islands', 'Floating Islands', 'The Sky Palace', '/floating-islands-calculator'],
  ['/guides/queso-canyon', 'Queso Canyon', 'Queso Geyser', '/queso-pump-calculator'],
  ['/guides/furoma-rift', 'Furoma Rift', 'The Grand Pagoda', '/furoma-rift-calculator'],
  ['/guides/sunken-city', 'Sunken City', 'Oxygen and Fishy Fromage', '/locations/sunken-city'],
]) {
  test(`${path} renders its contents, mouse tables, and related link`, async ({ page }) => {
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

test('phone guides start with the advice and keep keyboard access to section links', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/guides/fort-rox');
  const contents = page.getByRole('navigation', { name: 'Contents' });
  const cheese = contents.locator('a[href="#cheese"]');
  await expect(cheese).toBeHidden();
  await expect(page.getByRole('heading', { name: 'The short version' })).toBeInViewport();
  await contents.locator('summary').press('Enter');
  await expect(cheese).toBeVisible();
  await cheese.press('Enter');
  await expect(page.getByRole('heading', { name: 'Cheese', exact: true })).toBeInViewport();
});

test('rank links and guide contents reach the same sections through Viceroy', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/titles#viceroy');
  const links = page.locator('main a[href^="/guides/rank-progression#"]');
  await expect(links).toHaveCount(6);
  const destinations = await links.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('href')!.split('#')[1]),
  );
  await page
    .locator('#viceroy')
    .getByRole('link', { name: /Progression guide/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Bountiful Beanstalk (Viceroy)' })).toBeInViewport();
  const contents = page.getByRole('navigation', { name: 'Contents' });
  await contents.locator('summary').press('Enter');
  for (const id of destinations) {
    await expect(contents.locator('a[href="#' + id + '"]')).toBeVisible();
    await expect(page.locator('article h2#' + id)).toHaveCount(1);
  }
});
