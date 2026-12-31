import type { Page } from '@playwright/test';
import { expect, picked, test } from './fixtures';
import { hydrated } from './hydrated';

test('a pump upgrade fills the goal, compares cheeses and keeps a custom goal when changing levels', async ({
  page,
}) => {
  await page.goto('/queso-pump-calculator', { waitUntil: 'networkidle' });
  const level = page.getByRole('combobox', { name: 'Pump level' });
  const goal = page.getByLabel('Nachore wanted');
  await level.selectOption('6');
  await page.getByRole('button', { name: 'Use level 7 cost (1,000 Nachore)' }).click();
  await expect(goal).toHaveValue('1000');
  await page.getByLabel(/Magic Essence/).check();
  const results = page.locator('#results');
  await expect(results.getByRole('heading')).toHaveText('Use Hot Queso');
  await expect(results.locator('dd')).toHaveText(['307', '5,681']);
  await expect(page.getByRole('row').filter({ hasText: 'Best' })).toContainText('307');
  await page.getByLabel('River', { exact: true }).fill('95');
  await page.getByLabel('Plains', { exact: true }).fill('85');
  await page.getByLabel('Quarry', { exact: true }).fill('75');
  await expect(results.locator('dd')).toHaveText(['487', '8,142']);
  await page.getByText('Rates by cheese', { exact: true }).click();
  await page.getByRole('group', { name: 'Cantera Quarry' }).getByLabel('Hot Queso', { exact: true }).fill('0');
  await expect(results.getByRole('heading')).not.toHaveText('Use Hot Queso');
  await page.getByRole('button', { name: 'Reset catch rates' }).click();
  await expect(results.locator('dd')).toHaveText(['307', '5,681']);
  await goal.fill('650');
  await level.selectOption('10');
  await expect(goal).toHaveValue('650');
  await expect(page.getByRole('button', { name: /Use level/ })).toHaveCount(0);
});

test('changing a floor keeps the next Eclipse and the shared address in sync', async ({ page }) => {
  await page.goto('/valour-rift-floors?floor=7', { waitUntil: 'networkidle' });
  const values = page.locator('main dl dd');
  await expect(values).toHaveText(['7', '8']);
  await page.getByRole('button', { name: 'Next floor' }).click();
  await expect(values).toHaveText(['8', '16']);
  await expect(page.locator('li[aria-current=step]')).toContainText('Eclipse');
  await expect(page).toHaveURL(/floor=8$/);
  await page.getByRole('button', { name: 'Previous floor' }).click();
  await expect(values).toHaveText(['7', '8']);
  await page.getByLabel('Current floor').fill('1');
  await expect(page.getByRole('button', { name: 'Previous floor' })).toBeDisabled();
});

test('the essence summary counts leftovers once and clearing returns focus to Aleth', async ({ page }) => {
  await page.goto('/essence-calculator', { waitUntil: 'networkidle' });
  const aleth = page.getByLabel('Aleth', { exact: true });
  await aleth.fill('10');
  const result = page.getByRole('region', { name: 'After crafting' });
  await expect(result.getByRole('listitem')).toHaveText([/Cynd\s*1/, /Aleth\s*1/]);
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(aleth).toBeFocused();
  await expect(result.getByRole('listitem')).toHaveCount(0);
});

test('the style guide changes the real pump example in both themes', async ({ page }) => {
  await page.goto('/style-guide', { waitUntil: 'networkidle' });
  const palette = page.locator('#palette');
  const level = palette.getByRole('combobox', { name: 'Pump level' });
  await level.selectOption('6');
  await expect(palette.locator('dd')).toHaveText(['30', '1,000']);
  await palette.getByRole('button', { name: 'Night' }).click();
  await expect(level).toHaveValue('6');
  await level.selectOption('10');
  await expect(palette.locator('dd')).toHaveText(['200', 'Max']);
});

async function pick(page: Page, label: string, text: string) {
  await page.getByRole('combobox', { name: label, exact: true }).fill(text);
  await page
    .getByRole('option', { name: new RegExp(text, 'i') })
    .first()
    .click();
  await picked(page);
}

test('a phone can jump between the trap and a live night estimate', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/fort-rox-calculator', { waitUntil: 'networkidle' });
  await expect(page.locator('#results')).toContainText('Choose a Shadow or Arcane weapon and a base.');
  await pick(page, 'Shadow weapon', 'Dark Magic Mirror');
  await expect(page.locator('#results')).toContainText('Choose a base.');
  await pick(page, 'Base', 'Clockwork');
  const results = page.locator('#results');
  await expect(results.locator('dd')).toHaveCount(2);
  await page.getByRole('link', { name: 'See results' }).click();
  await expect(results).toBeFocused();
  const phases = page.getByRole('table').filter({ hasText: 'Twilight' }).first();
  await expect(phases).toBeVisible();
  expect(await phases.evaluate((table) => table.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(results.getByRole('heading')).toBeInViewport();
  await results.getByRole('link', { name: 'Edit setup' }).click();
  await expect(page.locator('#setup')).toBeFocused();
  await page.getByLabel(/Wall health now/).fill('0');
  await expect(results).toContainText('Your wall has no health left');
  await expect(results.locator('dd')).toHaveCount(0);
});

test('the islands summary and table follow the selected board', async ({ page }) => {
  await page.goto('/floating-islands-calculator', { waitUntil: 'networkidle' });
  await page.getByLabel('Trap power').fill('17631');
  await page.getByLabel('Trap luck').fill('82');
  const glass = page.locator('#results dd').first();
  const before = await glass.innerText();
  await page.getByRole('combobox', { name: 'Tile 2', exact: true }).selectOption('ore');
  await expect(glass).not.toHaveText(before);
  await page.getByRole('link', { name: 'Compare retreat points' }).click();
  await expect(page.locator('#breakdown')).toBeFocused();
  await expect(page.getByRole('region', { name: 'Drops by retreat' })).toContainText(await glass.innerText());
});

test('a sand shortfall updates while the hunt estimate stays in place', async ({ page }) => {
  await page.goto('/bristle-woods-sand-calculator', { waitUntil: 'networkidle' });
  await pick(page, 'Weapon', 'Timesplit');
  await pick(page, 'Base', 'Clockwork');
  const result = page.locator('#results');
  const sand = page.getByLabel('Your Time Sand');
  await sand.fill('0');
  await expect(result).toContainText('You need about');
  const expected = await result.locator('dd').last().innerText();
  await sand.fill(expected.replaceAll(',', ''));
  await expect(result).toContainText('covers the expected cost');
  await expect(result.locator('dd').last()).toHaveText(expected);
});

test('the Furoma Rift cheese choices follow the battery range', async ({ page }) => {
  await page.goto('/furoma-rift-calculator', { waitUntil: 'networkidle' });
  await pick(page, 'Weapon', 'Timesplit');
  await pick(page, 'Base', 'Clockwork');
  await page.getByRole('combobox', { name: 'Enter at' }).selectOption('4');
  await page.getByRole('combobox', { name: 'Retreat after' }).selectOption('3');
  await expect(page.getByRole('combobox', { name: /^Battery \d+$/ })).toHaveCount(2);
  await expect(page.locator('#results')).toContainText('Enter at battery 4 and retreat after battery 3');
  await expect(page.getByRole('region', { name: 'Battery levels', exact: true }).locator('tbody tr')).toHaveCount(3);
  const rate = page.getByLabel('Enerchi per hunt', { exact: true });
  await rate.fill('0');
  await expect(page.locator('#results')).toContainText('At zero Enerchi');
  await rate.fill('3.8');
  await expect(page.locator('#results')).toContainText('about 69 hunts');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(rate).toHaveValue('3.8');
  await page.getByLabel('Golden Shield').click();
  await expect(rate).toHaveValue('');
});

test('Moussu Picchu keeps phase odds but drops the climb estimate with a Storm Condenser', async ({ page }) => {
  await page.goto('/moussu-picchu-calculator', { waitUntil: 'networkidle' });
  await pick(page, 'Arcane weapon (Windy Cheese)', 'Event Horizon');
  await pick(page, 'Shadow weapon (Rainy Cheese)', 'Dark Magic Mirror');
  await pick(page, 'Draconic weapon (Dragonvine Cheese)', 'Dragon Slayer');
  await pick(page, 'Base', 'Forecaster');
  await expect(page.locator('#results dd')).toHaveCount(2);
  const hunts = page.locator('#results dd').first();
  const before = Number((await hunts.innerText()).replaceAll(',', ''));
  await page.getByLabel('Add one Dragon Scale per drop').check();
  await expect(page.locator('#results')).toContainText('This includes the bonus');
  expect(Number((await hunts.innerText()).replaceAll(',', ''))).toBeLessThan(before);
  await pick(page, 'Base', 'Storm Condenser');
  await expect(page.locator('#results')).toContainText('stops wind and rain from rising');
  await expect(page.locator('#results dd')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Catch rate by phase', exact: true }).getByRole('table')).toBeVisible();
});

test('long trap names wrap in the picker on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('/moussu-picchu-calculator', { waitUntil: 'networkidle' });
  const name = 'Chrome Dragon Slayer Cannon';
  const trap = page.getByRole('combobox', { name: /Draconic weapon/ });
  await trap.fill('Dragon Slayer');
  const choice = page.getByRole('option', { name, exact: true });
  const text = choice.getByText(name, { exact: true });
  await expect(text).toBeVisible();
  expect(await text.evaluate((label) => label.scrollWidth <= label.clientWidth)).toBe(true);
  await choice.click();
  await picked(page);
  await expect(trap).toHaveValue(name);
});

test('a saved Prestige setup restores its floor, keeps Bristle Woods charms and can be undone', async ({ page }) => {
  await page.goto(
    '/catch-rate-estimator?location=rift_furoma&stage=Pagoda&cheese=brie_string_cheese&weapon=multi_crystal_laser_weapon&base=valour_rift_prestige_base&umbra=100',
  );
  await expect(page.getByLabel(/Highest Umbra floor/)).toHaveValue('100');
  await page.getByRole('button', { name: 'Save setup', exact: true }).click();
  await page.getByLabel('Setup name').fill('Pagoda');
  await page.getByLabel('Setup name').press('Enter');
  await expect(page.getByText('Saved on this device')).toBeVisible();

  await page.goto('/furoma-rift-calculator', { waitUntil: 'networkidle' });
  const rate = page.getByLabel('Enerchi per hunt', { exact: true });
  await rate.fill('3.8');
  await pick(page, 'Load saved gear', 'Pagoda');
  await expect(page.getByText('Loaded Pagoda.')).toBeVisible();
  await expect(rate).toHaveValue('');
  const floor = page.getByLabel('Highest Umbra floor');
  await expect(floor).toHaveValue('100');
  const catches = page.locator('td[data-label="Catch rate"]').last();
  // The table includes the 85% attraction rate for Brie String Cheese.
  await expect(catches).toHaveText('57.6%');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(rate).toHaveValue('3.8');
  await expect(floor).toHaveCount(0);
  await pick(page, 'Load saved gear', 'Pagoda');
  await floor.fill('0');
  await expect(catches).toHaveText('27.2%');
  await floor.fill('100');
  await page.getByText(/More auras and codexes/).click();
  await page.getByRole('button', { name: 'Select all codexes and pages' }).click();
  await expect(page.getByText('More auras and codexes (2)')).toBeVisible();
  await expect(floor).toHaveValue('100');
  await page.getByLabel('Luck', { exact: true }).fill('-4');
  await page.getByLabel('Power bonus %').fill('-5');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByLabel('Luck', { exact: true })).toHaveValue('-4');
  await expect(page.getByLabel('Power bonus %')).toHaveValue('-5');
  await expect(floor).toHaveValue('100');

  await page.goto('/bristle-woods-sand-calculator', { waitUntil: 'networkidle' });
  await pick(page, 'Load saved gear', 'Pagoda');
  await expect(floor).toHaveValue('100');
  await expect(page.getByRole('combobox', { name: /Charm to catch/ })).toHaveValue('Rift Antiskele Charm');
});

for (const [route, table] of [
  ['fort-rox', 'Night phases'],
  ['moussu-picchu', 'Catch rate by phase'],
]) {
  test(route + ' applies the Hailstone floor and only offers relevant pages', async ({ page }) => {
    await page.goto('/' + route + '-calculator', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(page.locator('#results dd')).toHaveCount(2);
    await pick(page, 'Base', 'Hailstone Singularity');
    const region = page.getByRole('region', { name: table, exact: true }).getByRole('table');
    const before = await region.innerText();
    await page.getByLabel('Highest Umbra floor').fill('100');
    await expect.poll(() => region.innerText()).not.toBe(before);
    await page.getByText(/More auras and codexes/).click();
    await expect(page.getByLabel('Magic Page')).toBeVisible();
    await expect(page.getByLabel('Noble Page')).toBeVisible();
    await expect(page.getByLabel('Dusty Page')).toHaveCount(0);
    await expect(page.getByLabel('Melee Page')).toHaveCount(0);
  });
}

test.describe('touch input', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  test('the results link stays in view after choosing a base with a tap', async ({ page }) => {
    await page.goto('/fort-rox-calculator', { waitUntil: 'networkidle' });
    const jump = page.getByRole('link', { name: /See results/ });
    await expect(jump).toHaveCount(0);
    for (const [label, text] of [
      ['Shadow weapon', 'Dark Magic Mirror'],
      ['Base', 'Clockwork'],
    ]) {
      const picker = page.getByRole('combobox', { name: label, exact: true });
      await picker.tap();
      await picker.fill(text);
      await page
        .getByRole('option', { name: new RegExp(text) })
        .first()
        .tap();
      await picked(page);
      await expect(picker).toHaveAttribute('aria-expanded', 'false');
    }
    await expect(jump).toContainText('Howlite');
    await expect(jump).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#results [role=status]')).toHaveText(/Tonight’s estimate, [\d,]+ Howlite\./);
    await jump.tap();
    await expect(page.locator('#results')).toBeFocused();
    await page.getByLabel('Wall health now').fill('0');
    await expect(jump).toHaveCount(0);
  });
});

test('undoing island gear restores the entered boss rate and keeps later tile edits', async ({ page }) => {
  await page.goto('/floating-islands-calculator', { waitUntil: 'networkidle' });
  const rate = page.getByLabel(/Warden catch rate/);
  await rate.fill('48');
  const example = page.getByRole('button', { name: 'Try an example' });
  await example.click();
  await expect(rate).toHaveValue('');
  await expect(page.locator('#results dd')).toHaveCount(2);
  const tile = page.getByRole('combobox', { name: 'Tile 2', exact: true });
  await tile.selectOption('ore');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(example).toBeFocused();
  await expect(page.getByLabel('Trap power')).toHaveValue('');
  await expect(rate).toHaveValue('48');
  await expect(tile).toHaveValue('ore');
});

test('Start over hands keyboard focus to Undo, Undo hands it back, and a gear load leaves no second Undo', async ({
  page,
}) => {
  await page.goto('/fort-rox-calculator', { waitUntil: 'networkidle' });
  await hydrated(page);
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  const shadow = page.getByRole('combobox', { name: 'Shadow weapon', exact: true });
  await page.getByRole('button', { name: 'Try an example' }).click();
  await expect(page.getByText('Loaded example gear.')).toBeVisible();
  await expect(shadow).toHaveValue(/^Dark Magic Mirror/);
  await expect(undo).toHaveCount(1);

  const startOver = page.getByRole('button', { name: 'Start over' });
  await startOver.focus();
  await page.keyboard.press('Enter');
  await expect(shadow).toHaveValue('');
  // The gear loader's own Undo would only put back the gear from before the example, so it goes with the gear.
  await expect(page.getByText('Loaded example gear.')).toHaveCount(0);
  await expect(undo).toHaveCount(1);
  await expect(page.getByRole('status').filter({ hasText: 'Cleared.' })).toBeVisible();
  await expect(undo).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(shadow).toHaveValue(/^Dark Magic Mirror/);
  await expect(startOver).toBeFocused();
  await expect(undo).toHaveCount(0);
});

test('a Furoma Rift gear load can’t be undone once the trap has changed', async ({ page }) => {
  await page.goto('/furoma-rift-calculator', { waitUntil: 'networkidle' });
  await hydrated(page);
  const rate = page.getByLabel('Enerchi per hunt', { exact: true });
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  await rate.fill('3,8');
  await expect(rate).toHaveValue('3.8');
  await page.getByRole('button', { name: 'Try an example' }).click();
  await expect(rate).toHaveValue('');
  await expect(undo).toHaveCount(1);
  // Undo would put back 3.8 Enerchi per hunt, which was measured without this charm.
  await pick(page, 'Charm', 'Rift Vacuum');
  await expect(undo).toHaveCount(0);
  await expect(page.getByText('Loaded example gear.')).toHaveCount(0);
  await expect(rate).toHaveValue('');
});

test('Queso rates by cheese stay open while the last one is cleared, and a goal of 1,000 is kept', async ({ page }) => {
  await page.goto('/queso-pump-calculator', { waitUntil: 'networkidle' });
  await hydrated(page);
  const rates = page.locator('details').filter({ hasText: 'Rates by cheese' });
  await page.getByText('Rates by cheese', { exact: true }).click();
  const mild = page.getByRole('group', { name: 'Prickly Plains' }).getByLabel('Mild Queso', { exact: true });
  await mild.fill('5');
  await mild.press('Backspace');
  await expect(mild).toHaveValue('');
  await expect(rates).toHaveAttribute('open', '');
  await expect(mild).toBeVisible();
  await expect(mild).toBeFocused();
  await mild.fill('72,5');
  await expect(mild).toHaveValue('72.5');

  const goal = page.getByLabel('Nachore wanted');
  await goal.fill('1,000');
  await expect(goal).toHaveValue('1000');
  await expect(page.locator('#results').getByRole('heading')).toHaveText(/^Use /);
  await goal.fill('12.5');
  await expect(goal).toHaveValue('1000');
  await expect(page.getByRole('alert').filter({ hasText: 'Whole numbers only.' })).toBeVisible();

  await page.reload({ waitUntil: 'networkidle' });
  await expect(goal).toHaveValue('1000');
  await expect(mild).toHaveValue('72.5');
  // Opened for the rate saved on the last visit.
  await expect(rates).toHaveAttribute('open', '');
});

test('essences put back from the last visit are not read out until the first edit', async ({ page }) => {
  await page.goto('/essence-calculator', { waitUntil: 'networkidle' });
  await hydrated(page);
  const aleth = page.getByLabel('Aleth', { exact: true });
  await aleth.fill('10');
  const result = page.getByRole('region', { name: 'After crafting' });
  await expect(result.getByRole('status')).toHaveText('1 Cynd and 1 Aleth');

  await page.reload({ waitUntil: 'networkidle' });
  await expect(aleth).toHaveValue('10');
  // The sentence is on the page, but its paragraph is not a live region yet, so putting it there said nothing.
  const sentence = result.locator('p.sr-only');
  await expect(sentence).toHaveText('1 Cynd and 1 Aleth');
  await expect(sentence).not.toHaveAttribute('role');
  await expect(result.getByRole('status')).toHaveCount(0);

  await aleth.fill('12');
  await expect(result.getByRole('status')).toHaveText('1 Cynd and 1 Ber');
});
