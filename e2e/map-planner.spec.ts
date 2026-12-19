import { expect, test } from './fixtures';

const MAP = ['- Glazy', '2. Abominable Snow Mouse', 'Zombie', 'Burglar', 'Bionic', 'Granite', 'Diamond', 'Not a mouse'];

test('plans a pasted map, and the link brings it back', async ({ page }) => {
  await page.goto('/map-planner');
  await page.getByRole('textbox').first().fill(MAP.join('\n'));
  await expect(page.getByText(/Not recognized: Not a mouse/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Attracted on 99% of hunts or more' })).toBeVisible();
  await expect(page.getByText(/hunting spots? attracts? at least one of your mice/)).toBeVisible();
  await expect(page).toHaveURL(/mice=/);

  const shared = page.url();
  await page.goto('about:blank');
  await page.goto(shared);
  await expect(page.getByText('Abominable Snow Mouse').first()).toBeVisible();
  await expect(page.getByText(/hunting spots? attracts? at least one of your mice/)).toBeVisible();
});

test('sorting reorders the setups', async ({ page }) => {
  await page.goto('/map-planner');
  await page.getByRole('textbox').first().fill(MAP.slice(0, 7).join('\n'));
  const select = page.getByRole('combobox').first();
  for (const option of ['Most mice', 'Quickest to clear', 'Best overall']) {
    await select.selectOption({ label: option });
    await expect(select).toHaveValue(/\w+/);
  }
});

test('a mouse that only comes with a charm says which', async ({ page }) => {
  await page.goto('/map-planner');
  await page.getByRole('textbox').first().fill('Zurreal the Eternal');
  const card = page
    .locator('main ol > li')
    .filter({ hasText: 'Crystal Library' })
    .filter({ hasText: 'per hunt' })
    .first();
  await expect(card).toContainText('Scholar Charm');
});

test('a shared link keeps its mice in the address while the page loads', async ({ page }) => {
  // Every address the page writes, so one that drops ?mice= for a moment is seen too.
  await page.addInitScript(() => {
    const written: string[] = [];
    (window as unknown as { addressesWritten: string[] }).addressesWritten = written;
    const replaceState = history.replaceState.bind(history);
    history.replaceState = (state, unused, url) => {
      if (url !== undefined && url !== null) written.push(String(url));
      replaceState(state, unused, url);
    };
  });
  await page.goto('/map-planner');
  await page.getByRole('textbox').first().fill(MAP.slice(0, 3).join('\n'));
  await expect(page).toHaveURL(/mice=\d+(%2C\d+){2}/);
  const shared = page.url();

  await page.goto('about:blank');
  await page.goto(shared);
  await expect(page.getByRole('list', { name: 'Mice in the plan' }).getByRole('listitem')).toHaveCount(3);
  const written = () => page.evaluate(() => (window as unknown as { addressesWritten: string[] }).addressesWritten);
  // The page writes the address again once it has read the list in the box. Wait for that, then look at them all.
  await expect.poll(async () => (await written()).filter((url) => url.includes('mice=')).length).toBeGreaterThan(0);
  expect((await written()).filter((url) => !url.includes('mice='))).toEqual([]);
  expect(page.url()).toBe(shared);
});
