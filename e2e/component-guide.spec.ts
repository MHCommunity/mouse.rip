import { expect, test } from './fixtures';

test('a Night sample keeps its picker, fields and copied example together on a Day page', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value;
        },
      },
    });
  });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/style-guide/components', { waitUntil: 'networkidle' });
  const fields = page.locator('#fields');
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  const mouse = fields.getByRole('combobox', { name: 'Mouse', exact: true });
  const hunts = fields.getByLabel('Hunts', { exact: true });
  for (const field of [mouse, hunts, fields.getByLabel('Power type')]) {
    await expect(field).toHaveCSS('height', '44px');
    await expect(field).toHaveCSS('background-color', 'rgb(36, 29, 26)');
  }
  await mouse.click();
  await expect(page.getByRole('listbox')).toHaveCSS('background-color', 'rgb(36, 29, 26)');
  await mouse.fill('cluttergrin');
  await expect(page.getByRole('listbox').getByRole('option', { name: /Cluttergrin/ })).toBeVisible();
  await mouse.press('Enter');
  await expect(mouse).toHaveValue(/Cluttergrin/);
  await hunts.fill('0');
  await expect(hunts).toHaveAttribute('aria-invalid', 'true');
  await expect(fields.getByRole('alert')).toContainText('whole number');
  await hunts.fill('5');
  await fields.getByLabel('Disable fields').check();
  await expect(hunts).toBeDisabled();
  await fields.getByText('View code').click();
  await expect(fields.locator('pre')).toContainText('@/components/ui/native-select');
  await fields.getByRole('button', { name: 'Copy code' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', await fields.locator('pre').innerText());
  await page.getByRole('button', { name: 'Day', exact: true }).click();
  await expect(mouse).toHaveValue(/Cluttergrin/);
  await expect(hunts).toHaveValue('5');
  await expect(hunts).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test('the component guide filters, sorts and recovers without losing the setup', async ({ page }) => {
  await page.goto('/style-guide/components?plan=%7B%22luck%22%3A50%7D', { waitUntil: 'networkidle' });
  const actions = page.locator('#actions');
  await expect(actions.getByText('50 luck', { exact: true })).toBeVisible();
  await actions.getByRole('button', { name: 'Start over' }).click();
  await actions.getByRole('button', { name: 'Undo' }).click();
  await expect(actions.getByText('50 luck', { exact: true })).toBeVisible();
  const choices = page.locator('#choices');
  const filter = choices.getByRole('searchbox');
  await filter.fill('Alchemist');
  await choices.getByRole('button', { name: 'Hydro' }).click();
  await expect(filter).toHaveValue('Alchemist');
  await expect(choices.getByText('23 luck')).toBeVisible();
  await filter.fill('zzz');
  await choices.getByRole('button', { name: 'Clear search' }).click();
  await expect(filter).toHaveValue('');
  const tables = page.locator('#tables');
  await tables.getByRole('tab', { name: 'Attraction' }).press('ArrowRight');
  await expect(tables.getByRole('region', { name: 'Glazy loot drops' })).toBeVisible();
  await tables.getByRole('button', { name: 'Rate' }).click();
  await expect(tables.locator('th[aria-sort]')).toHaveAttribute('aria-sort', 'ascending');
  await tables.getByRole('button', { name: 'Show all 12 rows' }).click();
  await expect(tables.getByRole('button', { name: 'Show fewer rows' })).toBeVisible();
  await tables.getByLabel('Example state').selectOption('error');
  await tables.getByRole('button', { name: 'Retry' }).click();
  await expect(tables.getByRole('table', { name: 'Glazy loot drops' })).toBeVisible();
  const pump = page.getByLabel('Pump level');
  await pump.selectOption('10');
  await page.getByRole('button', { name: 'Save level' }).click();
  await pump.selectOption('6');
  await page.getByRole('button', { name: 'Load level 10' }).click();
  await expect(page.locator('#calculators dd')).toHaveText(['200', 'Max']);
});

test('guide menus keep the Night palette while the native and custom controls agree', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/style-guide/components', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  const native = page.getByLabel('Native select', { exact: true });
  const select = page.getByRole('combobox', { name: /Select with regions/ });
  await native.selectOption('living-garden');
  await expect(select).toHaveText('Living Garden');
  await select.press('Enter');
  await expect(page.getByRole('listbox')).toHaveCSS('background-color', 'rgb(36, 29, 26)');
  await page.getByRole('option', { name: /Queso River/ }).click();
  await expect(native).toHaveValue('queso-river');
  await expect(page.locator('#locations').getByRole('link', { name: /Queso River/ })).toHaveAttribute(
    'href',
    '/locations/queso-river',
  );
  const choose = page.getByRole('button', { name: 'Choose mouse' });
  await choose.click();
  const menu = page.getByRole('dialog', { name: 'Choose a mouse' });
  await expect(menu).toHaveCSS('background-color', 'rgb(36, 29, 26)');
  const search = menu.getByRole('combobox');
  await expect(search).toBeFocused();
  await search.fill('zzzz');
  await expect(menu).toContainText('No matches');
  await search.fill('Glazy');
  await expect(menu.getByRole('option')).toContainText('Glazy Mouse');
  await search.press('Enter');
  await expect(choose).toBeFocused();
  await expect(page.locator('#picker').getByRole('link', { name: 'Glazy Mouse' })).toHaveAttribute(
    'href',
    '/mice/glazed',
  );
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test('the map link carries only remaining clues and both hunt samples can stay open', async ({ page }) => {
  await page.goto('/style-guide/components', { waitUntil: 'networkidle' });
  const map = page.locator('#checklist');
  const link = map.getByRole('link', { name: 'Plan remaining hunts' });
  const count = map.getByRole('progressbar');
  await expect(count).toHaveAttribute('aria-valuenow', '1');
  const clues = map.getByRole('checkbox');
  const ids = await clues.evaluateAll((nodes) => nodes.map((node) => node.id.replace('clue-', '')));
  await clues.nth(1).click();
  await expect(link).toHaveAttribute('href', '/map-planner?mice=' + ids.slice(2).join(','));
  await clues.nth(2).click();
  await clues.nth(3).click();
  await expect(map.getByRole('status')).toHaveText('Map complete');
  await expect(link).toHaveCount(0);
  await map.getByRole('button', { name: 'Clear catches' }).click();
  await expect(count).toHaveAttribute('aria-valuenow', '0');
  await expect(link).toHaveAttribute('href', '/map-planner?mice=' + ids.join(','));
  const details = page.locator('#details');
  await details.getByRole('button', { name: 'Poured', exact: true }).click();
  await expect(details.getByRole('table')).toHaveCount(2);
});

test('the rename dialog validates drafts, cancels on Escape and saves locally', async ({ page }) => {
  await page.goto('/style-guide/components', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  const rename = page.getByRole('button', { name: 'Rename setup' });
  await rename.click();
  const dialog = page.getByRole('dialog', { name: 'Rename setup' });
  await expect(dialog).toHaveCSS('background-color', 'rgb(36, 29, 26)');
  const name = dialog.getByLabel('Setup name');
  await name.fill('   ');
  await expect(dialog.getByRole('button', { name: 'Save name' })).toBeDisabled();
  await name.press('Escape');
  await expect(rename).toBeFocused();
  await rename.click();
  await expect(name).toHaveValue('Garden run');
  await name.fill('Night hunt');
  await name.press('Enter');
  await expect(rename).toBeFocused();
  await expect(page.locator('#dialog').getByRole('status')).toContainText('Night hunt');
  await page.reload();
  await expect(page.locator('#dialog').getByRole('status')).toContainText('Garden run');
});

test('game examples group profiles and thresholds separately and link to their sources', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/style-guide/components', { waitUntil: 'networkidle' });
  await expect(page.locator('#cards a[href="/map-planner"]')).toHaveCount(1);
  await expect(page.locator('#cards a[href="/mice/glazed"]')).toHaveCount(1);
  const profile = page.locator('#power-types');
  await expect(profile.locator('a[href^="/mice?weakto="]')).toHaveCount(9);
  await expect(profile.locator('tbody td')).toHaveText(['175%', '23', '100%', '32']);
  await expect(profile.locator('tbody th')).toHaveText(['Hydro', 'Physical, Tactical']);
  const select = profile.getByLabel('Compare power types for');
  await select.selectOption('glazed');
  await expect(profile.locator('tbody th')).toHaveText(['Any']);
  await select.selectOption('acolyte');
  await expect(profile.locator('tbody th')).toHaveText(['Forgotten', 'Arcane, Shadow']);
  const lookup = page.locator('#minlucks');
  await expect(lookup.locator('dl')).toHaveCount(7);
  await expect(lookup.locator('dt').first()).toHaveText('All but Rift');
  await lookup.getByLabel('Minluck by power type').selectOption('hydro');
  await expect(lookup.locator('dd')).toHaveText(['1', '23', '31', '50']);
  await expect(lookup.locator('dt')).toHaveText(['Hydro', 'Hydro', 'Hydro', 'Hydro']);
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await expect(lookup.locator('dd')).toHaveText(['1', '23', '31', '50']);
  await expect(profile.locator('a[href="/mice?weakto=physical"]')).toHaveCSS('color', 'rgb(234, 224, 220)');
  const rewards = page.locator('#stats table');
  await expect(rewards.locator('tbody th')).toHaveText(['Points', 'Gold', 'Wisdom']);
  await expect(rewards.locator('tbody td:nth-child(2)')).toHaveText(['1,310', '125', '131']);
  await expect(rewards.getByRole('link', { name: /Gold rank/ })).toHaveAttribute(
    'href',
    '/mice/rankings?by=gold&mouse=alchemist',
  );
  await expect(page.locator('#stats')).toContainText('Oasis Water Node Trap');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await page.getByRole('link', { name: 'Data order', exact: true }).click();
  await expect(page.locator('#data-order')).toBeVisible();
});

test('directory examples distinguish page links from filters and reset only dependent choices', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/style-guide/components#filters', { waitUntil: 'networkidle' });
  const filters = page.locator('#filters');
  const maps = filters.getByRole('button', { name: 'Maps', exact: true });
  await maps.click();
  await expect(maps).toHaveAttribute('aria-pressed', 'true');
  const tags = filters.getByRole('navigation', { name: 'Userscripts by tag' });
  await expect(tags.getByRole('link', { name: /Interface/ })).toHaveAttribute('aria-current', 'page');
  await expect(tags.getByRole('link', { name: /Maps/ })).toHaveAttribute('href', '/userscripts/tags/maps');
  const equipment = filters.getByRole('button', { name: /Equipment/ });
  await equipment.click();
  await filters.getByLabel('Tradable only').check();
  await expect(equipment).toHaveAttribute('aria-pressed', 'true');
  await expect(equipment.locator('small')).toHaveText('0');
  await filters.getByRole('button', { name: /Currency/ }).click();
  await expect(filters.locator('a[href*="sub=currency"]')).toHaveCount(1);
  await filters.getByRole('button', { name: /^Convertible/ }).click();
  await expect(filters.getByRole('group', { name: 'Special groups' })).toHaveCount(0);
  await expect(filters.getByLabel('Tradable only')).toBeChecked();
  await expect(filters.locator('a[href*="sub=currency"]')).toHaveCount(0);
  const hydro = filters.getByRole('group', { name: 'Weak to' }).getByRole('button', { name: 'Hydro' });
  await hydro.click();
  await expect(hydro).toHaveAttribute('aria-pressed', 'false');
  await expect(page).toHaveURL(/components#filters$/);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test('directory tabs share one shape and reserve the bottom bar for selection', async ({ page }) => {
  await page.goto('/style-guide/components#filters', { waitUntil: 'networkidle' });
  const filters = page.locator('#filters');
  const selected = filters.locator('[data-slot="directory-option"]:is([aria-pressed="true"],[aria-current="page"])');
  await expect(selected).toHaveCount(6);
  await filters.getByRole('button', { name: 'Tabs', exact: true }).click();
  for (const option of await selected.all()) {
    await expect(option).toHaveCSS('border-radius', '0px');
    await expect(option).toHaveCSS('min-height', '44px');
    await expect(option).toHaveCSS('border-bottom-width', '3px');
    await expect(option).toHaveCSS('box-shadow', 'none');
    await option.hover();
    await expect(option).toHaveCSS('text-decoration-line', 'none');
    const color = await option.evaluate((el) => getComputedStyle(el).color);
    await expect(option).toHaveCSS('border-bottom-color', color);
  }
  const maps = filters.getByRole('button', { name: 'Maps', exact: true });
  await maps.hover();
  await expect(maps).toHaveCSS('text-decoration-line', 'none');
  await expect(maps).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
  const hydro = filters.getByRole('group', { name: 'Weak to' }).getByRole('button', { name: 'Hydro' });
  const arcane = filters.getByRole('group', { name: 'Weak to' }).getByRole('button', { name: 'Arcane' });
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await arcane.hover();
  const tone = await arcane.evaluate((el) => getComputedStyle(el).color);
  await expect(arcane).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(hydro).not.toHaveCSS('border-bottom-color', tone);
  await arcane.click();
  await hydro.hover();
  await expect(arcane).toHaveCSS('border-bottom-color', tone);
  await expect(arcane).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(hydro).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
});

test('the guide compares directory styles without changing filters', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/style-guide/components#filters', { waitUntil: 'networkidle' });
  const filters = page.locator('#filters');
  const selected = filters.locator('[data-slot="directory-option"]:is([aria-pressed="true"],[aria-current="page"])');
  await expect(selected).toHaveCount(6);
  const square = filters.getByRole('button', { name: 'Square', exact: true });
  await expect(square).toHaveAttribute('aria-pressed', 'true');
  const radius = await square.evaluate((el) => getComputedStyle(el).borderRadius);
  for (const option of await selected.all()) {
    await expect(option).toHaveCSS('border-radius', radius);
    await expect(option).toHaveCSS('border-width', '1px');
    await expect(option).toHaveCSS('box-shadow', /inset/);
    await expect(option).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const color = await option.evaluate((el) => getComputedStyle(el).color);
    await expect(option).toHaveCSS('border-color', color);
    await option.hover();
    await expect(option).toHaveCSS('text-decoration-line', 'none');
  }
  const luck = filters.getByRole('group', { name: 'Show minlucks for one power type' });
  await luck.getByRole('button', { name: 'Rift' }).click();
  await filters.getByRole('button', { name: /Currency/ }).click();
  const idle = filters.getByRole('button', { name: 'Maps', exact: true });
  for (const [name, corners] of Object.entries({
    Tabs: '0px',
    'Quiet pills': '999px',
    'Quiet square': radius,
    Pills: '999px',
    Square: radius,
  })) {
    await filters.getByRole('button', { name, exact: true }).click();
    await expect(idle).toHaveCSS('border-radius', corners);
    if (name === 'Pills' || name === 'Square') await expect(idle).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    else await expect(idle).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    if (name === 'Quiet square') {
      await expect(idle).toHaveCSS('border-color', 'rgba(0, 0, 0, 0)');
      await expect(idle).toHaveCSS('border-width', '1px');
      for (const option of await selected.all()) {
        await expect(option).toHaveCSS('box-shadow', /inset/);
        await expect(option).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      }
      await idle.hover();
      await expect(idle).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(idle).toHaveCSS('text-decoration-line', 'none');
    }
    await expect(filters.locator('a[href="/minlucks?power=rift"]')).toHaveCount(1);
    await expect(filters.locator('a[href*="sub=currency"]')).toHaveCount(1);
    await expect(luck.getByRole('button', { name: 'Rift' })).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  }
});

test('scrolling pills keep the active filter visible and each row independent', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/style-guide/components#filters', { waitUntil: 'networkidle' });
  const filters = page.locator('#filters');
  await filters.getByRole('button', { name: 'Scrolling pills', exact: true }).click();
  const types = filters.getByRole('group', { name: 'Item type' });
  const groups = filters.getByRole('group', { name: 'Special groups' });
  const selection = types.locator('[aria-pressed="true"]');
  await expect(selection).toHaveCSS('border-radius', '999px');
  await expect(types).toHaveCSS('flex-wrap', 'nowrap');
  await expect(groups).toHaveCSS('flex-wrap', 'nowrap');
  await expect
    .poll(() =>
      selection.evaluate((pill) => {
        const rect = pill.getBoundingClientRect();
        const viewport = pill.parentElement!.parentElement!.getBoundingClientRect();
        return rect.left >= viewport.left && rect.right <= viewport.right;
      }),
    )
    .toBe(true);
  const positions = () => types.evaluate((row) => row.parentElement!.scrollLeft);
  const initial = await positions();
  expect(initial).toBeGreaterThan(0);
  await filters.getByRole('button', { name: 'Scroll Special groups right' }).click();
  await expect.poll(() => groups.evaluate((row) => row.parentElement!.scrollLeft)).toBeGreaterThan(0);
  expect(await positions()).toBe(initial);
  await filters.getByRole('button', { name: 'Scroll Item type left' }).click();
  await expect.poll(positions).toBeLessThan(initial);
  await expect(selection).toContainText('Special');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
  await filters.getByRole('button', { name: 'Pills', exact: true }).click();
  await expect(types).toHaveCSS('flex-wrap', 'wrap');
  await expect(filters.getByRole('button', { name: 'Scroll Item type left' })).toHaveCount(0);
});
