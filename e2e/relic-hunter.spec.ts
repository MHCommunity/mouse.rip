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
