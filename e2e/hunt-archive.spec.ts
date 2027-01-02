import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { archiveId, overviewFixture } from '../tests/fixtures/hunt-archive';
import { expect, test } from './fixtures';

const endpoint = 'https://api.mouse.rip/history/manifest';

test('archive totals, missing months and partial coverage stay distinct across views', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(endpoint) || request.url().startsWith('https://mhct-history.mouse.rip/'))
      requests.push(request.url());
  });
  await page.goto('/mhct-archive#snapshot=' + archiveId);
  const main = page.getByRole('main');
  await expect(main.getByText('7,220')).toBeVisible();
  await expect(main.getByText(/Gaps in submissions/)).toHaveCount(0);
  const snapshot = main.getByRole('link', { name: 'Link to this snapshot' });
  await expect(snapshot).toHaveAttribute('href', '#snapshot=' + archiveId);
  await expect(snapshot.locator('+ span')).toHaveText('2019-12-30 to 2020-03-31 UTC');
  await expect(main.getByText('5,117')).toBeVisible();
  await expect(main.getByText('No records', { exact: true })).toBeVisible();
  const feb = main.getByRole('listitem').filter({ hasText: 'Feb' });
  await expect(feb).toContainText('Catches 0');
  await expect(feb).toContainText('29/29');
  await main.getByText('Dates without records (31)').press('Enter');
  await expect(main.getByText(/2020-01-01, 2020-01-02/)).toBeVisible();
  const year = main.getByRole('combobox', { name: 'Year' });
  await year.selectOption('2019');
  await expect(main.getByText('Partial, 2/31')).toBeVisible();
  await snapshot.locator('..').getByRole('button', { name: 'Downloads' }).press('Enter');
  await main.getByText('Loot by mouse', { exact: false }).first().click();
  await expect(main.getByRole('link', { name: /Loot by mouse, Part 16/ })).toHaveAttribute(
    'href',
    'https://mhct-history.mouse.rip/mhct/snapshots/' + archiveId + '/mouse-loot/part-16.json.gz',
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
  await page.goto('/mhct-archive#snapshot=bad');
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
  await page.goto('/mhct-archive');
  await expect(page.getByText('No records', { exact: true })).toBeVisible();
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(await fits()).toBe(true);
  await page.getByRole('button', { name: 'Downloads' }).click();
  const columns = page.getByText('Loot columns', { exact: true });
  await expect(columns).toBeHidden();
  await page.getByText('File details', { exact: true }).press('Enter');
  await expect(columns).toBeVisible();
  await page.getByText('Drop rates by setup', { exact: false }).first().click();
  await expect(page.getByRole('link', { name: /Drop rates by setup, Part 16/ })).toBeVisible();
  expect(await fits()).toBe(true);
});

test('an expired pin cannot silently switch to a new snapshot', async ({ page, consoleErrors }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route(endpoint + '?snapshot=' + archiveId, (route) =>
    route.fulfill({ status: 404, json: { error: { code: 'not_found' } } }),
  );
  await page.goto('/mhct-archive#snapshot=' + archiveId);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('expired');
  await expect(page.getByText('7,220')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open latest snapshot' }).press('Enter');
  await expect(page.getByText('7,220')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  // Chromium reports the intentional 404 as a resource error.
  const error = consoleErrors.findIndex((text) => text.startsWith('Failed to load resource:') && text.includes('404'));
  if (error >= 0) consoleErrors.splice(error, 1);
});

test('an unpublished archive offers a retry instead of zero counts', async ({ page, consoleErrors }) => {
  await page.route(endpoint, (route) => route.fulfill({ status: 503, json: { error: { code: 'unavailable' } } }), {
    times: 1,
  });
  await page.goto('/mhct-archive');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('unavailable');
  await expect(page.getByText('Contributed hunts')).toHaveCount(0);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('7,220')).toBeVisible();
  const error = consoleErrors.findIndex((text) => text.startsWith('Failed to load resource:') && text.includes('503'));
  if (error >= 0) consoleErrors.splice(error, 1);
});

test('archive downloads include just the displayed months and leave missing counts empty', async ({ page }) => {
  await page.goto('/mhct-archive');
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
  await page.goto('/mhct-archive');
  const graph = page.getByRole('region', { name: 'Full hunt history' });
  await expect(graph).toContainText('Dec 2019 – Mar 2020, 4 months');
  await expect(graph.locator('svg path')).toHaveCount(2);
  const slider = graph.getByRole('slider');
  await expect(slider).toHaveAttribute('aria-valuetext', /Mar 2020.*Contributed hunts 6,200.*Successful catches 5,100/);
  await page.getByRole('combobox', { name: 'Year' }).selectOption('2019');
  await expect(slider).toHaveAttribute('max', '3');
  const tip = graph.getByRole('tooltip');
  await expect(tip).toHaveCount(0);
  await slider.scrollIntoViewIfNeeded();
  const rect = (await slider.boundingBox())!;
  await page.mouse.move(rect.x + 1, rect.y + 10);
  await expect(tip).toContainText('Dec 2019');
  await expect(tip).toContainText('Contributed hunts: 20');
  await expect(tip).toContainText('Successful catches: 17');
  expect((await tip.boundingBox())!.x).toBeGreaterThan(rect.x);
  await page.mouse.move(rect.x + rect.width - 1, rect.y + 10);
  await expect(tip).toContainText('Mar 2020');
  await expect(tip).toContainText('Contributed hunts: 6,200');
  const end = (await tip.boundingBox())!;
  expect(end.x + end.width).toBeLessThan(rect.x + rect.width);
  await page.mouse.move(rect.x + rect.width - 1, rect.y + rect.height - 1);
  await expect.poll(async () => (await tip.boundingBox())!.y).toBeGreaterThan(end.y);
  await page.mouse.move(0, 0);
  await expect(tip).toHaveCount(0);
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext', /Dec 2019, 2 days recorded.*hunts 20.*catches 17/);
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', /Jan 2020.*No archive records/);
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', /Feb 2020.*hunts 1,000.*catches 0/);
});

test('verified archive records, annual trends and player assumptions stay separate from monthly totals', async ({
  page,
}) => {
  const { archive, stats } = overviewFixture();
  const body = JSON.stringify(stats);
  const overview = {
    url: archive.ids.url.replace('ids.json', 'overview.json'),
    bytes: Buffer.byteLength(body),
    sha256: createHash('sha256').update(body).digest('hex'),
  };
  await page.route(endpoint, (route) => route.fulfill({ json: { ...archive, overview } }));
  let corrupt = true;
  await page.route(overview.url, (route) =>
    route.fulfill({ body: corrupt ? body.replace('Rare', 'Fake') : body, contentType: 'application/json' }),
  );
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/mhct-archive');
  await expect(page.getByText('Couldn’t verify trends and records.', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Monthly hunts' })).toBeVisible();
  corrupt = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  const slider = page.getByRole('slider', { name: 'Inspect Catch rate' });
  await expect(slider).toHaveAttribute('aria-valuetext', /2021.*96%.*9,600 of 10,000/);
  await slider.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext', /2020.*80%/);
  await expect(page.getByText(/encounters ended in a catch|last recorded failed attraction/i)).toHaveCount(0);
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText('2020');
  await expect(tip).toContainText('Catch rate: 80%');
  const bounds = (await tip.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  await slider.press('Escape');
  await expect(tip).toHaveCount(0);
  await expect(page.getByText(/2.5 percentage points/)).toBeVisible();
  await page.getByLabel('Yearly metric').selectOption('hunts');
  await expect(page.getByRole('slider', { name: 'Inspect Hunts per contributor' })).toHaveAttribute(
    'aria-valuetext',
    /2021.* 5, 2 complete weeks/,
  );
  await expect(page.getByText('about 40,000 active players')).toBeVisible();
  const input = page.getByLabel('Weekly active players');
  await input.fill('49');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await input.fill('10000');
  await expect(page.getByText('about 20,000 active players')).toBeVisible();
  const rates = page.getByRole('region', { name: 'Lowest observed drop rates' });
  const ranking = rates.getByLabel('Drop rate ranking');
  await expect(ranking).toHaveValue('mouse');
  await expect(rates).toContainText('0.025%');
  await expect(rates.getByRole('link', { name: 'Mouse loot from Glazy Mouse at Town' })).toHaveAttribute(
    'href',
    /#snapshot=.*view=locations.*mouse=4&location=3&item=7$/,
  );
  await rates.getByText('How we identify likely mouse drops').press('Enter');
  await expect(rates).toContainText('Dragon Nest');
  await ranking.selectOption('regular');
  await expect(rates).toContainText('Repeat drop');
  await expect(rates).toContainText('0.02%');
  await expect(rates).not.toContainText('Scarce item');
  await ranking.selectOption('all');
  await expect(rates).toContainText('0.00625%');
  await expect(rates).toContainText('1 of 16,000 catches, 1 mouse and location pair');
  await expect(rates.getByRole('link', { name: 'Scarce item' })).toHaveAttribute(
    'href',
    /#snapshot=.*view=looter&target=6&per=catch$/,
  );
  await page.getByText('Show 1 more').click();
  await expect(page.getByRole('link', { name: 'MHCT #5' })).toHaveAttribute(
    'href',
    /#snapshot=.*view=looter&target=5$/,
  );
  await expect(page.getByRole('link', { name: 'Rare mouse' })).toHaveAttribute(
    'href',
    /#snapshot=.*view=attraction&target=7$/,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('show the fictional SQL preview when the live archive route is missing', async ({ page, consoleErrors }) => {
  await page.route(endpoint, (route) => route.fulfill({ status: 404, json: { error: { code: 'not_found' } } }));
  await page.goto('/mhct-archive');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: '28 fictional hunts' })).toBeVisible();
  await expect(main.getByText('Contributed hunts')).toHaveCount(0);
  await expect(main.getByRole('button', { name: 'Download SQL' })).toHaveCount(0);
  await main.getByRole('button', { name: 'Run query' }).click();
  await expect(main.getByRole('table')).toContainText('Glazy', { timeout: 15000 });
  const error = consoleErrors.findIndex((text) => text.startsWith('Failed to load resource:') && text.includes('404'));
  if (error >= 0) consoleErrors.splice(error, 1);
});

test('the hunt archive opens shared links separately from data downloads', async ({ page, request }) => {
  const data = await request.get('/data', { maxRedirects: 0 });
  expect(data.headers().location).toBeUndefined();
  await page.goto('/mhct-archive#snapshot=' + archiveId);
  await expect(page.getByRole('heading', { name: 'MHCT Hunt Archive', level: 1 })).toBeVisible();
  await expect(page.getByText('7,220')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://mouse.rip/mhct-archive');
  const query = '#view=sql&sample=1&v=2&sql=SELECT+42';
  await page.goto('/mhct-archive' + query);
  await expect(page).toHaveURL('/mhct-archive' + query);
  await expect(page.getByRole('textbox', { name: 'SQL query' })).toHaveValue('SELECT 42');
  for (const path of ['/data/reference-currencies.json', '/data/economy/gear.json']) {
    const file = await request.get(path, { maxRedirects: 0 });
    expect(file.status()).toBe(200);
    expect(file.headers()['content-type']).toContain('application/json');
  }
});
