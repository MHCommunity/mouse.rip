import eggs from '../src/data/spring-egg-hunt.json';
import { expect, test } from './fixtures';
import { hydrated } from './hydrated';

test('the hammer lookup finds the broken Steam Laser by its output and links both ways', async ({ page }) => {
  await page.goto('/reference/hunters-hammer');
  const guide = page.getByRole('region', { name: 'items or parts' });
  await guide.getByRole('searchbox').fill('Steam Laser Mk. II Parts');
  await guide.getByRole('link', { name: /1 × Steam Laser Mk. II Parts/ }).click();
  await expect(page.getByRole('heading', { name: 'How to get it' })).toBeVisible();
  const parent = page.getByRole('link', { name: 'Steam Laser Mk. II (Broken!)', exact: true }).first();
  await expect(parent).toHaveAttribute('href', '/items/broken-steam-laser-mk-ii-weapon#uses');
  await parent.click();
  await expect(page.getByText('Smashing this item consumes it.', { exact: false })).toBeVisible();
});

test('spring hunt results distinguish special actions from recorded locations', async ({ page }) => {
  await page.goto('/reference/spring-egg-hunt');
  const guide = page.getByRole('region', { name: 'eggs' });
  await guide.getByRole('searchbox').fill('marketplace');
  await expect(guide.getByText('Visit the Marketplace.')).toBeVisible();
  await guide.getByRole('searchbox').fill('Burglar Egg');
  await expect(guide.getByRole('link', { name: 'Burglar Mouse', exact: true })).toHaveAttribute(
    'href',
    '/mice/burglar',
  );
  await expect(guide.getByText(/Recorded in \d{4}/)).toHaveCount(0);
  await guide.getByRole('link', { name: 'Burglar Egg', exact: true }).click();
  await expect(page.locator('#spring-hunt')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Find other eggs' })).toHaveAttribute(
    'href',
    '/reference/spring-egg-hunt',
  );
});

test('library envelopes lead to the actual assignment and its points', async ({ page }) => {
  await page.goto('/locations/crystal-library#research');
  await page
    .getByRole('link', { name: /Library Research Unlocks/ })
    .first()
    .click();
  await page.getByRole('link', { name: 'Library Power Type Assignment' }).first().click();
  await expect(
    page.getByText('Completing the assignment earns you 30 Library Points.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Library Research', exact: true }).first()).toHaveAttribute(
    'href',
    '/items/library-research-assignment-convertible',
  );
});

test('trap cards link directly to a source and estimator and accept gear initials', async ({ page }) => {
  await page.goto('/reference/trap-progression');
  await hydrated(page);
  const guide = page.getByRole('region', { name: 'weapons and bases' });
  const base = guide.locator('li').filter({ has: page.getByRole('link', { name: 'Wooden Base', exact: true }) });
  await expect(base.getByRole('link', { name: 'Town of Gnawnia: 300 gold' })).toHaveAttribute(
    'href',
    '/locations/town-of-gnawnia',
  );
  await expect(base.locator('details')).toHaveCount(0);
  await expect(base.getByRole('link', { name: 'Try in the estimator (Wooden Base)' })).toHaveAttribute(
    'href',
    '/catch-rate-estimator?base=wooden_base',
  );
  await guide.getByRole('searchbox').fill('SSDB');
  await expect(guide.getByRole('link', { name: 'Signature Series Denture Base', exact: true })).toBeVisible();
});

test('trap progression finds a trap when its apostrophe or periods are left out', async ({ page }) => {
  await page.goto('/reference/trap-progression');
  await hydrated(page);
  const guide = page.getByRole('region', { name: 'weapons and bases' });
  const search = guide.getByRole('searchbox');
  await search.fill('zugzwangs');
  await expect(guide.getByRole('link', { name: "Zugzwang's Last Move", exact: true })).toBeVisible();
  await search.fill('super scum');
  await expect(guide.locator('li strong')).toHaveText(['S.U.P.E.R. Scum Scrubber']);
  // Initials are one word, not a search for each letter, which matched nearly everything.
  await search.fill('S.U.P.E.R. scrubber');
  await expect(guide.locator('li strong')).toHaveText(['S.U.P.E.R. Scum Scrubber']);
});

test('currencies load their trades when opened and list each currency once', async ({ page }) => {
  await page.goto('/reference/currencies');
  await hydrated(page);
  const guide = page.getByRole('region', { name: 'currencies, shops, or purchases' });
  const entries = guide.locator(':scope > ul > li');
  await expect(entries).toHaveCount(24);

  // The page arrives without the trade links. Opening an entry loads them, and the entry stays open.
  const first = entries.first().locator('details');
  // Until then it holds one link, to the item page that lists the same trades. Closed, so found by its tag.
  await expect(first.locator('a')).toHaveCount(1);
  await expect(first.locator('a')).toHaveAttribute('href', /^\/items\/[a-z0-9-]+#uses$/);
  const count = Number((await first.locator('summary').innerText()).match(/\((\d+)\)/)?.[1]);
  expect(count).toBeGreaterThan(1);
  await first.locator('summary').click();
  await expect(first.locator('ul > li')).toHaveCount(count);
  expect(await first.evaluate((details: HTMLDetailsElement) => details.open)).toBe(true);

  await guide.getByRole('button', { name: 'Show 24 more' }).click();
  await expect(entries).toHaveCount(48);
  const names = await entries.locator('strong').allInnerTexts();
  expect(new Set(names).size).toBe(names.length);

  await guide.getByRole('searchbox').fill('Packet of Flour');
  await expect(
    guide.getByRole('link', { name: 'Windmill: 5-Pack of Grilled Cheese for 60 × Packet of Flour' }),
  ).toBeVisible();
  await expect(guide.locator('details')).toHaveCount(0);
});

test('an egg found in three places lists them with a comma before "and"', async ({ page }) => {
  const egg = eggs.find((record) => record.areas.length === 3 && record.mouse);
  expect(egg).toBeDefined();
  const { type, areas, year } = egg!;
  await page.goto('/items/' + type.replaceAll('_', '-'));
  const section = page.locator('section').filter({ has: page.locator('#spring-hunt') });
  await expect(section).toContainText(`in ${areas[0]}, ${areas[1]}, and ${areas[2]} during the ${year} event.`);
});

test('Bland Queso leads with pumping and keeps destructive recovery secondary', async ({ page }) => {
  await page.goto('/items/bland-queso-cheese');
  const section = page.locator('#obtain').locator('..');
  await expect(page.locator('main h2').first()).toHaveText('How to get it');
  await expect(section.getByRole('link').first()).toHaveAttribute('href', '/locations/queso-river');
  await expect(section).toContainText('Each catch pumps Bland Queso');
  await expect(section).toContainText('Queso Dowsing Rod');
  const hammer = section.getByRole('heading', { name: 'Hunter’s Hammer' }).locator('..');
  await expect(hammer.getByText('Smashing consumes the original item.')).toBeVisible();
  await expect(hammer.getByRole('link', { name: "Flamin' Queso" })).toBeVisible();
  await expect(hammer.getByRole('link', { name: 'Mild Queso' })).toBeVisible();
  const more = section.locator('summary').filter({ hasText: 'in Containers' });
  await more.press('Enter');
  await expect(more).toHaveAccessibleName('Show fewer in Containers');
  await more.press('Space');
  await expect(more).toHaveAccessibleName(/Show \d+ more in Containers/);
  await section.getByRole('link', { name: 'Queso pump calculator' }).click();
  await expect(page).toHaveURL(/queso-pump-calculator/);
});

test('tradable potion bait gives hunters without a potion a route to price history', async ({ page }) => {
  await page.goto('/items/super-brie-cheese');
  const obtain = page
    .locator('section')
    .filter({ has: page.locator('#obtain') })
    .last();
  await expect(obtain.locator('p').first()).toContainText('Check the Marketplace');
  await expect(obtain).toContainText(/Use 1 Epic Cheese Potion.*150 gold for 15 \(10 gold per piece\)/);
  await obtain.getByRole('link', { name: 'Price history' }).click();
  await expect(page.locator('#marketplace')).toBeInViewport();
  await page.goto('/items/gouda-cheese');
  await expect(page.getByText(/No potion\?/)).toHaveCount(0);
});

test('equipment offers a setup link that selects the item', async ({ page }) => {
  await page.goto('/items/stone-base');
  const gear = page.locator('main header');
  await expect(gear.locator('a[href="/best-setup"]')).toHaveCount(0);
  await gear.getByRole('link', { name: 'Try it in the catch rate estimator' }).click();
  await expect(page.getByRole('combobox', { name: 'Base', exact: true })).toHaveValue('Stone Base');
});

test('shared recipe and brew requirements appear once and different ranks stay beside their rows', async ({ page }) => {
  await page.goto('/items/ancient-cheese');
  const recipes = page.getByRole('heading', { name: 'Crafting recipes' }).locator('..');
  await expect(recipes.getByRole('link', { name: "Keeper's Assistant Mouse" })).toHaveCount(1);
  const conversions = page.getByRole('heading', { name: 'Potion conversions' }).first().locator('..');
  await expect(conversions.getByText('Hero and up').first()).toBeVisible();
  await page.goto('/items/brie-cheese');
  await conversions.locator('summary').click();
  await expect(conversions.getByText('Novice and up')).toHaveCount(1);
  await expect(conversions.getByRole('listitem')).toHaveCount(6);
});

test('common bait keeps every hunting location behind one keyboard toggle', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/items/brie-cheese');
  const locations = page.locator('main header details');
  const links = locations.locator('a');
  const summary = locations.locator('summary');
  await expect(summary).toHaveText(`Catch rates in ${await links.count()} locations`);
  await expect(links.first()).toBeHidden();
  await summary.press('Enter');
  await locations.getByRole('link', { name: 'Town of Gnawnia', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Location', exact: true })).toHaveValue('Town of Gnawnia');
  await expect(page.getByRole('combobox', { name: 'Cheese', exact: true })).toHaveValue('Brie Cheese');
});

test('a phone shows the attraction share and target link together', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  for (const item of ['brie-cheese', 'cherry-trinket']) {
    await page.goto('/items/' + item);
    const table = page.locator('#attracted').locator('..').getByRole('table');
    await expect(table.getByRole('columnheader', { name: 'Share of attractions' })).toBeVisible();
    expect(await table.evaluate((el) => el.scrollWidth <= el.parentElement!.clientWidth)).toBe(true);
    await expect(table.getByRole('link', { name: /^Catch rate for / }).first()).toHaveAttribute(
      'href',
      /[?&]target=.+/,
    );
  }
});

test('guide links are visible on short lists and longer lists link every relevant section', async ({ page }) => {
  await page.goto('/items/bland-queso-cheese');
  const guides = page.locator('section:has(> #guides)');
  await expect(guides.locator('summary')).toHaveCount(0);
  await expect(guides.locator('a[href="/guides/queso-canyon"]')).toBeVisible();

  await page.goto('/items/clockwork-base');
  await expect(guides.locator('a[href="/guides/trap-progression"]')).toBeVisible();
  await guides.locator('summary').click();
  await expect(guides.locator('a[href="/guides/rift-progression#bases"]')).toBeVisible();
});
