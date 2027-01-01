import events from '../src/data/generated/environments-events.json';
import { expect, test } from './fixtures';

const MAP = ['- Glazy', '2. Abominable Snow Mouse', 'Zombie', 'Burglar', 'Bionic', 'Granite', 'Diamond', 'Not a mouse'];

test('plans a pasted map, and the link brings it back', async ({ page }) => {
  await page.goto('/map-planner');
  await page.getByRole('textbox').first().fill(MAP.join('\n'));
  await expect(page.getByText(/Not recognized: Not a mouse/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Attracted on 99% of hunts or more' })).toBeVisible();
  await expect(page.getByText(/hunting spots? attracts? at least one of your mice/)).toBeVisible();
  await expect(page).toHaveURL(/mice=/);

  await expect(
    page
      .locator('[aria-labelledby="guaranteed-heading"]')
      .getByRole('link', { name: /^Catch rate for/ })
      .first(),
  ).toHaveAttribute('href', /target=\w+/);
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
  await expect(card.getByRole('link', { name: /Catch rates in Crystal Library.*Scholar Charm/ })).toHaveAttribute(
    'href',
    /target=library_boss/,
  );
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
  // A link with unescaped commas needs a normalization pass after the list is read.
  const shared = page.url() + '#setups-heading';
  await page.goto('about:blank');
  await page.goto(shared.replaceAll('%2C', ','));
  await expect(page.getByRole('list', { name: 'Mice in the plan' }).getByRole('listitem')).toHaveCount(3);
  const written = () => page.evaluate(() => (window as unknown as { addressesWritten: string[] }).addressesWritten);
  // The page writes the address again once it has read the list in the box. Wait for that, then look at them all.
  await expect.poll(async () => (await written()).filter((url) => url.includes('mice=')).length).toBeGreaterThan(0);
  expect((await written()).filter((url) => !url.includes('mice='))).toEqual([]);
  expect(page.url()).toBe(shared);
});

test('a shared map accepts mouse types, preserves corrections and restores the sort', async ({ page }) => {
  await page.goto('/map-planner?mice=glazed,Zombie,Burglar,958oops&sort=hunts');
  const plan = page.getByRole('list', { name: 'Mice in the plan' });
  await expect(plan.getByRole('listitem')).toHaveCount(3);
  await expect(plan).toContainText('Glazy Mouse');
  await expect(page.getByText(/Not recognized: 958oops/)).toBeVisible();
  const sort = page.getByRole('combobox', { name: /Sort/ });
  await expect(sort).toHaveValue('hunts');
  await sort.selectOption('mice');
  await expect(page).toHaveURL(/sort=mice/);
  await page.reload();
  await expect(sort).toHaveValue('mice');
  await expect(plan.getByRole('listitem')).toHaveCount(3);
  await expect(page.getByText(/Not recognized: 958oops/)).toBeVisible();
  await sort.selectOption('best');
  await expect(page).not.toHaveURL(/sort=/);
});

test('the planner distinguishes closed event areas, small samples and missing setups', async ({ page }) => {
  // MHCT's catch-all "Event Area" is open while any event runs, so the closed area comes from the data.
  const closed = events.find((event) => event.status !== 'active')!.name;
  await page.route('**/data/map-planner.json*', (route) =>
    route.fulfill({
      json: {
        locations: [closed],
        stages: [''],
        cheeses: ['SUPER|brie+'],
        cheeseTypes: ['super_brie_cheese'],
        charms: [''],
        mice: { 958: [[0, 0, 0, 10000, 1]] },
      },
    }),
  );
  await page.goto('/map-planner?mice=glazed,Zombie');
  await expect(page.getByRole('region', { name: /Attracted on 99%/ })).toHaveCount(0);
  const limited = page.getByRole('region', { name: /Low attraction or limited data/ });
  await expect(limited).toContainText('closed at last update');
  await expect(limited).toContainText('only 1 attraction');
  await expect(limited).not.toContainText('100%');
  await expect(page.getByText('No matching setup in the planner data')).toBeVisible();
});

test('pasted names can omit punctuation and spacing and still be removed', async ({ page }) => {
  await page.goto('/map-planner');
  const box = page.getByRole('textbox', { name: 'Mice on your map' });
  await box.fill("Fulmina the Mountain Queen\nFul'Mina the Mountain Queen\nAbominableSnow");
  const plan = page.getByRole('list', { name: 'Mice in the plan' });
  await expect(plan.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByText(/Not recognized:/)).toHaveCount(0);
  await plan.getByRole('button', { name: /Remove Ful/ }).click();
  await expect(box).toHaveValue('AbominableSnow');
  await expect(plan.getByRole('listitem')).toHaveCount(1);
});

test('expanding hunting spots from the keyboard focuses the first newly ranked setup', async ({ page }) => {
  await page.goto('/map-planner');
  await page.getByRole('textbox', { name: 'Mice on your map' }).fill(MAP.slice(0, 7).join('\n'));
  const more = page.getByRole('button', { name: /Show all .* hunting spots/ });
  await expect(more).toBeVisible();
  const cards = page.locator('main ol > li');
  const before = await cards.allTextContents();
  await more.press('Enter');
  await expect(more).toHaveCount(0);
  const index = (await cards.allTextContents()).findIndex((value, i) => value !== before[i]);
  expect(index).toBeGreaterThanOrEqual(0);
  await expect(cards.nth(index)).toBeFocused();
});

test('sharing immediately after changing a map uses the new list and keeps corrections', async ({ page }) => {
  await page.goto('/map-planner?mice=glazed&sort=hunts#setups-heading');
  const box = page.getByRole('textbox', { name: 'Mice on your map' });
  await expect(box).toHaveValue('Glazy Mouse');
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await box.fill('Zombie\nBurglar\nUnknown');
  await expect(page).toHaveURL(/mice=\d+%2C\d+&sort=hunts&other=Unknown#setups-heading$/);
  await page.clock.resume();
  await page.reload();
  await expect(box).toHaveValue('Zombie Mouse\nBurglar Mouse\nUnknown');
});

test('a map keeps impossible clues out of the ranked spots and explains how to catch them', async ({ page }) => {
  await page.goto('/map-planner?mice=2,344,217&trap=weapon%3Dmouse_deathbot_weapon%26base%3Dstone_base');
  const blocked = page.getByRole('region', { name: /Your trap can’t catch/ });
  await expect(blocked).toContainText('Try a Forgotten weapon.');
  await expect(blocked).toContainText('Zurreal’s Folly');
  const ranked = page.getByRole('region', { name: 'Where to hunt' });
  await expect(ranked).toContainText('White Mouse');
  await expect(ranked).not.toContainText(/Acolyte Mouse|Zurreal|not every mouse can be caught/);
  await page.getByRole('button', { name: 'Stop counting catch rates' }).click();
  await expect(blocked).toHaveCount(0);
  await expect(ranked).toContainText('Acolyte Mouse');
});

test('White and Grey include Cheddar misses before and after entering a trap', async ({ page }) => {
  for (const trap of ['', '&trap=type%3Dphysical%26power%3D5000%26luck%3D20%26attraction%3D0']) {
    await page.goto('/map-planner?mice=white,grey' + trap);
    const card = page
      .locator('main ol > li')
      .filter({ has: page.getByRole('heading', { name: 'Town of Gnawnia' }) })
      .first();
    await expect(card).toContainText('Cheddar Cheese');
    await expect(card).toContainText('25.7% per hunt, 2 mice, ~12 hunts');
    await expect(card).toContainText('13.1%');
    await expect(card).toContainText('12.6%');
    await expect(card).not.toContainText(/[\d,]+ attractions/);
    await page.getByText('How to read this', { exact: true }).click();
    await expect(page.getByText(/Best overall adds up/)).toContainText(
      trap ? 'catch chances per hunt' : 'attraction chances per hunt',
    );
    if (trap)
      await expect(
        card.getByRole('link', { name: 'Catch rates in Town of Gnawnia with Cheddar Cheese' }),
      ).toHaveAttribute('href', /type=physical.*power=5000.*luck=20/);
  }
});
