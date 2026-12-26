import { expect, relicHunter, test } from './fixtures';

test('names where she is, links to it, and says how fresh that is', async ({ page }) => {
  await page.goto('/relic-hunter');
  const card = page.getByRole('status').filter({ hasText: 'Last seen' });
  await expect(card.getByRole('link', { name: 'Laboratory' })).toHaveAttribute('href', '/locations/laboratory');
  await expect(card).toContainText('Last seen 20 minutes ago');
});

test('a failed load offers another try', async ({ page, consoleErrors }) => {
  // Down until the button is pressed, not for one request: a development server loads the card twice.
  let down = true;
  await page.route('https://api.mouse.rip/relic-hunter', (route) =>
    down ? route.fulfill({ status: 503, body: 'down' }) : route.fulfill({ json: relicHunter() }),
  );
  await page.goto('/relic-hunter');
  const retry = page.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible();
  down = false;
  await retry.click();
  await expect(page.getByRole('status').getByRole('link', { name: 'Laboratory' })).toBeVisible();
  // The browser logs the 503 itself.
  consoleErrors.splice(0);
});

test('an old sighting is marked after reset and a bad refresh can be retried', async ({ page }) => {
  const before = '2026-02-04T23:59:00Z';
  await page.clock.install({ time: new Date(before) });
  let answer: unknown = { ...relicHunter(), last_seen: before };
  await page.route('https://api.mouse.rip/relic-hunter', (route) => route.fulfill({ json: answer }));
  await page.goto('/relic-hunter');
  const card = page.getByRole('status').filter({ hasText: 'Laboratory' });
  await expect(card).toContainText('Last seen just now');
  answer = { error: 'temporarily unavailable' };
  await page.clock.fastForward(61_000);
  await expect(card).toContainText(/before the daily reset/);
  answer = { id: 'unknown', name: 'Unknown', last_seen: null };
  await card.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No sighting reported yet.')).toBeVisible();
  await expect(card).toHaveCount(0);
});

test('sightings and riddles use the public route and artwork for game location IDs', async ({ page }) => {
  await page.route('https://api.mouse.rip/relic-hunter', (route) =>
    route.fulfill({ json: { ...relicHunter(), id: 'desert_warpath', name: 'Fiery Warpath' } }),
  );
  await page.goto('/relic-hunter');
  const card = page.getByRole('status').filter({ hasText: 'Last seen' });
  await expect(card.getByRole('link', { name: 'Fiery Warpath' })).toHaveAttribute('href', '/locations/fiery-warpath');
  await expect(card.locator('img')).toHaveAttribute('src', /locations\/fiery-warpath.png/);
  await expect(page.getByRole('heading', { name: 'Crystal Library' }).getByRole('link')).toHaveAttribute(
    'href',
    '/locations/crystal-library',
  );
});

test('riddles accept unpunctuated names and a clue in the same search', async ({ page }) => {
  await page.goto('/relic-hunter');
  const input = page.getByRole('searchbox', { name: 'Find a riddle' });
  await input.fill('ss huntington');
  await expect(page.getByRole('heading', { name: 'S.S. Huntington IV' })).toBeVisible();
  await input.fill('balacks');
  await expect(page.getByText(/darkened grotto/)).toBeVisible();
  await input.fill('balacks lich');
  await expect(page.getByText(/darkened grotto/)).toHaveCount(0);
  await expect(page.getByText(/most powerful of Lich mice/)).toBeVisible();
  await input.fill('King’s Arms');
  await expect(page.getByRole('heading', { name: "King's Arms" })).toBeVisible();
});
