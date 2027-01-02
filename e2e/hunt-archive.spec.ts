import { readFile } from 'node:fs/promises';
import { archiveId } from '../tests/fixtures/hunt-archive';
import { expect, test } from './fixtures';

const endpoint = 'https://api.mouse.rip/history/manifest';

test('archive totals, missing months and partial coverage stay distinct across views', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(endpoint) || request.url().startsWith('https://data.mouse.rip/'))
      requests.push(request.url());
  });
  await page.goto('/data#snapshot=' + archiveId);
  const main = page.getByRole('main');
  await expect(main.getByText('7,220')).toBeVisible();
  await expect(main.getByText('5,117')).toBeVisible();
  await expect(main.getByText('No records')).toBeVisible();
  const feb = main.getByRole('listitem').filter({ hasText: 'Feb' });
  await expect(feb).toContainText('Catches 0');
  await expect(feb).toContainText('29/29');
  await main.getByText('Dates without records (31)').press('Enter');
  await expect(main.getByText(/2020-01-01, 2020-01-02/)).toBeVisible();
  const year = main.getByRole('combobox', { name: 'Year' });
  await year.selectOption('2019');
  await expect(main.getByText('Partial, 2/31')).toBeVisible();
  await main.getByRole('button', { name: 'Downloads' }).press('Enter');
  await main.getByText('Loot by mouse', { exact: false }).first().click();
  await expect(main.getByRole('link', { name: /Loot by mouse, Part 16/ })).toHaveAttribute(
    'href',
    'https://data.mouse.rip/mhct/snapshots/' + archiveId + '/mouse-loot/part-16.json.gz',
  );
  await expect(main.getByRole('link', { name: /Manifest and SHA/ })).toHaveAttribute(
    'href',
    endpoint + '?snapshot=' + archiveId,
  );
  await main.getByRole('button', { name: 'Overview' }).click();
  await expect(year).toHaveValue('2019');
  expect(requests).toEqual([endpoint + '?snapshot=' + archiveId]);
});

test('a malformed snapshot link waits for a choice and a failed manifest can be retried', async ({ page }) => {
  let calls = 0;
  await page.route(endpoint, (route) => {
    calls++;
    return calls === 1 ? route.fulfill({ json: {} }) : route.fallback();
  });
  await page.goto('/data#snapshot=bad');
  await expect(page.getByText(/invalid snapshot ID/)).toBeVisible();
  expect(calls).toBe(0);
  await page.getByRole('button', { name: 'Open latest snapshot' }).click();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('7,220')).toBeVisible();
  expect(calls).toBe(2);
});

test('archive counts and downloads fit a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 690 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/data');
  await expect(page.getByText('No records')).toBeVisible();
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(await fits()).toBe(true);
  await page.getByRole('button', { name: 'Downloads' }).click();
  await page.getByText('Column order').click();
  await page.getByText('Drop rates by setup', { exact: false }).first().click();
  await expect(page.getByRole('link', { name: /Drop rates by setup, Part 16/ })).toBeVisible();
  expect(await fits()).toBe(true);
});

test('an expired pin cannot silently switch to a new snapshot', async ({ page, consoleErrors }) => {
  await page.route(endpoint + '?snapshot=' + archiveId, (route) =>
    route.fulfill({ status: 404, json: { error: { code: 'not_found' } } }),
  );
  await page.goto('/data#snapshot=' + archiveId);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('expired');
  await expect(page.getByText('7,220')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open latest snapshot' }).click();
  await expect(page.getByText('7,220')).toBeVisible();
  // Chromium reports the intentional 404 as a resource error.
  const error = consoleErrors.findIndex((text) => text.startsWith('Failed to load resource:') && text.includes('404'));
  if (error >= 0) consoleErrors.splice(error, 1);
});

test('an unpublished archive offers a retry instead of zero counts', async ({ page, consoleErrors }) => {
  await page.route(endpoint, (route) => route.fulfill({ status: 503, json: { error: { code: 'unavailable' } } }), {
    times: 1,
  });
  await page.goto('/data');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('unavailable');
  await expect(page.getByText('Contributed hunts')).toHaveCount(0);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('7,220')).toBeVisible();
  const error = consoleErrors.findIndex((text) => text.startsWith('Failed to load resource:') && text.includes('503'));
  if (error >= 0) consoleErrors.splice(error, 1);
});

test('archive downloads include just the displayed months and leave missing counts empty', async ({ page }) => {
  await page.goto('/data');
  await page.getByRole('combobox', { name: /Year/ }).selectOption('2020');
  for (const format of ['csv', 'json']) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: format.toUpperCase(), exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('mhct-hunts-2020-01-to-2020-03.' + format);
    const contents = await readFile(await download.path(), 'utf8');
    if (format === 'csv') {
      expect(contents).toContain(archiveId + ',1,2020-01,missing,0,,\r\n');
      expect(contents).toContain(archiveId + ',1,2020-02,complete,29,1000,0');
      expect(contents).not.toContain('2019-12');
    } else {
      const rows = JSON.parse(contents);
      expect(rows).toHaveLength(3);
      expect(rows[0].catches).toBeNull();
      expect(rows[1].catches).toEqual(0);
    }
  }
});

test('the overview plots all months independently of the table year', async ({ page }) => {
  await page.goto('/data');
  const graph = page.getByRole('region', { name: 'Full hunt history' });
  await expect(graph).toContainText('Dec 2019 – Mar 2020 · 4 months');
  await expect(graph.locator('svg path')).toHaveCount(2);
  const slider = graph.getByRole('slider');
  await expect(slider).toHaveAttribute('aria-valuetext', /Mar 2020.*Contributed hunts 6,200.*Successful catches 5,100/);
  await page.getByRole('combobox', { name: 'Year' }).selectOption('2019');
  await expect(slider).toHaveAttribute('max', '3');
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext', /Dec 2019 · 2 days recorded.*hunts 20.*catches 17/);
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', /Jan 2020.*No archive records/);
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', /Feb 2020.*hunts 1,000.*catches 0/);
});
