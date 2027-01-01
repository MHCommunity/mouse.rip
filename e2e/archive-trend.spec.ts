import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { archiveId, trendFixture } from '../tests/fixtures/hunt-archive';
import { expect, picked, test } from './fixtures';

const trend = 'https://api.mouse.rip/history/trend*';

async function mockIndexes(page: Page) {
  const indexes = {
    mice: [
      { id: 1452, name: 'Glazy' },
      ...Array.from({ length: 999 }, (_, i) => ({ id: 5000 + i, name: 'Mouse ' + i })),
      { id: 377, name: 'Student of the Chi Belt' },
    ],
    locations: [{ id: 53, name: 'Furoma Rift' }],
    loot: [{ id: 2092, name: 'Enerchi' }],
  };
  const reads: string[] = [];
  await page.route('https://api.mouse.rip/history/ids/**', (route) => {
    const url = new URL(route.request().url());
    const key = url.pathname.split('/').pop() as keyof typeof indexes;
    reads.push(key + url.search);
    const offset = Number(url.searchParams.get('offset'));
    const data = indexes[key].slice(offset, offset + 1000);
    const total = indexes[key].length;
    const has_more = offset + data.length < total;
    const meta = {
      snapshot_id: archiveId,
      limit: 1000,
      offset,
      total,
      count: data.length,
      has_more,
      next_offset: has_more ? offset + data.length : null,
    };
    return route.fulfill({ json: { meta, data } });
  });
  return reads;
}

async function openTrend(page: Page) {
  const reads = await mockIndexes(page);
  await page.goto('/data');
  const main = page.getByRole('main');
  const explore = main.getByRole('button', { name: 'Explore' });
  await expect(explore).toBeVisible();
  expect(reads).toEqual([]);
  await explore.press('Enter');
  const show = main.getByRole('button', { name: 'Show trend' });
  await expect(show).toBeDisabled();
  for (const [name, text, match] of [
    ['Mouse', '377', 'Student of the Chi Belt'],
    ['Location', 'Furoma', 'Furoma Rift'],
    ['Loot item', 'Enerchi', 'Enerchi'],
  ]) {
    const control = main.getByRole('combobox', { name, exact: true });
    await control.fill(text);
    await expect(page.getByRole('option', { name: match })).toBeVisible();
    await control.press('Enter');
    await picked(page);
    await expect(control).toHaveValue(match);
  }
  await expect(show).toBeEnabled();
  const query = '?snapshot=' + archiveId + '&offset=';
  expect(reads.sort()).toEqual(
    ['locations', 'loot', 'mice', 'mice'].map((name, i) => name + query + (i === 3 ? 1000 : 0) + '&limit=1000'),
  );
  return { reads, main, explore, show };
}

test('compare pinned drop rates without losing zero drops, empty cohorts or missing months', async ({ page }) => {
  const requests: string[] = [];
  await page.route(trend, (route) => {
    requests.push(route.request().url());
    return route.fulfill({ json: trendFixture() });
  });
  const { main, show, explore, reads } = await openTrend(page);
  expect(requests).toEqual([]);
  await show.press('Enter');
  const selected = main.getByRole('group', { name: 'Selected period' });
  await expect(selected).toContainText('10% drop rate');
  await expect(selected).toContainText('21 catches with drops out of 210');
  await expect(selected).toContainText('42 items, 0.2 per catch');
  await expect(main.getByText('Partial, 2 days')).toBeVisible();
  await expect(main.getByText('Small sample', { exact: true })).toBeVisible();
  await expect(main.getByRole('listitem').filter({ hasText: 'Jan 2020' }).getByText('No records')).toBeVisible();
  await expect(main.getByText('No catches')).toBeVisible();
  await main.getByRole('button', { name: 'Compare periods' }).click();
  const comparison = main.getByRole('group', { name: 'Comparison period' });
  await expect(selected).toContainText('0% drop rate');
  await expect(comparison).toContainText('10.5% drop rate');
  await selected.getByLabel('From').selectOption({ label: 'Jan 2020' });
  await expect(selected).toContainText('No records');
  await comparison.getByLabel('Through').selectOption({ label: 'Feb 2020' });
  await expect(comparison).toContainText('No catches');
  await main.getByRole('button', { name: 'Overview' }).click();
  await explore.click();
  await expect(selected).toContainText('No records');
  expect(reads).toHaveLength(4);
  expect(requests).toEqual([
    'https://api.mouse.rip/history/trend?snapshot=' + archiveId + '&id_type=mhct&mouse=377&location=53&item=2092',
  ]);
});

test('cancel a slow request, reject another snapshot and retry on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ colorScheme: 'dark' });
  let calls = 0;
  const pending = Promise.withResolvers<void>();
  await page.route(trend, async (route) => {
    const json = trendFixture();
    calls++;
    if (calls === 1) await pending.promise;
    else if (calls === 2) json.meta.snapshot_id = 'wrong';
    await route.fulfill({ json });
  });
  const { main, show } = await openTrend(page);
  await show.click();
  await expect.poll(() => calls).toBe(1);
  await main.getByRole('button', { name: 'Cancel' }).click();
  pending.resolve();
  await show.click();
  await expect(main.getByText(/Couldn’t load monthly drops/)).toBeVisible();
  await main.getByRole('button', { name: 'Try again' }).click();
  await expect(main.getByText('10% drop rate')).toBeVisible();
  await main.getByRole('button', { name: 'Compare periods' }).click();
  await expect(main.getByText('10.5% drop rate')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('each period exports its own monthly rows and matching local SQL', async ({ page }) => {
  await page.route(trend, (route) => route.fulfill({ json: trendFixture() }));
  const { main, show } = await openTrend(page);
  await show.click();
  await main.getByRole('button', { name: 'Compare periods' }).click();
  for (const [name, first, last] of [
    ['Selected period', '2019-12', '2020-01'],
    ['Comparison period', '2020-02', '2020-03'],
  ]) {
    const period = main.getByRole('group', { name });
    await period.getByText('DuckDB SQL for this period').press('Enter');
    for (const format of ['csv', 'json', 'sql']) {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        period
          .getByRole('link', { name: format === 'sql' ? 'Download SQL' : format.toUpperCase(), exact: true })
          .click(),
      ]);
      expect(download.suggestedFilename()).toBe('mhct-drops-377-53-2092-' + first + '-to-' + last + '.' + format);
      const contents = await readFile(await download.path(), 'utf8');
      expect(contents).toContain(archiveId);
      if (format === 'sql') {
        expect(contents).toBe(await period.getByRole('textbox', { name: 'DuckDB SQL' }).inputValue());
        expect(contents).toContain("generate_series(DATE '" + first + "-01', DATE '" + last + "-01'");
      } else if (format === 'json') {
        expect(JSON.parse(contents).map((row: { month: string }) => row.month)).toEqual([first, last]);
      } else {
        const lines = contents.trimEnd().split('\r\n');
        expect(lines).toHaveLength(3);
        expect(lines[1]).toContain(first);
        expect(lines[2]).toContain(last);
      }
    }
  }
});

const pin = '#snapshot=' + archiveId;
const single = pin + '&view=drops&v=1&method=1&mouse=377&location=53&item=2092&from=2019-12&through=2020-01';
const comparison = single + '&compareFrom=2020-02&compareThrough=2020-03';

test('the page URL restores both periods and replaces stale dates and IDs without refetching on edits', async ({
  page,
}) => {
  const manifests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/history/manifest') manifests.push(url.search);
  });
  let requests = 0;
  await page.route(trend, (route) => {
    requests++;
    return route.fulfill({ json: trendFixture() });
  });
  const { main, show, explore } = await openTrend(page);
  await show.click();
  await main.getByRole('button', { name: 'Compare periods' }).click();
  await expect.poll(() => new URL(page.url()).hash).toBe(comparison);
  await main.getByRole('button', { name: 'Downloads' }).click();
  expect(new URL(page.url()).hash).toBe(pin);
  await explore.click();
  await expect.poll(() => new URL(page.url()).hash).toBe(comparison);
  const selected = main.getByRole('group', { name: 'Selected period' });
  const other = main.getByRole('group', { name: 'Comparison period' });
  await selected.getByLabel('From').selectOption({ label: 'Jan 2020' });
  await other.getByLabel('From').selectOption({ label: 'Mar 2020' });
  const saved = comparison.replace('2019-12', '2020-01').replace('2020-02', '2020-03');
  await expect.poll(() => new URL(page.url()).hash).toBe(saved);
  expect(requests).toBe(1);
  await page.reload();
  await expect(selected).toContainText('No records');
  await expect(other).toContainText('21 catches with drops out of 200');
  await expect(other.getByLabel('From')).toHaveValue('3');
  await expect(main.getByRole('combobox', { name: 'Mouse', exact: true })).toHaveValue('Student of the Chi Belt');
  expect(manifests).toEqual(['', '?snapshot=' + archiveId]);
  await main.getByRole('button', { name: 'Remove comparison' }).click();
  await expect.poll(() => new URL(page.url()).hash).toBe(single.replace('2019-12', '2020-01'));
  await main.getByRole('combobox', { name: 'Mouse', exact: true }).fill('Glazy');
  await page.getByRole('option', { name: 'Glazy' }).click();
  await expect(show).toBeEnabled();
  expect(new URL(page.url()).hash).toBe(pin);
  expect(requests).toBe(2);
});

test('reject unsupported, incomplete and out-of-coverage links before requesting any trend', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/history/')) requests.push(url.pathname + url.search);
  });
  const main = page.getByRole('main');
  await page.goto('/data' + single.replace('method=1', 'method=2'));
  await expect(main.getByRole('alert')).toContainText('unsupported');
  await page.goto('/data' + single + '&sql=SELECT+1');
  await expect(main.getByRole('alert')).toContainText('invalid filters or dates');
  expect(requests).toEqual([]);
  await page.goto('/data' + single.replace('2019-12', '2019-11'));
  await expect.poll(() => requests.length).toBe(1);
  await expect(main.getByRole('alert')).toContainText('invalid filters or dates');
  expect(requests).toEqual(['/history/manifest?snapshot=' + archiveId]);
  await main.getByRole('button', { name: 'Open latest snapshot' }).click();
  await expect(main.getByText('7,220')).toBeVisible();
});

test('unknown IDs stay on their snapshot and navigation between links replaces the old selection', async ({ page }) => {
  await mockIndexes(page);
  let requests = 0;
  await page.route(trend, (route) => {
    requests++;
    return route.fulfill({ json: trendFixture() });
  });
  const main = page.getByRole('main');
  await page.goto('/data' + single.replace('mouse=377', 'mouse=811'));
  await expect(main.getByRole('alert')).toContainText('unknown mouse');
  expect(requests).toBe(0);
  await main.getByRole('link', { name: 'Open this snapshot' }).click();
  await expect(main.getByText('7,220')).toBeVisible();
  expect(new URL(page.url()).hash).toBe(pin);
  await page.goto('/data' + single);
  await expect(main.getByRole('group', { name: 'Selected period' })).toContainText('0% drop rate');
  await page.goto('/data' + comparison);
  await expect(main.getByRole('group', { name: 'Comparison period' })).toContainText('10.5% drop rate');
  expect(requests).toBe(2);
});
