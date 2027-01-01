import { expect, picked, test } from './fixtures';

const FORT_ROX = '/best-setup?location=fort_rox&stage=Midnight&cheese=crescent_cheese';

test('ranks every weapon and base for a location', async ({ page }) => {
  await page.goto(FORT_ROX);
  await expect(page.getByText(/Ranked by catches per hunt/)).toBeVisible();
  const first = page.locator('#results ol > li').first();
  await expect(first).toContainText(/Shadow.*power/);
  // Each result opens in the estimator with its setup filled in.
  await first.getByRole('link', { name: 'See each mouse' }).click();
  await expect(page).toHaveURL(/\/catch-rate-estimator\?.*weapon=/);
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
});

test('aims for one mouse', async ({ page }) => {
  await page.goto(FORT_ROX);
  await page.getByRole('radio', { name: /One mouse/ }).click();
  await page.getByRole('combobox', { name: 'Mouse', exact: true }).fill('nightmanc');
  const mouse = page.getByRole('option', { name: 'Nightmancer Mouse' });
  await expect(mouse.locator('img')).toBeVisible();
  await mouse.click();
  await picked(page);
  await expect(page.getByText(/Ranked by chance to catch the Nightmancer Mouse per hunt/)).toBeVisible();
  await expect(page).toHaveURL(/target=nightmancer/);
});

test('items sent in a link are searched, saved, and taken out of the address', async ({ page }) => {
  await page.goto(`${FORT_ROX}&own_weapons=dark_magic_mirror_weapon,acronym_weapon&own_bases=rift_base`);
  await expect(page.getByText(/Searching your 2 weapons, 1 base, and 0 charms/)).toBeVisible();
  await expect(page.locator('#results ol > li')).toHaveCount(2);
  await expect(page).not.toHaveURL(/own_weapons/);
  // Still there on the next visit.
  await page.goto(FORT_ROX);
  await expect(page.locator('#results ol > li')).toHaveCount(2);
});

test('Camp gear stays out of requests and can be undone after the fragment is cleared', async ({ page }) => {
  await page.goto(FORT_ROX + '&own_weapons=acronym_weapon&own_bases=rift_base');
  await expect(page.getByText(/Searching your 1 weapon, 1 base,/)).toBeVisible();
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto(
    FORT_ROX +
      '&gs=0#own_weapons=dark_magic_mirror_weapon%2Cacronym_weapon&own_bases=rift_base&own_charms=power_trinket',
  );
  await expect(page.getByText(/Searching your 2 weapons, 1 base, and 1 charm/)).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Golden Shield' })).not.toBeChecked();
  await expect(page).not.toHaveURL(/own_|#/);
  expect(requests.some((url) => url.includes('own_weapons'))).toBe(false);
  await page.getByRole('button', { name: 'Use my saved items instead' }).click();
  await expect(page.getByText(/Searching your 1 weapon, 1 base,/)).toBeVisible();
});

test('ticking items narrows the search', async ({ page }) => {
  await page.goto(FORT_ROX);
  await page.getByRole('radio', { name: 'Only mine' }).click();
  // Exact, so the screen-reader status line that says the same thing with a full stop isn't matched too.
  await expect(page.getByText('No weapons or bases to try', { exact: true })).toBeVisible();
  await page.getByLabel('Find weapons').fill('Dark Magic');
  await page.getByRole('button', { name: 'Tick all shown', exact: true }).click();
  await page.getByRole('button', { name: /^Bases/ }).click();
  await page.getByLabel('Find bases').fill('Rift Base');
  await page.getByRole('checkbox', { name: 'Rift Base', exact: true }).check();
  await expect(page.locator('#results ol > li').first()).toContainText('Dark Magic Mirrors');
  await expect(page.locator('#results ol > li').first()).toContainText('Rift Base');
});

test('looking at every item and coming back keeps the ticked items', async ({ page }) => {
  await page.goto(FORT_ROX);
  await page.getByRole('radio', { name: 'Only mine' }).click();
  await page.getByLabel('Find weapons').fill('Dark Magic');
  await page.getByRole('button', { name: 'Tick all shown', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Weapons 2' })).toBeVisible();

  await page.getByRole('radio', { name: 'Every item' }).click();
  await expect(page.getByText(/Searching every weapon and base in the game/)).toBeVisible();
  await page.getByRole('radio', { name: 'Only mine' }).click();
  await expect(page.getByRole('button', { name: 'Weapons 2' })).toBeVisible();

  // The list, and the choice to search every item, are both there on the next visit.
  await page.getByRole('radio', { name: 'Every item' }).click();
  await page.goto(FORT_ROX);
  await expect(page.getByRole('radio', { name: 'Every item' })).toBeChecked();
  await page.getByRole('radio', { name: 'Only mine' }).click();
  await expect(page.getByRole('button', { name: 'Weapons 2' })).toBeVisible();
});

test('clearing every tick at once can be undone', async ({ page }) => {
  await page.goto(`${FORT_ROX}&own_weapons=dark_magic_mirror_weapon,acronym_weapon&own_bases=rift_base`);
  await expect(page.getByText(/Searching your 2 weapons, 1 base,/)).toBeVisible();
  await page.getByRole('button', { name: 'Edit my items' }).click();
  await page.getByRole('button', { name: 'Untick all', exact: true }).click();
  await expect(page.getByText('Tick the weapons and bases you own, or paste a list.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByText(/Searching your 2 weapons, 1 base,/)).toBeVisible();
});

test('a list from a link can be swapped back for the saved one', async ({ page }) => {
  await page.goto(`${FORT_ROX}&own_weapons=dark_magic_mirror_weapon,acronym_weapon&own_bases=rift_base`);
  await expect(page.getByText(/Searching your 2 weapons, 1 base,/)).toBeVisible();
  // Someone else's link, with a different list in it.
  await page.goto(`${FORT_ROX}&own_weapons=acronym_weapon&own_bases=rift_base`);
  await expect(page.getByText(/Searching your 1 weapon, 1 base,.*These came from the link you opened/)).toBeVisible();
  await page.getByRole('button', { name: 'Use my saved items instead' }).click();
  await expect(page.getByText(/Searching your 2 weapons, 1 base,/)).toBeVisible();
  // A link with the parameters but no items in them changes nothing.
  await page.goto(`${FORT_ROX}&own_weapons=&own_bases=`);
  await expect(page.getByText(/Searching your 2 weapons, 1 base,/)).toBeVisible();
  await expect(page).not.toHaveURL(/own_weapons/);
});

test('a link that only names a location keeps the charm, shield and bonuses', async ({ page }) => {
  await page.goto(`${FORT_ROX}&gs=0&bonus_luck=5&charm=ultimate_ancient_trinket`);
  await expect(page.getByRole('checkbox', { name: 'Golden Shield' })).not.toBeChecked();
  // What a location page's "Best setup here" opens.
  await page.goto('/best-setup?location=meadow');
  await expect(page.getByLabel('Location')).toHaveValue('Meadow');
  await expect(page.getByRole('checkbox', { name: 'Golden Shield' })).not.toBeChecked();
  await page.getByText(/^Other bonuses/).click();
  await expect(page.getByLabel('Luck', { exact: true })).toHaveValue('5');
  await expect(page.getByRole('combobox', { name: 'Charm' })).toHaveValue('Ultimate Ancient Charm');
});

test('setups that tie at the top say so', async ({ page }) => {
  await page.goto('/best-setup?location=meadow&cheese=cheddar_cheese');
  await expect(page.getByText(/(All listed setups|The top \d+) tie\./)).toBeVisible();
  await expect(page.locator('#results ol > li').nth(1).getByText('1', { exact: true })).toBeVisible();
});

test('the choices work with the arrow keys, as radios do', async ({ page }) => {
  await page.goto(FORT_ROX);
  await page.getByRole('radio', { name: /Most catches/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: /One mouse/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: /One mouse/ })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('radio', { name: /Most catches/ })).toBeChecked();
});

test('on a phone a sample opens its rankings and Edit setup takes you back to the form', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/best-setup');
  await page.getByRole('button', { name: /Fort Rox.*Crescent/ }).click();
  const edit = page.getByRole('link', { name: 'Edit setup' });
  await expect(edit).toBeInViewport();
  await expect(page.locator('#results ol > li').first()).toBeInViewport();
  await edit.click();
  await expect(page.getByLabel('Location')).toBeInViewport();
  await expect(page.getByLabel('Location')).toHaveValue('Fort Rox');
});

test('compare only owned charms and use one on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(
    FORT_ROX +
      '&own_weapons=dark_magic_mirror_weapon&own_bases=clockwork_base&own_charms=power_trinket,luck_trinket&try_charms=1',
  );
  const first = page.locator('#results ol > li').first();
  await first.getByRole('button', { name: 'Compare charms' }).click();
  await expect(first.locator('ul > li')).toHaveCount(3);
  await expect(first.getByRole('button', { name: 'No charm' })).toBeVisible();
  await expect(first.getByText('Changes are in percentage points.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await first.getByRole('button', { name: 'Luck Charm', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Charm' })).toHaveValue('Luck Charm');
  await expect(page).toHaveURL(/best-setup.*charm=luck_trinket/);
});

test('preview pasted gear, merge, undo and keep only the chosen setup in a share link', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(FORT_ROX);
  const paste = page.getByText('Import gear', { exact: true });
  await paste.click();
  const names = page.getByLabel('Gear list', { exact: true });
  await names.fill('1. DMM\n2) Clockwork Base\n3. Power Charm\n4. Not a trap');
  await expect(page.getByText('3 new items. Skipped Not a trap.')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Every item' })).toBeChecked();
  const add = page.getByRole('button', { name: 'Add to my items' });
  await add.click();
  await expect(page.locator('#results ol > li')).toHaveCount(1);
  await paste.click();
  await names.fill('Rift Base, Clockwork Base');
  await add.click();
  await expect(page.locator('#results ol > li')).toHaveCount(2);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('#results ol > li')).toHaveCount(1);
  await page.reload();
  await expect(page.getByText(/Searching your 1 weapon, 1 base, and 1 charm/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const href = await page
    .locator('#results ol > li')
    .first()
    .getByRole('link', { name: 'See each mouse' })
    .getAttribute('href');
  const url = new URL(href ?? '', page.url());
  expect(url.pathname).toBe('/catch-rate-estimator');
  expect(url.searchParams.get('weapon')).toBe('dark_magic_mirror_weapon');
  expect(url.searchParams.get('base')).toBe('clockwork_base');
  expect(url.search).not.toMatch(/own_|power_trinket/);
});

test('reuses an estimate, with optional gear and editable auras and codexes', async ({ page }) => {
  await page.goto(
    '/catch-rate-estimator?location=fort_rox&stage=Midnight&cheese=crescent_cheese&weapon=dark_magic_mirror_weapon&base=clockwork_base&bonuses=chrome,sugar&gs=0',
  );
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Sugar Rush' })).toHaveCount(0);
  await page.goto('/best-setup');
  await page.getByLabel('Copy location and cheese from a saved setup').fill('fort');
  await page.getByRole('option', { name: 'Last estimate (Fort Rox)' }).click();
  await picked(page);
  await expect(page.getByLabel('Stage')).toHaveValue('Midnight');
  await expect(page.getByLabel('Cheese', { exact: true })).toHaveValue('Crescent Cheese');
  await expect(page.getByRole('checkbox', { name: 'Chrome', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Sugar Rush' })).toHaveCount(0);
  const shield = page.getByRole('group', { name: 'Auras' }).getByRole('checkbox').first();
  await expect(shield).toHaveAccessibleName('Lucky Golden Shield (LGS)');
  await expect(shield).not.toBeChecked();
  await shield.check();
  await page.getByRole('checkbox', { name: 'Lucky Codex' }).check();
  await page.getByText('Import gear', { exact: true }).click();
  await page.getByLabel('Include gear from the estimator').check();
  await page.getByRole('button', { name: 'Add to my items' }).click();
  await expect(page.locator('#results ol > li')).toHaveCount(1);
  const link = page.getByRole('link', { name: 'See each mouse' });
  await expect(link).toHaveAttribute('href', /bonuses=chrome%2Clucky/);
  await expect(link).not.toHaveAttribute('href', /gs=0/);
});

test('best per power type works with every item or only mine', async ({ page }) => {
  await page.goto(FORT_ROX + '&own_weapons=dark_magic_mirror_weapon&own_bases=clockwork_base');
  const rows = page.locator('#results ol > li');
  await expect(rows).toHaveCount(1);
  await page.getByRole('radio', { name: 'Every item' }).click();
  const best = page.getByRole('checkbox', { name: 'Show only the best setup for each power type' });
  await best.check();
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Infinite Dark Magic Mirrors Trap');
  await expect(rows.last()).toContainText('Chrome Circlet of Pursuing Trap');
  await expect(page).toHaveURL(/bis=1/);
  await page.reload();
  await expect(best).toBeChecked();
  await expect(rows).toHaveCount(2);
  await page.getByRole('radio', { name: 'Only mine' }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Clockwork Base');
  await expect(page).toHaveURL(/bis=1/);
  await best.uncheck();
  await expect(page).not.toHaveURL(/bis=1/);
  await page.getByRole('button', { name: 'Select all codexes and pages' }).click();
  await expect(page.getByRole('checkbox', { name: 'Riftstalker Codex' })).toBeChecked();
  await expect(page).toHaveURL(/bonuses=.*magic/);
  await page.getByRole('button', { name: 'Clear all codexes and pages' }).click();
  await expect(page).not.toHaveURL(/bonuses=|codex=/);
});

test('estimator picks the top pair, a particular power type or an individual slot', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(FORT_ROX.replace('/best-setup', '/catch-rate-estimator') + '&charm=power_trinket&bonuses=chrome');
  const weapon = page.getByRole('combobox', { name: 'Weapon', exact: true });
  const base = page.getByRole('combobox', { name: 'Base', exact: true });
  const menu = page.getByRole('button', { name: 'More best gear options' });
  await page.getByRole('button', { name: 'Use the best weapon and base', exact: true }).click();
  await expect(page.getByText('Changed to the best weapon and base for catch rate.')).toBeVisible();
  await expect(weapon).toHaveValue('Infinite Dark Magic Mirrors Trap');
  await expect(base).toHaveValue('Signature Series Denture Base');
  await expect(page.getByRole('combobox', { name: 'Charm', exact: true })).toHaveValue('Power Charm');
  await expect(page.getByRole('checkbox', { name: 'Chrome', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(weapon).toHaveValue('');
  await expect(base).toHaveValue('');
  await menu.click();
  await page.getByRole('button', { name: /Arcane.*%/ }).click();
  await expect(weapon).toHaveValue('Chrome Circlet of Pursuing Trap');
  await page.getByRole('button', { name: 'Select all codexes and pages' }).click();
  await expect(page.getByRole('checkbox', { name: 'Noble Page' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Noble Page' })).toBeChecked();
  await page.getByRole('button', { name: 'Clear all codexes and pages' }).click();
  await expect(page.getByRole('checkbox', { name: 'Chrome', exact: true })).toBeChecked();
  const fixedBase = await base.inputValue();
  await menu.click();
  await page.getByRole('button', { name: 'Best weapon', exact: true }).click();
  await expect(weapon).toHaveValue('Infinite Dark Magic Mirrors Trap');
  await expect(base).toHaveValue(fixedBase);
  await menu.click();
  await page.getByRole('button', { name: 'Best charm', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Charm', exact: true })).not.toHaveValue('Power Charm');
  await expect(page).toHaveURL(/weapon=infinite_dark_magic_mirror_weapon/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('ranking by catch rate leads each row with it, and the link brings the goal back', async ({ page }) => {
  await page.goto(FORT_ROX);
  await expect(page.getByText(/Ranked by catches per hunt/)).toBeVisible();
  await page.getByRole('radio', { name: 'Highest catch rate' }).click();
  await expect(
    page.getByText(/Ranked by catch rate, the share of the mice you attract that you catch\./),
  ).toBeVisible();
  await expect(page).toHaveURL(/aim=catchRate/);
  const first = page.locator('#results ol > li').first();
  await expect(first).toContainText(/[\d.]+%\s*catch rate\s*[\d.]+% catches per hunt/);
  await first.getByRole('button', { name: 'Compare charms' }).click();
  await expect(first.getByText('Catch rate', { exact: true })).toBeVisible();

  const shared = page.url();
  await page.goto('about:blank');
  await page.goto(shared);
  await expect(page.getByRole('radio', { name: 'Highest catch rate' })).toBeChecked();
  await expect(page.getByText(/Ranked by catch rate/)).toBeVisible();
  await expect(page.locator('#results ol > li').first()).toContainText(/[\d.]+%\s*catch rate/);
});

test('the address of a Markdown answer opens the same search on the page', async ({ page }) => {
  const query = 'location=meadow&cheese=cheddar_cheese&weapons=acronym_weapon,hot_tub_weapon&bases=rift_base';
  const answer = await (await page.request.get('/best-setup.md?' + query)).text();
  const listed = Array.from(answer.matchAll(/^- ([\d.]+%) estimated catch rate.*\[(.+) \+ (.+)\]\(/gm));
  expect(listed).toHaveLength(2);

  await page.goto('/best-setup?' + query);
  await expect(page.getByText(/Searching your 2 weapons, 1 base, and 0 charms/)).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Highest catch rate' })).toBeChecked();
  const rows = page.locator('#results ol > li');
  await expect(rows).toHaveCount(listed.length);
  for (const [index, [, rate, weapon, base]] of listed.entries()) {
    await expect(rows.nth(index)).toContainText(weapon);
    await expect(rows.nth(index)).toContainText(base);
    await expect(rows.nth(index).locator('strong')).toHaveText(rate);
  }
  // The page's own address names the goal and leaves the items out, as it does for any list sent in a link.
  await expect(page).toHaveURL(/aim=catchRate/);
  await expect(page).not.toHaveURL(/weapons=|bases=/);
});

test('"Your items" counts only the items the game data has', async ({ page }) => {
  await page.goto(
    `${FORT_ROX}&own_weapons=dark_magic_mirror_weapon,next_week_weapon&own_bases=rift_base,next_week_base`,
  );
  await expect(page.getByText(/Searching your 1 weapon, 1 base, and 0 charms/)).toBeVisible();
  await expect(page.locator('#results ol > li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Edit my items' }).click();
  const kinds = page.getByRole('group', { name: 'Item kind' });
  await expect(kinds.getByRole('button', { name: /^Weapons\s*1$/ })).toBeVisible();
  await expect(kinds.getByRole('button', { name: /^Bases\s*1$/ })).toBeVisible();
  await page.getByLabel('Ticked only').check();
  const weapon = page.getByRole('checkbox', { name: /Dark Magic Mirrors Trap/ });
  await expect(weapon).toBeChecked();
  await weapon.press('Space');
  await expect(weapon).toHaveCount(0);
  await expect(page.getByLabel('Ticked only')).toBeFocused();
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('mouse.rip:owned-items')!)))
    .toEqual({
      weapons: ['next_week_weapon'],
      bases: ['rift_base', 'next_week_base'],
      charms: [],
    });
});

test('the saved search and address match the resolved stage, cheese and target', async ({ page }) => {
  await page.goto('/best-setup?location=fort_rox&stage=missing&cheese=missing&target=missing#results');
  await expect(page.getByRole('radio', { name: 'One mouse' })).toBeChecked();
  await expect(page.locator('#results')).toContainText('This mouse isn’t in the game data');
  await expect(page).not.toHaveURL(/(stage|cheese)=missing/);
  await page.getByRole('radio', { name: /Most catches/ }).click();
  await expect(page).not.toHaveURL(/target=/);
  const address = new URL(page.url());
  expect(address.hash).toBe('#results');
  expect(address.searchParams.get('cheese')).toBeTruthy();
  expect(address.searchParams.get('stage')).toBeTruthy();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('mouse.rip:best-setup')))
    .toBe(address.search.slice(1));
});

test('restoring a saved list leaves the chosen ranking view alone', async ({ page }) => {
  await page.goto(FORT_ROX + '&own_weapons=acronym_weapon&own_bases=rift_base');
  await expect(page.getByText(/Searching your 1 weapon, 1 base,/)).toBeVisible();
  await page.goto(FORT_ROX + '&own_weapons=dark_magic_mirror_weapon&own_bases=clockwork_base&bis=1');
  const best = page.getByRole('checkbox', { name: 'Show only the best setup for each power type' });
  await expect(best).toBeChecked();
  await page.getByRole('button', { name: 'Use my saved items instead' }).click();
  await expect(best).toBeChecked();
  await expect(page).toHaveURL(/bis=1/);
  await expect(page.locator('#results ol > li').first()).toContainText('Rift Base');
});

test('an unusable gear link cannot replace the saved inventory', async ({ page }) => {
  await page.goto(FORT_ROX + '&own_weapons=acronym_weapon&own_bases=rift_base');
  await expect(page.getByText(/Searching your 1 weapon, 1 base,/)).toBeVisible();
  const saved = () => page.evaluate(() => localStorage.getItem('mouse.rip:owned-items'));
  const before = await saved();
  await page.goto(FORT_ROX + '&gs=0#own_weapons=unknown_weapon&own_bases=clockwork_base');
  await expect(page.getByRole('radio', { name: 'Only mine' })).toBeVisible();
  await expect(page).not.toHaveURL(/own_/);
  expect(await saved()).toBe(before);
  await expect(page.getByText(/couldn’t match a weapon and base/i)).toBeVisible();
  await expect(page.locator('#results ol > li').first()).toContainText('Rift Base');
  await page.reload();
  await expect(page.locator('#results ol > li').first()).toContainText('Rift Base');
});

test('bulk actions with nothing to change cannot wipe out Undo', async ({ page }) => {
  await page.goto(FORT_ROX + '&own_weapons=acronym_weapon&own_bases=rift_base');
  await page.getByRole('button', { name: 'Edit my items' }).click();
  const clear = page.getByRole('button', { name: 'Untick all', exact: true });
  await clear.click();
  await expect(clear).toBeDisabled();
  await page.getByLabel('Find weapons').fill('zzzzzz');
  await expect(page.getByRole('button', { name: 'Tick all shown', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByText(/Searching your 1 weapon, 1 base,/)).toBeVisible();
});

test('undoing a paste into an empty inventory brings back the item picker', async ({ page }) => {
  await page.goto(FORT_ROX);
  await page.getByRole('radio', { name: 'Only mine' }).click();
  await page.getByText('Import gear', { exact: true }).click();
  await page.getByLabel('Gear list', { exact: true }).fill('DMM, Clockwork Base');
  await page.getByRole('button', { name: 'Add to my items' }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).press('Enter');
  await expect(page.getByLabel('Find weapons')).toBeVisible();
  // Undo removes its own button, so focus moves to the choice it restored.
  await expect(page.getByRole('radio', { name: 'Only mine' })).toBeFocused();
});

test('damaged storage cannot keep a valid item link on the loading screen', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mouse.rip:owned-items', 'server'));
  await page.goto(FORT_ROX + '&own_weapons=acronym_weapon&own_bases=rift_base#results');
  await expect(page.locator('#results ol > li').first()).toContainText('Rift Base');
  await expect(page).toHaveURL(/#results$/);
  await expect(page).not.toHaveURL(/own_/);
});
