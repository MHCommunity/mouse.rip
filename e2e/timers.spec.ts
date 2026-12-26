import { expect, test, timers } from './fixtures';

test('Seasonal Garden keeps both parentheses with the power type on phones', async ({ page }) => {
  const data = timers();
  const garden = {
    id: 'seasonal_garden',
    name: 'Seasonal Garden',
    current: { ...data.locations[0].current, name: 'Fall', power_type: 'shadow' },
    upcoming: [],
  };
  await page.route('https://api.mouse.rip/timers', (route) =>
    route.fulfill({ json: { ...data, locations: [...data.locations, garden] } }),
  );
  await page.setViewportSize({ width: 384, height: 800 });
  await page.goto('/');
  const power = page.getByText('(Shadow)', { exact: true });
  await expect(power).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await power.evaluate((label) => label.getClientRects().length)).toBe(1);
});

test('timers come back by themselves after a failed first load', async ({ page, consoleErrors }) => {
  let calls = 0;
  await page.route('https://api.mouse.rip/timers', (route) =>
    calls++ === 0 ? route.fulfill({ status: 503, body: 'down' }) : route.fulfill({ json: timers() }),
  );
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByText('Location timers are unavailable right now.')).toBeVisible();
  // The clock ticks every 30 seconds, and a tick with nothing loaded tries again.
  await page.clock.fastForward(31_000);
  await expect(page.getByText('Forbidden Grove')).toBeVisible();
  // The browser logs the 503 itself.
  consoleErrors.splice(0);
});

test('a timers response that has changed shape counts as unavailable, not a crash', async ({ page }) => {
  await page.route('https://api.mouse.rip/timers', (route) => route.fulfill({ json: { locations: 'soon' } }));
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByText('Location timers are unavailable right now.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the home page writes out when each stage ends and when the day resets', async ({ page }) => {
  await page.goto('/');
  const card = page.getByRole('link', { name: /Forbidden Grove/ });
  await expect(card).toContainText(/ends in 2h 0m\s*\(\w{3} \d{1,2}:\d{2}/);
  await expect(page.getByText(/Daily reset in 10h 0m \(\w{3} \d{1,2}:\d{2}/)).toBeVisible();
});

test('expired timers never show a past reset or a blank list while refreshing', async ({ page }) => {
  const data = timers();
  await page.clock.install({ time: new Date(data.now) });
  await page.route('https://api.mouse.rip/timers', (route) => route.fulfill({ json: data }));
  await page.goto('/');
  await expect(page.getByText('Forbidden Grove')).toBeVisible();
  await page.clock.fastForward(27 * 3_600_000);
  await expect(page.getByText(/Daily reset in/)).toHaveCount(0);
  await expect(page.getByText('Location timers are unavailable right now.')).toBeVisible();
});
