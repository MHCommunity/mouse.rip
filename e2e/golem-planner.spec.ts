import { expect, picked, test } from './fixtures';
import { hydrated } from './hydrated';

test('a batch of golems shows its haul, the parts it is short, and the golems a reward takes', async ({ page }) => {
  await page.goto('/golem-planner', { waitUntil: 'networkidle' });
  await hydrated(page);
  const results = page.locator('#results');
  await expect(results.getByRole('heading')).toHaveText('Level 1 golem');
  await expect(page.getByLabel('How many')).toBeHidden();
  await expect(page.getByLabel('Heads')).toBeHidden();
  await expect(page.getByLabel('Magical Holiday Hats')).toBeHidden();

  const destination = page.getByRole('combobox', { name: 'Send them to' });
  await destination.fill('Meadow');
  await page.getByRole('option', { name: 'Meadow', exact: true }).click();
  await picked(page);
  await page.getByLabel('Golem level', { exact: true }).fill('6');
  await page.getByLabel('Heads').fill('2');
  await page.getByLabel('Torsos').fill('3');
  await page.getByLabel('Limbs').fill('9');
  await page.getByLabel('Magical Holiday Hats').fill('1');

  // Two heads and nine limbs build two golems, each bringing back 3 Hailstone at level 6.
  await expect(results.getByRole('heading')).toHaveText('2 golems to Meadow');
  await expect(results.locator('dd')).toHaveText(['6', '12', '15 hours']);
  await page.getByLabel('Golems to send').fill('3');
  await expect(results).toContainText('You need 1 Snow Golem Head and 3 Snow Golem Limbs more');

  const haul = page.getByRole('region', { name: 'Rewards per golem from Meadow' });
  await expect(haul.getByRole('row').filter({ hasText: 'Magical Holiday Hat' })).toContainText('30');

  await page.getByRole('combobox', { name: 'Item you want' }).fill('SUPER|brie+');
  await page.getByRole('option', { name: 'SUPER|brie+', exact: true }).click();
  await page.getByLabel('How many').fill('100');
  const target = page.getByRole('region', { name: 'Golems for SUPER|brie+' });
  // A hat and a scarf give 3 + 30 + 15 a golem, so 100 takes 3 golems.
  await expect(target.getByRole('row').filter({ hasText: 'With a hat and a scarf' })).toContainText('3');
  await expect(page.getByRole('region', { name: 'Locations that give SUPER|brie+' })).toContainText('Town of Gnawnia');
});

test('the reward track and level table follow what has been claimed and saved', async ({ page }) => {
  await page.goto('/golem-planner', { waitUntil: 'networkidle' });
  await hydrated(page);
  await expect(page.getByLabel('Golems claimed so far')).toBeHidden();
  await page.getByText('Reward track milestones').click();
  await page.getByLabel('Golems claimed so far').fill('12');
  const track = page.getByRole('region', { name: 'Reward track' });
  await expect(track.getByRole('row').filter({ hasText: 'Queso Quenched Cinnamon Tree Trap' })).toContainText(
    '3 golems to go',
  );
  await page.getByLabel('Reinforced Ice Shards you have').fill('264');
  await expect(page.getByText('Your shards raise your golems to level 10 (264 shards).')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Golems claimed so far')).toBeVisible();
  await expect(page.getByLabel('Golems claimed so far')).toHaveValue('12');
  await page.getByLabel('Golems claimed so far').clear();
  await expect(page.getByLabel('Golems claimed so far')).toBeFocused();
  await page.getByLabel('Golem level', { exact: true }).fill('100');
  await expect(page.getByLabel('Reinforced Ice Shards you have')).toBeHidden();
  await expect(page.getByText(/Level 101 takes/)).toHaveCount(0);
});

test('Hailstone needs no destination', async ({ page }) => {
  await page.goto('/golem-planner', { waitUntil: 'networkidle' });
  await hydrated(page);
  await page.getByRole('combobox', { name: 'Item you want' }).fill('Hailstone');
  await page.getByRole('option', { name: 'Hailstone', exact: true }).click();
  await page.getByLabel('How many').fill('12');
  await expect(page.getByText(/Hailstone from any destination/)).toContainText('to guarantee 12');
});
