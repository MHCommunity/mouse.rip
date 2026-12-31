import { expect, test } from './fixtures';

test('the hunting mechanics page works through power, luck, and the catch formula', async ({ page }) => {
  await page.goto('/reference/mechanics');
  await expect(page.getByRole('heading', { level: 1, name: 'Hunting mechanics' })).toBeVisible();
  for (const name of ['How total power is built', 'The Rift set bonus', 'Luck', 'Auras and codexes', 'Minluck'])
    await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
  await expect(page.getByText('3,650 × 1.30 = 4,745 power')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Glazy', exact: true })).toHaveAttribute('href', '/mice/glazed');
  await expect(page.getByRole('cell', { name: 'Millenniaura' })).toBeVisible();
});

test('the mechanics Markdown matches the page', async ({ request }) => {
  const response = await request.get('/reference/mechanics.md');
  expect(response.status()).toBe(200);
  const body = await response.text();
  expect(body).toContain('## How total power is built');
  expect(body).toContain('(4,745 + 32) ÷ (4,745 + 1,900) = 71.9%');
});

for (const [path, heading, text] of [
  ['/guides/treasure-maps', 'Where scroll cases come from', 'Rare Map Dust turns a common map into a rare one.'],
  ['/guides/cheese-crafting', 'Where the ingredients come from', 'Craft 3 pieces from 6'],
  ['/guides/labyrinth-and-zokor', 'Zokor districts', 'Lair of the Minotaur'],
  ['/guides/kings-gauntlet', 'Traps for each tier', 'Physical minluck'],
  ['/guides/jungle-of-dread-peppers', 'Shadow setup', 'Where the seeds come from'],
  ['/guides/bristle-woods-rift', 'The way into Valour Rift', 'Rift Chronometer'],
  ['/guides/trap-progression', 'Rift bases', 'Fissure Base'],
]) {
  test(`${path} has its new section`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(page.getByText(text).first()).toBeVisible();
  });
}

test('the treasure maps guide links a sample map into the planner', async ({ page }) => {
  await page.goto('/guides/treasure-maps');
  await page.getByRole('link', { name: 'map planner' }).first().click();
  await expect(page).toHaveURL(/\/map-planner\?mice=Glazy/);
});
