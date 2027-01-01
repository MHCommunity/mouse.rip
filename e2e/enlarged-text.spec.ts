import { expect, test, timers } from './fixtures';
import { hydrated } from './hydrated';

test('the homepage fits long ranks, large text and the keyboard menu', async ({ page }) => {
  const data = timers();
  const spill = {
    id: 'pollution_outbreak',
    name: 'Toxic Spill',
    current: { ...data.locations[0].current, name: 'Archduke/Archduchess', note: 'falling' },
    upcoming: [],
  };
  await page.route('https://api.mouse.rip/timers', (route) =>
    route.fulfill({ json: { ...data, locations: [...data.locations, spill] } }),
  );
  await page.goto('/');
  const rank = page.getByText('Archduke / Archduchess (falling)');
  await expect(rank).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const [width, percent] of [
    [320, 100],
    [900, 200],
    [320, 200],
  ]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size + '%';
    }, percent);
    await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
    const box = await rank.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
  }
  await page.getByRole('button', { name: 'Open navigation' }).press('Enter');
  const menu = page.getByRole('navigation', { name: 'Mobile' });
  await menu.getByText('Locations', { exact: true }).press('Enter');
  await expect(menu.getByRole('link', { name: 'All locations' })).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
});

for (const directory of ['tools', 'locations', 'events']) {
  test(`${directory} cards keep their text inside the link at 320px with double text`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/' + directory);
    await hydrated(page, 'main .tool-card');
    const cards = page.locator('main .tool-card');
    await expect(cards.first()).toBeVisible();
    await page.evaluate(async () => {
      document.documentElement.style.fontSize = '200%';
      await document.fonts.ready;
    });
    const overflow = await cards.evaluateAll((links) =>
      links.filter((link) => link.scrollWidth > link.clientWidth + 1).map((link) => link.getAttribute('href')),
    );
    expect(overflow).toEqual([]);
  });
}

test('search and trap selection fit at 320px with double text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(
    '/catch-rate-estimator?location=acolyte_realm&cheese=runic_cheese&target=acolyte&weapon=mouse_deathbot_weapon&base=stone_base',
  );
  await hydrated(page);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog', { name: 'Search' });
  const query = dialog.getByRole('combobox');
  await query.fill('how to catch acolyte');
  await expect(dialog.getByRole('option').first()).toContainText('Runic Cheese');
  expect(await query.evaluate((el) => el.clientWidth)).toBeGreaterThan(90);
  expect(await dialog.getByRole('listbox').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.keyboard.press('Escape');

  const weapon = page.getByRole('combobox', { name: 'Weapon', exact: true });
  await weapon.click();
  await weapon.fill('zzzzzz');
  const list = page.getByRole('listbox');
  await expect(list).toContainText('Nothing matches');
  await weapon.fill('partybot');
  await expect(list.getByRole('option').first()).toContainText(/PartyBot/i);
  expect(
    await list.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth && el.scrollWidth <= el.clientWidth + 1;
    }),
  ).toBe(true);
  await weapon.press('ArrowDown');
  await weapon.press('Enter');
  await expect(weapon).toHaveValue(/PartyBot/i);
  await expect(page.getByRole('combobox', { name: 'Target mouse', exact: true })).toHaveValue('Acolyte Mouse');
});
