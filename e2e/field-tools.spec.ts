import { test, expect } from './fixtures';
import { readFile } from 'node:fs/promises';

const url =
  '/catch-rate-estimator?location=fort_rox&stage=Midnight&cheese=crescent_cheese&weapon=dark_magic_mirror_weapon&base=clockwork_base';
const setup = {
  location: 'fort_rox',
  stage: 'Midnight',
  cheese: 'crescent_cheese',
  weapon: 'dark_magic_mirror_weapon',
  base: 'clockwork_base',
  charm: '',
  goldenShield: true,
};
test('a named setup survives a visit to a regional planner and opens from search', async ({ page }) => {
  await page.goto(url + '&bonuses=chrome,magic&dragons_might=1&gs=0');
  await page.getByRole('button', { name: 'Save setup', exact: true }).click();
  await page.getByLabel('Setup name').fill('Midnight run');
  await page.getByLabel('Setup name').press('Enter');
  await expect(page.getByText('Saved on this device')).toBeVisible();
  await page.goto('/fort-rox-calculator');
  await page.getByLabel('Load saved gear').fill('Midnight');
  await page.getByRole('option', { name: /Midnight run/ }).click();
  await expect(page.getByRole('combobox', { name: /Shadow weapon/ })).toHaveValue(/Dark Magic/);
  const toggles = page.getByRole('form', { name: 'Fort Rox calculator' }).getByRole('checkbox');
  await expect(toggles.first()).toHaveAccessibleName('Lucky Golden Shield (LGS)');
  await expect(toggles.first()).not.toBeChecked();
  await page.getByText(/More auras and codexes/).click();
  await expect(page.getByRole('checkbox', { name: 'Chrome', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Dragon’s Might' })).toBeChecked();
  await page
    .getByText(/Codex of Valour/)
    .first()
    .click();
  await expect(page.getByRole('checkbox', { name: 'Magic Page' })).toBeChecked();
  // Fort Rox takes no Rift traps, so the Riftstalker Codex isn't offered.
  await expect(page.getByRole('checkbox', { name: 'Riftstalker Codex' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Select all codexes and pages' }).click();
  await expect(page.getByRole('checkbox', { name: 'Lucky Codex' })).toBeChecked();
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText(/More auras and codexes/).click();
  await expect(page.getByRole('checkbox', { name: 'Lucky Codex' })).toBeChecked();
  await page.keyboard.press('ControlOrMeta+k');
  await page
    .getByRole('dialog')
    .getByRole('option', { name: /Midnight run/ })
    .click();
  await expect(page).toHaveURL(/catch-rate-estimator\?/);
  await expect(page.getByRole('combobox', { name: 'Base', exact: true })).toHaveValue('Clockwork Base');
});
test('the comparison restores the pinned equipment and exports per-mouse changes', async ({ page }) => {
  await page.goto(url);
  await page.getByRole('button', { name: 'Pin for comparison' }).click();
  await expect(page.getByText('Pinned. Change the gear to compare.')).toBeVisible();
  const base = page.getByRole('combobox', { name: 'Base', exact: true });
  await base.fill('Minotaur');
  await page.getByRole('option', { name: /Minotaur Base/ }).click();
  await expect(page.getByText(/vs. pinned/)).toContainText('+1.37');
  await page.getByRole('button', { name: 'What more luck gets me' }).click();
  await expect(page.getByText(/Next minluck at 60/)).toBeVisible();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  const csv = await readFile(await (await download).path(), 'utf8');
  expect(csv).toContain('Catch rate change (percentage points)');
  expect(csv).toContain('Alpha Weremouse');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Restore pinned setup' }).click();
  await expect(base).toHaveValue('Clockwork Base');
});
test('compact view and recent pages work together', async ({ page }) => {
  await page.goto('/reference/cheese');
  await page.getByRole('contentinfo').getByRole('button', { name: 'Display settings' }).click();
  await page.getByLabel('Compact view').check();
  await page.goto('/guides');
  await expect(page.locator('[data-compact=true]')).toHaveCount(1);
  await page.goto('/reference/glossary');
  await page.getByRole('searchbox').fill('ssdb');
  await expect(page.getByText('Signature Series Denture Base', { exact: true })).toBeVisible();
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.getByRole('option', { name: 'Cheese guide' })).toBeVisible();
  await expect(page.getByRole('option', { name: 'Guides', exact: true })).toBeVisible();
});

test('Share is on tools and browsers, with Discord and CSV only where there are results', async ({ page }) => {
  await page.goto('/mice?weakto=rift');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download CSV' })).toHaveCount(0);
  await page.goto('/fort-rox-calculator');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Download CSV' })).toBeVisible();
  await page.goto('/guides');
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Favorite/ })).toHaveCount(0);
});
test('a shared plan survives fresh storage and a malformed plan falls back', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/queso-pump-calculator');
  await page.getByLabel('Pump level').selectOption('6');
  await page.getByRole('button', { name: /Use level/ }).click();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText('Link copied')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain('plan=');
  await page.evaluate(() => localStorage.clear());
  await page.goto(link);
  await expect(page.getByLabel('Pump level')).toHaveValue('6');
  await page.goto('/queso-pump-calculator?plan=bad');
  await expect(page.getByLabel('Pump level')).toHaveValue('1');
});
test('Best Setup imports a camp without adding owned gear to the link', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/best-setup');
  await page.getByText('Import from MouseHunt Improved').click();
  await page.getByLabel('Camp export').fill(
    JSON.stringify({
      format: 'mouse.rip/camp/1',
      setup,
      owned: { weapons: [setup.weapon], bases: [setup.base], charms: [] },
    }),
  );
  await page.getByRole('button', { name: 'Import and replace items' }).click();
  await expect(page.getByRole('radio', { name: 'Only mine' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#results')).toContainText('Clockwork Base');
  await expect(page).toHaveURL(/location=fort_rox/);
  expect(page.url()).not.toContain('own_');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  const csv = await readFile(await (await download).path(), 'utf8');
  expect(csv).toContain('"Rank","Weapon","Base","Charm"');
  expect(csv).toContain('"Dark Magic Mirrors Trap","Clockwork Base"');
  await page.getByRole('button', { name: 'Copy for Discord' }).click();
  await expect(page.getByText('Results copied')).toBeVisible();
  const message = await page.evaluate(() => navigator.clipboard.readText());
  expect(message).toContain('Fort Rox');
  expect(message).toContain('Dark Magic Mirrors Trap + Clockwork Base');
  expect(message).not.toContain('own_');
});
test('the recipe link opens the right variant and rounds up', async ({ page }) => {
  await page.goto('/reference/crafting?item=ancient_cheese_6_pieces');
  await expect(page.getByRole('button', { name: 'Ancient Cheese (6 pieces)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('1 recipe', { exact: true })).toBeVisible();
  await page.getByLabel('Quantity needed').fill('100');
  await expect(page.getByText('17 batches make 102.')).toBeVisible();
});

test('item icons retry the transparent original when the generated file is missing', async ({ page }) => {
  const file = '/images/items/large/library-mice-research-quest-item.png';
  await page.route('**/images/items/icons/large/library-mice-research-quest-item.webp', (route) =>
    route.fulfill({ contentType: 'image/png', body: 'corrupt image' }),
  );
  await page.goto('/items/library-research-assignment-convertible');
  const icon = page.locator(`main img[src$="${file}"]`).first();
  await expect(icon).toHaveAttribute('src', 'https://i.mouse.rip' + file);
  await expect(icon).toBeVisible();
});

test('equipment portraits use the game cutout without a white tile', async ({ page }) => {
  await page.goto('/items/acronym-weapon');
  const portrait = page.locator('main img[data-item-art]');
  await expect(portrait).toHaveAttribute('src', /\/images\/items\/icons\/trap\/acronym-weapon\.webp$/);
  await expect(portrait).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('trap art retries with the same item’s thumbnail when the large PNG fails', async ({ page }) => {
  await page.route('**/images/items/icons/large/wooden-base.webp', (route) =>
    route.fulfill({ contentType: 'image/webp', body: 'corrupt image' }),
  );
  await page.route('**/images/items/large/wooden-base.png', (route) =>
    route.fulfill({ contentType: 'image/png', body: 'corrupt image' }),
  );
  await page.goto('/reference/trap-progression');
  const image = page.locator('main li > img[src$="/thumbnail/wooden-base.png"]');
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test('Fort Rox can set all cheese, override individual phases and reuse that plan', async ({ page }) => {
  await page.goto('/fort-rox-calculator', { waitUntil: 'networkidle' });
  const cheese = page.getByRole('combobox', { name: 'Cheese', exact: true });
  const phase = page.getByLabel('Midnight cheese');
  await expect(phase).toBeHidden();
  await cheese.selectOption({ label: 'Moon Cheese' });
  await page.getByText('Change by phase').click();
  await expect(phase).toHaveValue('moon_cheese');
  await phase.selectOption({ label: 'Gouda' });
  await expect(cheese).toHaveValue('');
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('Change by phase').click();
  await expect(phase).toHaveValue('gouda_cheese');
  await expect(page.getByLabel('Twilight cheese')).toHaveValue('moon_cheese');
  await page.getByText(/Upgrade order/).click();
  await expect(page.getByRole('button', { name: 'Add Moat' })).toBeVisible();
});

test('potion and pack sources link both ways and keep reported rates separate', async ({ page }) => {
  await page.goto('/items/ancient-cheese-potion');
  const uses = page.getByRole('heading', { name: 'Potion conversions' }).locator('..');
  await expect(uses).toContainText('800 gold');
  await uses.getByRole('link', { name: 'Ancient Cheese', exact: true }).first().click();
  await expect(page.locator('main').getByRole('link', { name: 'Ancient Potion', exact: true }).first()).toBeVisible();
  await page.goto('/items/draconic-depths-multi-cheese-pack-convertible');
  const pack = page.locator('section').filter({ has: page.locator('#contents') });
  await expect(pack).toContainText('Quantities from the in-game listing');
  await pack
    .getByRole('link', { name: /Icy Isabirra Cheese/ })
    .first()
    .click();
  await expect(page.getByRole('link', { name: /Multi Cheese Mega Pack/ }).first()).toBeVisible();
  await page.goto('/items/cerulean-skyport-gift-basket-convertible');
  await expect(page.getByRole('heading', { name: 'MouseHunt Store' })).toBeVisible();
});

test('seasonal and alternate hunting spots explain why they are missing from travel', async ({ page }) => {
  await page.goto('/best-setup?location=twisted_garden');
  await expect(
    page.getByRole('form', { name: 'What to search' }).getByRole('link', { name: 'Living Garden' }),
  ).toHaveAttribute('href', '/locations/living-garden');
  await page.goto('/catch-rate-estimator?location=halloween_event_location');
  await expect(page.getByText(/Gloomy Greenwood is an event location/)).toBeVisible();
  await page.goto('/items/gouda-string-cheese');
  await expect(page.getByText(/No verified source for this cheese/)).toBeVisible();
  await page.goto('/items/broken-steam-laser-mk-ii-weapon');
  await expect(page.getByText(/Catch Icewing with the Steam Laser/)).toBeVisible();
});

test('using an ingredient as is keeps the recipe and updates the totals', async ({ page }) => {
  await page.goto('/reference/crafting?item=essence_e_recipe');
  const plan = page.locator('#recipe-detail');
  await expect(plan.getByRole('heading', { name: 'Ingredients needed' })).toBeVisible();
  const list = plan.locator('ul').first();
  await expect(list).toContainText('Aleth Essence');
  await expect(list).toContainText('× 81');
  await expect(list).toContainText('× 40');
  await plan.getByRole('button', { name: 'Use as is (Cynd Essence)' }).click();
  await expect(plan.getByRole('heading', { name: 'Est Essence' })).toBeVisible();
  await expect(list).toContainText('Cynd Essence');
  await expect(list).toContainText('× 9');
  await expect(list).toContainText('× 4');
  await expect(list).not.toContainText('Aleth Essence');
  await plan.getByRole('button', { name: 'Craft it (Cynd Essence)' }).click();
  await list.getByRole('link', { name: 'Hunting drops' }).click();
  await expect(page).toHaveURL(/#obtain$/);
  await expect(page.locator('#obtain')).toBeVisible();
});

test('availability can be shared, combined with item type and cleared', async ({ page }) => {
  await page.goto('/items?type=base&availability=limited');
  const availability = page.getByRole('combobox', { name: 'Availability' });
  await expect(availability).toHaveValue('limited');
  await expect(page.getByRole('link', { name: 'Queso Cannonstorm Base', exact: true })).toBeVisible();
  await availability.selectOption('permanent');
  await expect(page.getByRole('link', { name: 'Queso Cannonstorm Base', exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(/availability=permanent/);
  await page.reload();
  await expect(availability).toHaveValue('permanent');
  await availability.selectOption('');
  await expect(page).not.toHaveURL(/availability=/);
  await expect(page).toHaveURL(/type=base/);
});

test('past hunt samples link to the mouse and keep the year visible', async ({ page }) => {
  await page.goto('/items/drilling-dorblu-cheese');
  const history = page
    .locator('section')
    .filter({ has: page.locator('#past-hunts') })
    .last();
  await expect(history).toContainText('Iceberg, 2026');
  await expect(history.getByRole('link', { name: 'Lord Splodington' })).toBeVisible();
});

test('follow a location to a target and back to the adventure book on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/locations/nerg-plains');
  await page
    .getByRole('link', { name: /Defeat the Tribe Chieftains/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/items\/catch-chieftains-adv$/);
  await expect(page.getByRole('link', { name: 'Nerg Chieftain Mouse' })).toHaveAttribute(
    'href',
    '/mice/nerg-chieftain',
  );
  await expect(page.getByRole('link', { name: 'Nerg Plains', exact: true })).toHaveAttribute(
    'href',
    '/locations/nerg-plains',
  );
  await page.getByRole('link', { name: 'Adventures at this rank' }).click();
  await expect(page).toHaveURL(/\/items\/type\/adventure#legendary$/);
  await expect(page.locator('#legendary')).toBeInViewport();
  await expect(page.locator('#past-adventures')).toHaveText('Past adventures');
  await page.goto('/items/catch-xmas-2016-boss-adv');
  await expect(page.getByRole('link', { name: 'Past adventure (2016)' })).toHaveAttribute(
    'href',
    '/items/type/adventure#past-adventures',
  );
});

test('title achievements select the right target in the rank calculator', async ({ page }) => {
  await page.goto('/items/legendary-achievement');
  await expect(page.getByText('303,188 total wisdom')).toBeVisible();
  await page.getByRole('link', { name: 'Calculate hunts to Legendary' }).click();
  await expect(page.getByRole('heading', { name: 'Wisdom needed for Legendary' })).toBeVisible();
});

test('historical gift contents are distinct from measured rewards', async ({ page }) => {
  await page.goto('/items/fancy-birthday-gift-convertible');
  await expect(page.getByText(/The odds are unknown/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Birthday Cake Base', exact: true }).first()).toHaveAttribute(
    'href',
    '/items/birthday-cake-base',
  );
  await page.locator('a[href="/items/birthday-gift-convertible"]').first().click();
  await expect(page.getByText(/has no record of the contents yet/)).toBeVisible();
});

test('long adventure ranks fit beside their links on desktop and above them on phones', async ({ page }) => {
  await page.goto('/items/type/adventure');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 1024, 1156, 1400]) {
    await page.setViewportSize({ width, height: 850 });
    const overlaps = await page.locator('main section h2[id] a[href^="/titles#"]').evaluateAll((links) =>
      links
        .filter((link) => {
          const rank = link.getBoundingClientRect();
          const entries = link.closest('section')!.querySelector('ul')!.getBoundingClientRect();
          return (rank.right > entries.left && rank.bottom > entries.top) || link.scrollWidth > link.clientWidth + 1;
        })
        .map((link) => link.textContent),
    );
    expect(overlaps, 'rank label at ' + width).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('trap effects support location search and returning to the full list', async ({ page }) => {
  await page.goto('/trap-special-effects', { waitUntil: 'networkidle' });
  const field = page.getByRole('combobox', { name: 'Location' });
  await field.fill('fort rox');
  const option = page.getByRole('option', { name: 'Fort Rox' });
  await expect(option.locator('img')).toBeVisible();
  await field.press('Enter');
  await expect(page).toHaveURL(/location=fort-rox/);
  await expect(page.getByRole('heading', { name: 'Fort Rox', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Show all locations', exact: true }).click();
  await expect(field).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'By region' })).toBeVisible();
});

test('trap progression filters by rank and equipment and shows stat icons', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/reference/trap-progression');
  const rank = page.getByRole('combobox', { name: 'Filter by ranks' });
  await rank.fill('nov');
  const novice = page.getByRole('option', { name: 'Novice' });
  await expect(novice.locator('img')).toBeVisible();
  await novice.click();
  await page.getByRole('combobox', { name: 'Filter by equipment' }).fill('bases');
  await page.getByRole('option', { name: 'Bases' }).click();
  const base = page.locator('main li').filter({ has: page.getByRole('link', { name: 'Wooden Base', exact: true }) });
  await expect(base.locator('img[src$="/stats/power.png"]')).toBeVisible();
  await expect(base.locator('img[src$="/stats/luck.png"]')).toBeVisible();
  await expect(base).toContainText('35 power');
  await page.getByRole('button', { name: 'Clear filter by ranks' }).click();
  await expect(rank).toHaveValue('');
});

test('trap progression compares unlocked ranks, sorts numeric stats and resets to common gear', async ({ page }) => {
  await page.goto('/reference/trap-progression', { waitUntil: 'networkidle' });
  await expect(
    page.getByRole('navigation', { name: 'Main', exact: true }).getByRole('link', { name: 'Tools' }),
  ).toHaveAttribute('aria-current', 'location');
  const rank = page.getByLabel('Filter by ranks', { exact: true });
  await rank.fill('Recruit');
  await page.getByRole('option', { name: 'Recruit', exact: true }).click();
  const wooden = page.getByRole('link', { name: 'Wooden Base', exact: true });
  await expect(wooden).toBeVisible();
  await page.getByLabel('Available at my rank').uncheck();
  await expect(wooden).toHaveCount(0);
  await page.getByLabel('Available at my rank').check();
  const cards = page.getByRole('region', { name: 'weapons and bases' }).locator('li > div');
  for (const stat of ['power', 'luck']) {
    await page.getByLabel('Sort by').selectOption(stat);
    const values = (await cards.allTextContents()).map((text) =>
      Number(text.match(new RegExp('([0-9,]+) ' + stat))?.[1].replaceAll(',', '')),
    );
    expect(values.length).toBeGreaterThan(1);
    expect(values).toEqual([...values].sort((a, b) => b - a));
  }
  const search = page.getByLabel('Search weapons and bases');
  await search.fill('Nannybot');
  await expect(page.getByText(/No matches/)).toBeVisible();
  await page.getByRole('button', { name: /Show .* limited edition/ }).click();
  await expect(page.getByLabel('Include limited editions')).toBeChecked();
  await expect(search).toHaveValue('Nannybot');
  await expect(page.getByRole('link', { name: 'Nannybot', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(search).toBeFocused();
  await expect(rank).toHaveValue('');
  await expect(page.getByLabel('Include limited editions')).not.toBeChecked();
  await expect(page.getByLabel('Sort by')).toHaveValue('rank');
});
