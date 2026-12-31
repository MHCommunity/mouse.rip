import { expect, picked, test } from './fixtures';

const STINGER =
  '/catch-rate-estimator?location=meadow&cheese=cheddar_cheese&weapon=floating_law_upgraded_weapon&base=rainbow_diamond_refractor_base&charm=ultimate_ancient_trinket';

const expectStinger = async (page: import('@playwright/test').Page) => {
  await expect(page.getByRole('combobox', { name: 'Weapon' })).toHaveValue('S.T.I.N.G.E.R. Trap');
  await expect(page.getByRole('combobox', { name: 'Base' })).toHaveValue('Rainbow Diamond Refractor Base');
  await expect(page.getByRole('term').filter({ hasText: /^(Overall catch rate|Catch rate)$/ })).toBeVisible();
};

test('the rates and trap stats lead into the sortable mouse list', async ({ page }) => {
  await page.goto(STINGER);
  await expectStinger(page);
  const results = page.locator('#results');
  await expect(results.getByText('Attraction rate', { exact: true })).toBeVisible();
  await expect(results.getByText(/attraction bonus/)).toBeVisible();
  await expect(results.getByText(/per 100|Each hunt earns/)).toHaveCount(0);
  await expect(results.getByRole('table')).toContainText('Mouse');
  await expect(results.locator('dl dd')).toHaveText([/^[\d.]+%$/, /^[\d.]+%$/]);
  await expect(results.getByRole('heading', { name: 'Catch rates by mouse' })).toContainText('Catch rates by mouse');
});

test('the rank calculator still uses the wisdom per hunt from the setup', async ({ page }) => {
  await page.goto(STINGER);
  await page.getByRole('link', { name: 'Hunts to your next title with this setup' }).click();
  await expect(page).toHaveURL(/\/rank-up-calculator\?.*perhunt=\d+/);
  const average = Number(await page.getByLabel(/Wisdom per hunt/).inputValue());
  expect(average).toBeGreaterThan(0);
  expect(Number.isInteger(average)).toBe(false);
  await page.getByLabel(/Exact wisdom/).fill('10000000');
  const hunts = Math.ceil((15_625_168 - 10_000_000) / average);
  await expect(page.locator('#results')).toContainText('About ' + hunts.toLocaleString('en-US') + ' hunts');
});

test('picking a setup by hand fills in the results and the link', async ({ page }) => {
  await page.goto('/catch-rate-estimator');
  await expect(page.getByText('Pick a location, weapon, and base')).toBeVisible();
  await page.getByRole('combobox', { name: 'Location' }).fill('Mead');
  await page.getByRole('option', { name: 'Meadow' }).click();
  await picked(page);
  await page.getByRole('combobox', { name: 'Weapon' }).fill('S.T.I.N');
  await page.getByRole('option', { name: /S\.T\.I\.N\.G\.E\.R\. Trap/ }).click();
  await picked(page);
  await page.getByRole('combobox', { name: 'Base' }).fill('Rainbow Diamond');
  await page.getByRole('option', { name: /Rainbow Diamond Refractor Base/ }).click();
  await picked(page);
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
  await expect(page).toHaveURL(/weapon=floating_law_upgraded_weapon/);
  await expect(page).toHaveURL(/base=rainbow_diamond_refractor_base/);
});

test('best weapon favors catch rate and trap strength over attraction', async ({ page }) => {
  await page.goto(
    '/catch-rate-estimator?location=town_of_gnawnia&cheese=gouda_cheese&weapon=tacky_glue_trap_weapon&base=rainbow_diamond_refractor_base',
  );
  await page.getByRole('button', { name: 'More best gear options' }).click();
  await page.getByRole('button', { name: 'Best weapon', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Weapon' })).toHaveValue('Chrome Legendary KingBot');
  await expect(page.getByRole('combobox', { name: 'Base' })).toHaveValue('Rainbow Diamond Refractor Base');
  await expect(page.getByText('Changed to the best weapon for catch rate.')).toBeVisible();
});

test('bonus tiles keep their effects accessible and extra inputs line up on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(STINGER);
  const chrome = page.getByRole('checkbox', { name: 'Chrome', exact: true });
  await expect(chrome).toHaveAccessibleDescription('+5 luck');
  await expect(page.getByRole('checkbox', { name: 'Lucky Codex' })).toHaveAccessibleDescription('+1 luck');
  await expect(page.locator('#bonus-chrome')).toBeHidden();
  await chrome.hover();
  await expect(page.locator('#bonus-chrome')).toBeVisible();
  await page.getByText('Other bonuses').click();
  const power = await page.getByLabel('Power bonus %').boundingBox();
  const luck = await page.getByLabel('Luck', { exact: true }).boundingBox();
  expect(power!.y).toBe(luck!.y);
});

test('matching the camp works out the aura bonuses', async ({ page }) => {
  await page.goto(STINGER);
  await page.getByText('Other bonuses').click();
  await page.getByLabel('Power shown').fill('20741');
  await page.getByLabel('Luck shown').fill('83');
  await expect(page.getByText('Adds +45% power and +6 luck.')).toBeVisible();
  await page.getByRole('button', { name: 'Match', exact: true }).click();
  await expect(page.getByLabel('Power bonus %')).toHaveValue('45');
  await expect(page.getByLabel('Luck', { exact: true })).toHaveValue('6');
  await expect(page).toHaveURL(/bonus_power=45/);
});

test('a setup with no minlucks shows the estimated rates without claiming immunity', async ({ page }) => {
  await page.goto(
    '/catch-rate-estimator?location=fort_rox&stage=Midnight&cheese=crescent_cheese&weapon=chrome_monstrobot_weapon&base=rainbow_diamond_refractor_base',
  );
  await expect(page.getByText(/no listed minlucks|None of these mice/)).toHaveCount(0);
  await expect(page.getByText('Immune')).toHaveCount(0);
  await expect(page.getByRole('table').getByText('0.00%', { exact: true }).first()).toBeVisible();
});

test('a return visit picks up the last setup', async ({ page }) => {
  await page.goto(STINGER);
  await expectStinger(page);
  await page.goto('/catch-rate-estimator');
  await expectStinger(page);
});

test('a location page link keeps the trap from the last visit', async ({ page }) => {
  await page.goto(`${STINGER}&gs=0`);
  await expectStinger(page);
  // What "Catch rates here" on a location page opens.
  await page.goto('/catch-rate-estimator?location=harbour');
  await expect(page.getByLabel('Location')).toHaveValue('Harbour');
  await expect(page.getByRole('combobox', { name: 'Weapon' })).toHaveValue('S.T.I.N.G.E.R. Trap');
  await expect(page.getByRole('combobox', { name: 'Base' })).toHaveValue('Rainbow Diamond Refractor Base');
  await expect(page.getByRole('checkbox', { name: 'Golden Shield' })).not.toBeChecked();
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
  // And it is still the saved setup afterwards.
  await page.goto('/catch-rate-estimator');
  await expect(page.getByRole('combobox', { name: 'Weapon' })).toHaveValue('S.T.I.N.G.E.R. Trap');
});

test('typing into a filled picker replaces what was picked', async ({ page }) => {
  await page.goto(STINGER);
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
  await page.getByRole('combobox', { name: 'Weapon' }).click();
  await page.keyboard.type('Sandtail');
  await expect(page.getByRole('combobox', { name: 'Weapon' })).toHaveValue('Sandtail');
  await page.getByRole('option', { name: /Sandtail Sentinel/ }).click();
  await picked(page);
  await expect(page).toHaveURL(/weapon=sentinel_weapon/);
});

test('a number field with a default can be cleared and retyped', async ({ page }) => {
  await page.goto('/catch-rate-estimator?location=zugzwang_tower&weapon=floating_law_upgraded_weapon&base=rift_base');
  const amplifier = page.getByLabel(/Amplifier/);
  await expect(amplifier).toHaveValue('100');
  await amplifier.click();
  await page.keyboard.press('End');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
  await expect(amplifier).toHaveValue('');
  await page.keyboard.type('150');
  await expect(amplifier).toHaveValue('150');
  await expect(page).toHaveURL(/amp=150/);
  // Over the maximum is held to it once the field is left.
  await amplifier.fill('999');
  await amplifier.blur();
  await expect(amplifier).toHaveValue('175');
});

test('clearing a bonus leaves the bonuses panel open', async ({ page }) => {
  await page.goto(`${STINGER}&bonus_luck=5`);
  const luck = page.getByLabel('Luck', { exact: true });
  await expect(luck).toBeVisible();
  await luck.fill('');
  await expect(luck).toBeVisible();
  await luck.fill('-7');
  await expect(page.getByText('+0% power, −7 luck')).toBeVisible();
});

test('a setup picked up from the last visit goes into the address, and Start over clears both', async ({ page }) => {
  await page.goto(STINGER);
  await expectStinger(page);
  await page.goto('/catch-rate-estimator');
  await expectStinger(page);
  await expect(page).toHaveURL(/weapon=floating_law_upgraded_weapon/);

  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByText('Pick a location, weapon, and base')).toBeVisible();
  await expect(page).toHaveURL(/\/catch-rate-estimator$/);
  await page.reload();
  await expect(page.getByText('Pick a location, weapon, and base')).toBeVisible();
});

test('a location opens on the cheese most hunted there', async ({ page }) => {
  await page.goto('/catch-rate-estimator?location=mountain&weapon=floating_law_upgraded_weapon&base=rift_base');
  await expect(page.getByLabel('Cheese')).not.toHaveValue('Abominable Asiago Cheese');
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
});

test("an item page's link swaps that item into the saved setup", async ({ page }) => {
  await page.goto(STINGER);
  await expectStinger(page);
  await page.goto('/items/acronym-weapon');
  await page.getByRole('link', { name: 'Try it in the catch rate estimator' }).click();
  await expect(page).toHaveURL(/location=meadow.*weapon=acronym_weapon.*base=rainbow_diamond_refractor_base/);
  await expect(page.getByRole('combobox', { name: 'Weapon' })).toHaveValue(
    'Arcane Capturing Rod Of Never Yielding Mystery',
  );
});

test("a mouse page's link opens its best place with the saved trap", async ({ page }) => {
  await page.goto(STINGER);
  await expectStinger(page);
  await page.goto('/mice/glazed');
  await page.getByRole('link', { name: 'Your catch rate there' }).click();
  await expect(page).toHaveURL(/location=winter_hunt_fortress.*weapon=floating_law_upgraded_weapon/);
  await expect(page.getByRole('table')).toContainText('Glazy Mouse');
});

test('a sample hunt can be sorted, compared and opened again with the same hunting conditions', async ({ page }) => {
  await page.goto('/catch-rate-estimator');
  await page.getByRole('button', { name: /Fort Rox.*Crescent/ }).click();
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
  await page.getByRole('combobox', { name: 'Sort by' }).fill('name');
  await page.getByRole('option', { name: 'Mouse name' }).click();
  await picked(page);
  const names = await page.locator('#results tbody a').allTextContents();
  expect(names.length).toBeGreaterThan(1);
  expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b)));
  await page.getByRole('checkbox', { name: 'Golden Shield' }).uncheck();
  await page.getByRole('link', { name: 'Rank setups for this location in Best setup' }).click();
  await expect(page).toHaveURL(/\/best-setup\?location=fort_rox&stage=Midnight&cheese=crescent_cheese&gs=0/);
  await expect(page.getByRole('checkbox', { name: 'Golden Shield' })).not.toBeChecked();
  await page.getByRole('link', { name: 'See each mouse' }).first().click();
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
  await expect(page.getByLabel('Stage', { exact: false }).first()).toHaveValue('Midnight');
  await expect(page.getByRole('checkbox', { name: 'Golden Shield' })).not.toBeChecked();
});

test('searchable hunt fields show art and offer both forms of SB without a toggle', async ({ page }) => {
  await page.goto(STINGER);
  const pick = async (label: string, query: string, name: string) => {
    const input = page.getByRole('combobox', { name: label, exact: true });
    await input.fill(query);
    const option = page.getByRole('option', { name, exact: true });
    await expect(option.locator('img')).toBeVisible();
    await option.click();
    await picked(page);
    await expect(input).toHaveValue(name);
  };
  await pick('Location', 'fort', 'Fort Rox');
  await pick('Stage', 'midn', 'Midnight');
  await pick('Stage', 'day', 'Day');
  await pick('Cheese', 'sb', 'Empowered SUPER|brie+');
  await expect(page).toHaveURL(/empowered=1/);
  await expect(page.getByRole('checkbox', { name: /Empowered/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Cheese' })).toHaveValue('Empowered SUPER|brie+');
  await pick('Cheese', 'superbrie', 'SUPER|brie+');
  await expect(page).not.toHaveURL(/empowered/);
});

test('manual totals, including zero luck, survive sharing and ignore the previous gear', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(STINGER);
  await page.getByRole('button', { name: 'Enter stats' }).click();
  await page.getByRole('combobox', { name: 'Power type' }).fill('Phys');
  await page.getByRole('option', { name: 'Physical' }).click();
  await picked(page);
  await page.getByLabel('Power', { exact: true }).fill('1,250');
  await page.getByLabel('Luck', { exact: true }).fill('0');
  await page.getByLabel('Attraction bonus (%)').fill('20');
  await expect(page.locator('#results')).toContainText('1,250 power');
  const rate = await page.locator('#results dd').first().innerText();
  await page.getByRole('button', { name: 'Copy setup link' }).click();
  await expect(page.getByText('Link copied')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).not.toContain('weapon=');
  await page.goto(STINGER);
  await expectStinger(page);
  await page.goto(link);
  await expect(page.getByLabel('Luck', { exact: true })).toHaveValue('0');
  await expect(page.locator('#results dd').first()).toHaveText(rate);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    new RegExp(rate + ' catch rate in Meadow'),
  );
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://mouse.rip/catch-rate-estimator');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test('the Codexes grid lists the bonuses for the current weapon together', async ({ page }) => {
  await page.goto('/catch-rate-estimator?location=meadow&weapon=chrome_legendary_kingbot_weapon&base=clockwork_base');
  const grid = page.getByRole('group', { name: 'Codexes', exact: true });
  await expect(grid.locator('details')).toHaveCount(0);
  await expect(grid.getByRole('checkbox')).toHaveCount(5);
  for (const name of ['Lucky Codex', 'Physical Power', 'Physical Luck', 'Puppetry Page', 'Thievery Page']) {
    await expect(grid.getByRole('checkbox', { name, exact: true })).toBeVisible();
    await expect(grid.getByText(name, { exact: true })).toBeVisible();
  }
  const power = grid.getByRole('checkbox', { name: 'Physical Power' });
  await power.hover();
  await expect(grid.getByText('Folklore Motif-Index: Physical Power')).toBeVisible();
  await grid.getByRole('button', { name: 'Select all codexes and pages' }).click();
  await expect(grid.getByRole('checkbox', { checked: true })).toHaveCount(5);
  await grid.getByRole('button', { name: 'Clear all codexes and pages' }).click();
  await expect(grid.getByRole('checkbox', { checked: true })).toHaveCount(0);
});

test('aura and codex selections affect stats and restore from a complete link', async ({ page }) => {
  await page.goto(STINGER);
  await expect(page.getByRole('group', { name: 'Auras' }).getByRole('checkbox').first()).toHaveAccessibleName(
    /Golden Shield/,
  );
  await page.getByRole('checkbox', { name: 'Slayer' }).click();
  await page.getByRole('checkbox', { name: 'Lucky Codex' }).click();
  await expect(page.locator('#results')).toContainText('83 luck');
  const link = page.url();
  await page.goto('/catch-rate-estimator?location=meadow&weapon=acronym_weapon&base=rift_base&gs=0');
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
  await page.goto(link);
  await expect(page.getByRole('checkbox', { name: 'Slayer' })).toBeChecked();
  await expect(page.locator('#results')).toContainText('83 luck');
  await page.getByRole('checkbox', { name: 'Slayer' }).click();
  await expect(page.locator('#results')).toContainText('78 luck');
});

test('location search keeps the region headings and twisted locations', async ({ page }) => {
  await page.goto('/catch-rate-estimator');
  const location = page.getByRole('combobox', { name: 'Location' });
  await location.click();
  const list = page.getByRole('listbox');
  const group = (name: string) => list.getByRole('group', { name, exact: true });
  await expect(group('Gnawnia').getByRole('option').first()).toHaveText('Meadow');
  await expect(group('Sandtail Desert').getByRole('option', { name: 'Twisted Garden' })).toHaveCount(1);
  await expect(group('Events').getByRole('option', { name: 'Ice Fortress' })).toHaveCount(1);
  await location.fill('varmint valley');
  await expect(list.getByRole('group')).toHaveCount(1);
  await expect(group('Varmint Valley').getByRole('option', { name: 'Fort Rox' })).toBeVisible();
  await expect(group('Varmint Valley').getByRole('option').first()).toHaveText('Claw Shot City');
  await location.press('ArrowDown');
  await location.press('Enter');
  await expect(location).toHaveValue('Gnawnian Express Station');
});

test('column headers sort, reverse and reset the picker and mouse rows', async ({ page }) => {
  await page.goto(
    '/catch-rate-estimator?location=fort_rox&stage=Midnight&cheese=crescent_cheese&weapon=dark_magic_mirror_weapon&base=clockwork_base',
  );
  const table = page.getByRole('table');
  const picker = page.getByRole('combobox', { name: 'Sort by' });
  await expect(table).toBeVisible();
  const rows = table.locator('tbody tr');
  const original = await rows.allTextContents();
  for (const [index, name, first, second] of [
    [0, 'Mouse', 'Mouse name', 'Name Z to A'],
    [1, 'Attraction', 'Highest attraction', 'Lowest attraction'],
    [2, 'Catch rate', 'Highest catch rate', 'Lowest catch rate'],
    [3, 'Minluck', 'Highest minluck', 'Lowest minluck'],
  ] as const) {
    const button = table.getByRole('button', { name, exact: true });
    for (const choice of [first, second]) {
      await button.click();
      const ascending = index === 0 ? choice === first : choice === second;
      await expect(picker).toHaveValue(choice);
      await expect(table.locator('th[aria-sort]')).toHaveAttribute('aria-sort', ascending ? 'ascending' : 'descending');
      const values = await rows.locator('td:nth-child(' + (index + 1) + ')').allInnerTexts();
      const sortable = values.filter((v) => v !== '—');
      const sorted = sortable.toSorted((a, b) => (index === 0 ? a.localeCompare(b) : parseFloat(a) - parseFloat(b)));
      expect(sortable).toEqual(ascending ? sorted : sorted.reverse());
    }
    await button.click();
    await expect(picker).toHaveValue('Highest attraction');
    await expect(table.locator('th[aria-sort]')).toHaveCount(0);
    expect(await rows.allTextContents()).toEqual(original);
  }
  const results = page.locator('#results');
  await expect(results).not.toContainText(/luck guarantees a catch|Attraction rates from/);
  for (const name of ['Copy setup link', 'Pin for comparison']) {
    const action = results.getByRole('button', { name, exact: true });
    await expect(action).toBeVisible();
    expect((await action.boundingBox())!.y).toBeGreaterThan((await rows.last().boundingBox())!.y);
  }
  // Saving sits with loading, at the top of the form.
  await expect(page.locator('#setup').getByRole('button', { name: 'Save setup', exact: true })).toBeVisible();
});

test('an empty picker opens at its first option, and Enter picks the first match while more are hidden', async ({
  page,
}) => {
  await page.goto('/catch-rate-estimator?location=meadow&cheese=cheddar_cheese');
  const weapon = page.getByRole('combobox', { name: 'Weapon' });
  await expect(weapon).toHaveValue('');
  await weapon.focus();
  const list = page.getByRole('listbox');
  const options = list.getByRole('option');
  const more = options.filter({ hasText: /\d+ more\. Type part of a name to find them\./ });
  await expect(more).toHaveCount(1);
  // The row that says how many more there are is not a choice: it used to count as the one picked, so the list
  // opened scrolled down to it.
  await expect(more).not.toHaveAttribute('aria-selected', 'true');
  await expect(options.first()).toHaveAttribute('data-focus');
  await expect(weapon).toHaveAttribute('aria-activedescendant', (await options.first().getAttribute('id'))!);
  expect(await list.evaluate((element) => element.scrollTop)).toBe(0);

  // "Trap" is in most weapon names, so the list still ends with the row that says how many more there are.
  await page.keyboard.type('trap');
  await expect(more).toHaveCount(1);
  // The option's text is its name and then its power type.
  const first = (await options.first().innerText()).split('\n')[0].trim();
  expect(first).toMatch(/trap/i);
  await expect(options.first()).toHaveAttribute('data-focus');
  await page.keyboard.press('Enter');
  await expect(weapon).toHaveValue(first);
  await expect(page).toHaveURL(/weapon=\w+/);
});

test('the notice about an item the data does not have goes once a replacement is picked', async ({ page }) => {
  await page.goto('/catch-rate-estimator?location=meadow&cheese=cheddar_cheese&weapon=next_week_weapon&base=rift_base');
  const notice = page.getByText(
    'The weapon in this setup isn’t in the game data, so it was left out. Choose again below.',
  );
  await expect(notice).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Base' })).toHaveValue('Rift Base');
  await expect(page).not.toHaveURL(/next_week_weapon/);
  await page.getByRole('combobox', { name: 'Weapon' }).fill('S.T.I.N');
  await page.getByRole('option', { name: /S\.T\.I\.N\.G\.E\.R\. Trap/ }).click();
  await picked(page);
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
});

test('a skin name the Golem Guardian does not have gives a normal result', async ({ page }) => {
  // "constructor" is on every JavaScript object. It used to be read as a skin with no stats, and every figure
  // on the page was NaN.
  await page.goto(
    '/catch-rate-estimator?location=meadow&cheese=cheddar_cheese&weapon=snow_golem_trap_weapon&base=rift_base&golem_type=constructor',
  );
  await expect(page.getByRole('combobox', { name: 'Weapon' })).toHaveValue('Golem Guardian Trap');
  const results = page.locator('#results');
  await expect(results.locator('dl dd')).toHaveText([/^[\d.]+%$/, /^[\d.]+%$/]);
  await expect(results).not.toContainText('NaN');
  await expect(page.locator('#setup')).not.toContainText('NaN');
  await expect(page).toHaveTitle(/^[\d.]+% catch rate in Meadow/);
  // The skin picker shows the skin the numbers use, and the unknown name is out of the address after a change.
  await expect(page.getByRole('combobox', { name: 'Golem Guardian skin' })).toHaveValue('Arcane');
  await expect(page).not.toHaveURL(/constructor/);
});

test('the best gear menu holds its place while it compares every trap, and works by keyboard', async ({ page }) => {
  await page.goto(
    '/catch-rate-estimator?location=fort_rox&stage=Midnight&cheese=crescent_cheese&weapon=tacky_glue_trap_weapon&base=rift_base',
  );
  const trigger = page.getByRole('button', { name: 'More best gear options' });
  await expect(trigger).toBeVisible();
  // The menu as it first appears, before the search has had time to finish, and a way to measure it again.
  type MenuLayout = { searching: boolean; rates: number; height: number; weaponFromTop: number | null };
  type Measured = { menuLayout: () => MenuLayout | null; firstMenu?: MenuLayout };
  await page.evaluate(() => {
    const page = window as unknown as Measured;
    page.menuLayout = () => {
      const menu = document.querySelector<HTMLElement>('[role="dialog"]');
      if (!menu) return null;
      const weapon = Array.from(menu.querySelectorAll('button')).find((button) => button.textContent === 'Best weapon');
      return {
        searching: menu.innerText.includes('Comparing every weapon and base…'),
        rates: menu.querySelectorAll('[data-best-rate]').length,
        height: menu.offsetHeight,
        weaponFromTop: weapon ? weapon.getBoundingClientRect().top - menu.getBoundingClientRect().top : null,
      };
    };
    new MutationObserver((_, observer) => {
      const first = page.menuLayout();
      if (!first) return;
      observer.disconnect();
      page.firstMenu = first;
    }).observe(document.body, { childList: true, subtree: true });
  });

  await trigger.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('dialog', { name: 'Best gear options' });
  const rates = menu.locator('[data-best-rate]');
  // Focus goes to the first rate once there is one.
  await expect(rates.first()).toBeFocused();
  await expect(
    page.getByRole('status').filter({ hasText: /^Catch rates are ready for \d+ power types?\.$/ }),
  ).toHaveCount(1);
  const first = await page.evaluate(() => (window as unknown as Measured).firstMenu);
  const now = await page.evaluate(() => (window as unknown as Measured).menuLayout());
  expect(first).toMatchObject({ searching: true, rates: 0 });
  expect(now).toMatchObject({ searching: false, height: first!.height, weaponFromTop: first!.weaponFromTop });
  expect(now!.rates).toBeGreaterThan(0);

  await page.keyboard.press('Enter');
  await expect(page.getByText('Changed to the best weapon and base for catch rate.')).toBeVisible();
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('the best weapon and base button says it is searching, and drops an answer for a setup that has changed', async ({
  page,
}) => {
  await page.goto('/catch-rate-estimator?location=fort_rox&stage=Midnight&cheese=crescent_cheese');
  const button = page.getByRole('button', { name: 'Use the best weapon and base', exact: true });
  const weapon = page.getByRole('combobox', { name: 'Weapon' });
  await expect(button).toBeVisible();
  // Slow enough for the search to still be running when the setup changes.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Comparing every weapon and base…' })).toBeVisible();
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(button).toBeFocused();
  await page.getByRole('checkbox', { name: /Golden Shield/ }).uncheck();
  await expect(page.getByRole('status').filter({ hasText: 'Comparing every weapon and base…' })).toHaveCount(0);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await expect(button).not.toHaveAttribute('aria-disabled', 'true');
  await expect(weapon).toHaveValue('');

  // Pressed again for the setup as it is now, it finishes.
  await button.click();
  await expect(page.getByText('Changed to the best weapon and base for catch rate.')).toBeVisible();
  await expect(weapon).not.toHaveValue('');
});

test('a partial estimate saves the stage and bait actually shown without losing its anchor', async ({ page }) => {
  await page.goto(
    '/catch-rate-estimator?location=fort_rox&weapon=dark_magic_mirror_weapon&base=clockwork_base#results',
  );
  await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
  await expect(page).toHaveURL(/stage=.*cheese=/);
  const address = new URL(page.url());
  expect(address.hash).toBe('#results');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('mouse.rip:catch-rate-estimator')))
    .toBe(address.search.slice(1));
});

test('manual totals reject misplaced percent signs and explain oversized values', async ({ page }) => {
  await page.goto('/catch-rate-estimator?location=meadow&type=physical&power=1200&luck=0&attraction=10');
  const power = page.getByLabel('Power', { exact: true });
  await power.fill('12%5');
  await expect(power).toHaveValue('1200');
  await expect(power).toHaveAccessibleDescription('Whole numbers only.');
  const bonus = page.getByLabel('Attraction bonus (%)');
  await bonus.fill('125%');
  await expect(bonus).toHaveValue('10');
  await expect(bonus).toHaveAccessibleDescription(/0 to 100/);
  await bonus.fill('25 %');
  await expect(bonus).toHaveValue('25');
  await expect(page).toHaveURL(/attraction=25/);
});

test('fractional level parameters cannot silently boost Fort Rox catch rates', async ({ page }) => {
  const setup =
    '/catch-rate-estimator?location=fort_rox&stage=Midnight&cheese=crescent_cheese&weapon=dark_magic_mirror_weapon&base=clockwork_base';
  await page.goto(setup);
  const rate = await page.locator('#results dd').first().innerText();
  await page.goto(setup + '&ballista=2.5&cannon=2.5');
  await expect(page.getByRole('combobox', { name: 'Ballista' })).toHaveValue('0');
  await expect(page.locator('#results dd').first()).toHaveText(rate);
  await expect(page).not.toHaveURL(/ballista|cannon/);
});

test('camp matching explains an unreachable luck total and keeps applied bonuses shareable', async ({ page }) => {
  await page.goto(STINGER);
  await page.getByText('Other bonuses').click();
  const match = page.getByRole('button', { name: 'Match', exact: true });
  await page.getByLabel('Power shown').fill('20741');
  await page.getByLabel('Luck shown').fill('10000');
  await expect(match).toBeDisabled();
  await expect(page.getByText(/Enter up to .* power and .* luck/)).toBeVisible();
  await page.getByLabel('Luck shown').fill('9999');
  await expect(page.getByText(/can’t match both totals/)).toBeVisible();
  await match.press('Enter');
  await expect(page).toHaveURL(/bonus_luck=1000/);
  const bonus = page.getByLabel('Power bonus %');
  // Match disables itself once the totals are cleared, so focus moves to the bonus it filled in.
  await expect(bonus).toBeFocused();
  await bonus.fill('12.5');
  await expect(page).toHaveURL(/bonus_power=12.5/);
  await page.reload();
  await expect(bonus).toHaveValue('12.5');
  await expect(bonus).toHaveJSProperty('validationMessage', '');
  await expect(page.getByLabel('Luck', { exact: true })).toHaveValue('1000');
});

test('matching a camp at zero amplifier keeps the existing bonuses until the Tower is charged', async ({ page }) => {
  await page.goto(
    '/catch-rate-estimator?location=zugzwang_tower&weapon=acronym_weapon&base=rift_base&amp=0&bonus_power=20',
  );
  await page.getByLabel('Power shown').fill('20500');
  await page.getByLabel('Luck shown').fill('60');
  const match = page.getByRole('button', { name: 'Match', exact: true });
  await expect(match).toBeDisabled();
  await expect(page.getByText(/Check your Tower amplifier first/)).toBeVisible();
  await expect(page.getByLabel('Power bonus %')).toHaveValue('20');
  await page.getByLabel(/Amplifier/).fill('100');
  await expect(match).toBeEnabled();
});

test('a mouse link returns to the default hunt even after a boss stage in the same location', async ({ page }) => {
  await page.goto(STINGER.replace('location=meadow', 'location=winter_hunt_fortress&stage=Boss'));
  await expectStinger(page);
  await expect(page).toHaveURL(/stage=Boss/);
  await page.goto('/mice/glazed');
  await page.getByRole('link', { name: 'Your catch rate there' }).click();
  await expect(page.locator('#results table')).toContainText('Glazy Mouse');
  await expect(page).not.toHaveURL(/stage=Boss/);
  await expect(page).toHaveURL(/charm=ultimate_ancient_trinket/);
  await page.reload();
  await expect(page.locator('#results table')).toContainText('Glazy Mouse');
});

test('a mouse link drops only a saved charm that prevents the mouse appearing', async ({ page }) => {
  await page.goto(STINGER.replace('ultimate_ancient_trinket', 'chamber_cleaver_trinket') + '&gs=0');
  await expectStinger(page);
  await page.goto('/mice/black-widow');
  await page.getByRole('link', { name: 'Your catch rate there' }).click();
  await expect(page.locator('#results table')).toContainText('Black Widow Mouse');
  await expectStinger(page);
  await expect(page).not.toHaveURL(/charm=/);
  await expect(page).toHaveURL(/target=black_widow/);
  await expect(page.getByRole('checkbox', { name: 'Golden Shield' })).not.toBeChecked();
  const charm = page.getByRole('combobox', { name: 'Charm', exact: true });
  const notice = page.getByText(/Left out Realm Ripper Charm because Black Widow Mouse/);
  await expect(notice).toBeVisible();
  await charm.fill('Realm Ripper');
  await page.getByRole('option', { name: /Realm Ripper Charm/ }).click();
  await expect(page).toHaveURL(/charm=chamber_cleaver_trinket/);
  await expect(notice).toHaveCount(0);
  await expect(page.locator('#results')).toContainText('Black Widow Mouse isn’t in this hunt’s sample');
});

test('a shield change alone can be cleared and restored', async ({ page }) => {
  await page.goto('/catch-rate-estimator');
  const shield = page.getByRole('checkbox', { name: 'Golden Shield' });
  await shield.uncheck();
  await expect(page).toHaveURL(/gs=0/);
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(shield).toBeChecked();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(shield).not.toBeChecked();
  await page.reload();
  await expect(shield).not.toBeChecked();
});

test('an Iceberg mouse links to its sample base while keeping the saved weapon', async ({ page }) => {
  await page.goto(STINGER + '&gs=0');
  await expectStinger(page);
  await page.goto('/mice/chipper');
  await page.getByRole('link', { name: 'Catch rate with Magnet Base' }).click();
  const results = page.locator('#results table');
  await expect(results).toContainText('Chipper Mouse');
  await expect(page.getByRole('combobox', { name: 'Weapon', exact: true })).toHaveValue('S.T.I.N.G.E.R. Trap');
  await expect(page.getByRole('combobox', { name: 'Base', exact: true })).toHaveValue('Magnet Base');
  await expect(page.getByRole('checkbox', { name: 'Golden Shield' })).not.toBeChecked();
  await expect(page).toHaveURL(/stage=Treacherous\+Tunnels&cheese=super_brie_cheese/);
  await expect(page).not.toHaveURL(/keep=/);
  await expect(page).toHaveURL(/target=chipper/);
  await page.reload();
  await expect(results).toContainText('Chipper Mouse');
});
