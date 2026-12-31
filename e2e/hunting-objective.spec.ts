import { expect, test } from './fixtures';

const acolyte = 'location=acolyte_realm&cheese=runic_cheese&target=acolyte';
const deathbot = 'weapon=mouse_deathbot_weapon&base=stone_base';

test('a named hunt survives gear changes, ranking, comparison and a shared link', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/mice/acolyte');
  await page.getByRole('link', { name: 'Your catch rate there' }).click();
  await page.getByRole('button', { name: 'Use the best weapon and base' }).click();
  const results = page.locator('#results');
  await expect(results.getByRole('heading', { name: 'Acolyte Mouse' })).toBeVisible();
  await expect(results.locator('dd')).toHaveText(['8.30', '8.30%', '100%', '98.3%', '100%']);
  await expect(page.getByRole('link', { name: /See results .*8.30% per hunt/ })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Golden Shield' }).uncheck();
  await expect(page).toHaveURL(/target=acolyte/);
  await page.getByRole('link', { name: /Rank setups/ }).click();
  await expect(page.getByRole('radio', { name: 'One mouse' })).toBeChecked();
  await expect(results.locator('ol > li').first()).toContainText('8.30');
  await page.getByRole('link', { name: 'Compare setups' }).first().click();
  await expect(page.getByRole('combobox', { name: 'Target mouse' })).toHaveValue('Acolyte Mouse');
  await page.getByRole('combobox', { name: 'Weapon', exact: true }).fill('Mouse DeathBot');
  await page.getByRole('option', { name: /^Mouse DeathBot/ }).click();
  await expect(results).toContainText('-8.30 vs. pinned');
  await expect(results).toContainText('Try a Forgotten weapon');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Share both setups' }).click();
  await expect(page.getByText('Link copied')).toBeVisible();
  const shared = await page.evaluate(() => navigator.clipboard.readText());
  expect(shared).toContain('target=acolyte');
  expect(shared).toContain('pin=');
  expect(shared).not.toContain('own_');
  await page.goto(
    '/catch-rate-estimator?location=meadow&cheese=cheddar_cheese&type=physical&power=5000&luck=20&target=white',
  );
  await expect(page.getByRole('combobox', { name: 'Target mouse' })).toHaveValue('White Mouse');
  await page.goto(shared);
  await expect(results).toContainText('-8.30 vs. pinned');
  await expect(page.getByRole('checkbox', { name: 'Golden Shield' })).not.toBeChecked();
  await page.getByRole('button', { name: 'Restore pinned setup' }).click();
  await expect(results.locator('dd').first()).toHaveText('8.30');
});

test('zeroes never win, including in the power type view', async ({ page }) => {
  await page.goto('/best-setup?' + acolyte + '&weapons=mouse_deathbot_weapon&bases=stone_base');
  const results = page.locator('#results');
  await expect(results).toContainText('No tested setup can catch Acolyte Mouse. Try a Forgotten weapon.');
  await expect(results.locator('ol')).toHaveCount(0);
  await page.getByLabel(/Show only the best setup/).check();
  await expect(results.getByRole('button', { name: 'Include unowned equipment' })).toBeVisible();
  await results.getByRole('button', { name: 'Include unowned equipment' }).click();
  await expect(results.locator('ol > li').first()).toContainText('8.30');
  await expect(results).toContainText('100% catch if attracted');
});

test('incompatible hunts keep the target until explicitly cleared', async ({ page }) => {
  await page.goto('/catch-rate-estimator?' + acolyte + '&' + deathbot);
  await page.getByRole('combobox', { name: 'Location', exact: true }).fill('Meadow');
  await page.getByRole('option', { name: 'Meadow', exact: true }).click();
  await expect(page.locator('#results')).toContainText('Acolyte Mouse isn’t in this hunt’s sample');
  await expect(page).toHaveURL(/target=acolyte/);
  await page.getByRole('combobox', { name: 'Target mouse' }).click();
  await page.getByRole('option', { name: 'All mice' }).click();
  await expect(page).not.toHaveURL(/target=/);
});

test('a comparison checks minluck against the targeted side of the chessboard', async ({ page }) => {
  const hunt =
    'location=zugzwang_tower&stage=Technic+Knights&cheese=super_brie_cheese&charm=super_rainbow_spore_trinket&base=clockwork_base';
  const pin = encodeURIComponent(hunt + '&weapon=obvious_ambush_weapon');
  await page.goto('/catch-rate-estimator/s?' + hunt + '&weapon=blackstone_pass_weapon&target=tech_knight&pin=' + pin);
  const results = page.locator('#results');
  await expect(results).toContainText('Minluck 66 (8 short), 58 luck against this mouse');
  await expect(results).toContainText('Minluck 66 (met), 73 luck against this mouse');
});

test('a comparison shows direct costs and warns before destroying pinned equipment', async ({ page }) => {
  const hunt = 'location=meadow&cheese=cheddar_cheese';
  const compare = (weapon: string, old: string) =>
    '/catch-rate-estimator?' +
    hunt +
    '&weapon=' +
    weapon +
    '&base=stone_base&pin=' +
    encodeURIComponent(hunt + '&weapon=' + old + '&base=clockwork_base');
  await page.goto(compare('partybot_weapon', 'mouse_deathbot_weapon'));
  const results = page.locator('#results');
  await expect(results).toContainText('Craft with 1 × DeathBot Parts, 1 × Party Hat');
  await expect(results).toContainText('Smashing Mouse DeathBot for DeathBot Parts destroys the pinned item.');
  await expect(results).toContainText('Meadow — 4,250 gold');
  await page.goto(compare('mutated_venus_mouse_trap_weapon', 'venus_mouse_trap_weapon'));
  await expect(results).toContainText('This uses up the pinned weapon.');
});

test('a gold task overrides a saved mouse goal and keeps the cost boundary visible', async ({ page }) => {
  await page.goto('/best-setup?' + acolyte);
  await expect(page.getByRole('radio', { name: 'One mouse' })).toBeChecked();
  await page.goto('/best-setup?aim=gold');
  await expect(page.getByRole('radio', { name: 'Most gold' })).toBeChecked();
  await expect(page.getByText(/Gold from catches before/)).toBeVisible();
  await expect(page).not.toHaveURL(/target=acolyte/);
});

test('at double text size the named chance stays intact and ranked gear fits a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 840 });
  for (const tool of ['catch-rate-estimator', 'best-setup']) {
    await page.goto(
      '/' +
        tool +
        '?' +
        acolyte +
        (tool === 'catch-rate-estimator'
          ? '&weapon=chrome_floating_forgotten_upgraded_weapon&base=upgraded_denture_base'
          : ''),
    );
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    if (tool === 'catch-rate-estimator') {
      const figure = page.locator('#results dd').first();
      await expect(figure).toHaveText('8.30');
      expect(
        await figure.evaluate(
          (el) => el.getBoundingClientRect().height <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)),
        ),
      ).toBe(true);
    } else {
      await expect(page.locator('#results ol > li').first()).toContainText('8.30');
      const goals = page.getByRole('radiogroup', { name: 'Aim for' }).getByRole('radio');
      expect(await goals.evaluateAll((buttons) => buttons.every((el) => el.scrollWidth <= el.clientWidth))).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});
