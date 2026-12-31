import { expect, test } from './fixtures';

const GUIDES: [string, string][] = [
  ['/guides/halloween', 'Cheese and mice'],
  ['/guides/birthday', 'The four rooms'],
  ['/guides/lunar-new-year', 'The lantern'],
  ['/guides/spring-egg-hunt', 'The Chocolate Shop'],
  ['/guides/kings-giveaway', 'Prize Mice'],
  ['/guides/valentines', "Where the Valentine's mice live now"],
  ['/guides/treasure-map-mega-party', 'What changes'],
];

for (const [path, section] of GUIDES) {
  test(`${path} renders its sections and links to the game's pages`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: section })).toBeVisible();
    await expect(page.locator('article a[href^="/"]').first()).toBeVisible();
  });
}

test('the Halloween guide lists Baba Gaga under Scream Cheese', async ({ page }) => {
  await page.goto('/guides/halloween');
  const row = page
    .locator('article tr')
    .filter({ has: page.getByRole('link', { name: 'Scream Cheese', exact: true }) });
  await expect(row.getByRole('link', { name: 'Baba Gaga' })).toHaveAttribute('href', '/mice/hween-2021-boss');
});

test('the birthday guide shows how many catches each crate takes', async ({ page }) => {
  await page.goto('/guides/birthday');
  await expect(page.getByRole('cell', { name: '60 litres, 34 catches' })).toBeVisible();
});
