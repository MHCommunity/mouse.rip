import { expect, test } from './fixtures';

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
