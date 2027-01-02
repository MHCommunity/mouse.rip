import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { archiveFixture, archiveId, trendFixture } from '../tests/fixtures/hunt-archive';
import { expect, picked, test } from './fixtures';

const trend = 'https://api.mouse.rip/history/trend*';

async function mockIndexes(page: Page) {
  const indexes = {
    traps: [{ id: 7, name: 'Test trap' }],
    bases: [{ id: 8, name: 'Gift' }],
    mice: [
      { id: 1452, name: 'Glazy', game_id: 958, slug: 'glazed' },
      ...Array.from({ length: 999 }, (_, i) => ({ id: 5000 + i, name: 'Mouse ' + i })),
      { id: 377, name: 'Student of the Chi Belt' },
    ],
    charms: [{ id: 1553, name: 'Rift Vacuum' }],
    cheese: [
      { id: 1424, name: 'Brie String' },
      { id: 2080, name: 'Maki String' },
    ],
    stages: [
      { id: 49, name: 'Battery 5' },
      { id: 59, name: 'Battery 6' },
    ],
    locations: [
      { id: 53, name: 'Furoma Rift', game_id: 53, slug: 'rift_furoma' },
      { id: 5003, name: 'Tournament Hall (pre-GGG)' },
    ],
    loot: [
      { id: 114, name: 'SUPER|brie+', game_id: 114, slug: 'super_brie_cheese' },
      { id: 2092, name: 'Enerchi', game_id: 2092, slug: 'combat_energy_stat_item' },
      ...Array.from({ length: 20 }, (_, i) => ({ id: 3000 + i, name: 'Item ' + i })),
    ],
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

test('archive validation runs without eval under the production script policy', async ({ page }) => {
  await mockIndexes(page);
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      if (event.blockedURI === 'eval') console.error('Unexpected eval in ' + event.sourceFile);
    });
  });
  const response = await page.goto('/mhct-archive');
  const policy = response?.headers()['content-security-policy-report-only'];
  expect(policy).toContain("script-src 'self'");
  expect(policy).not.toContain("'unsafe-eval'");
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Find loot' })).toBeVisible();
});

test('archive pickers group mapped icons and keep the MHCT name and ID searchable', async ({ page }) => {
  await mockIndexes(page);
  await page.goto('/mhct-archive');
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Explore' }).click();
  const field = (name: string) => main.getByRole('combobox', { name, exact: true });
  const list = page.getByRole('listbox');
  const icon = (group: string, name: string) =>
    list.getByRole('group', { name: group, exact: true }).getByRole('option', { name, exact: true }).locator('img');
  const item = field('Loot item');
  await item.fill('SB+');
  await expect(icon('Bait', 'SUPER|brie+')).toHaveAttribute('src', /super-brie-cheese/);
  await item.fill('Resources');
  await expect(icon('Resources', 'Enerchi')).toHaveAttribute('src', /combat-energy-stat-item/);
  await item.press('Escape');
  await main.getByRole('button', { name: 'Drop rate chart' }).click();
  const mouse = field('Mouse');
  await mouse.fill('1452');
  await expect(icon('Event Mice', 'Glazy')).toHaveAttribute('src', /glazed/);
  await mouse.press('Enter');
  await picked(page);
  await expect(mouse).toHaveValue('Glazy');
  await field('Location').fill('Rift Plane');
  await expect(icon('Rift Plane', 'Furoma Rift')).toHaveAttribute('src', /furoma-rift/);
  await field('Location').fill('5003');
  await expect(list.getByRole('option', { name: 'Tournament Hall (pre-GGG)' })).toBeVisible();
  await expect(list.locator('img')).toHaveCount(0);
});

async function openTrend(page: Page) {
  const reads = await mockIndexes(page);
  await page.goto('/mhct-archive');
  const main = page.getByRole('main');
  const explore = main.getByRole('button', { name: 'Explore' });
  await expect(explore).toBeVisible();
  expect(reads).toEqual([]);
  await explore.press('Enter');
  const presets = main.getByRole('group', { name: 'Explore preset' });
  await expect(presets.getByRole('button').first()).toHaveText('All-time looter');
  await expect(main.getByRole('button', { name: 'Find loot' })).toBeDisabled();
  await presets.getByRole('button', { name: 'Drop rate chart' }).click();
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
  await expect(selected).toContainText('21 of 210 catches');
  await expect(selected).toContainText('42 items, 0.2 per catch');
  await expect(main.getByText('Partial, 2 days')).toBeVisible();
  await expect(main.getByText('Small sample', { exact: true })).toBeVisible();
  await expect(main.getByRole('listitem').filter({ hasText: 'Jan 2020' }).getByText('No records')).toBeVisible();
  await expect(main.getByText('No catches', { exact: true })).toBeVisible();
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

test('each period exports its monthly rows and opens matching SQL in the editor', async ({ page }) => {
  await page.route(trend, (route) => route.fulfill({ json: trendFixture() }));
  const { main, show } = await openTrend(page);
  await show.click();
  await main.getByRole('button', { name: 'Compare periods' }).click();
  for (const [name, first, last] of [
    ['Selected period', '2019-12', '2020-01'],
    ['Comparison period', '2020-02', '2020-03'],
  ]) {
    const period = main.getByRole('group', { name });
    await expect(period.locator('a[download$=".sql"]')).toHaveCount(0);
    for (const format of ['csv', 'json']) {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        period.getByRole('link', { name: format.toUpperCase(), exact: true }).click(),
      ]);
      expect(download.suggestedFilename()).toBe('mhct-drops-377-53-2092-' + first + '-to-' + last + '.' + format);
      const contents = await readFile(await download.path(), 'utf8');
      expect(contents).toContain(archiveId);
      if (format === 'json') {
        expect(JSON.parse(contents).map((row: { month: string }) => row.month)).toEqual([first, last]);
      } else {
        const lines = contents.trimEnd().split('\r\n');
        expect(lines).toHaveLength(3);
        expect(lines[1]).toContain(first);
        expect(lines[2]).toContain(last);
      }
    }
    await period.getByRole('button', { name: 'Open in SQL editor' }).press('Enter');
    const sql = await main.getByRole('textbox', { name: 'SQL query' }).inputValue();
    expect(sql).toContain("generate_series(DATE '" + first + "-01', DATE '" + last + "-01'");
    await main.getByRole('button', { name: 'Back to Explore' }).click();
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
  await expect(other).toContainText('21 of 200 catches');
  await expect(other.getByLabel('From')).toHaveValue('3');
  await expect(main.getByText('Enerchi at Furoma Rift (Student of the Chi Belt)')).toBeVisible();
  await main.getByRole('button', { name: 'Edit filters' }).click();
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
  await page.goto('/mhct-archive' + single.replace('method=1', 'method=2'));
  await expect(main.getByRole('alert')).toContainText('unsupported');
  await page.goto('/mhct-archive' + single + '&sql=SELECT+1');
  await expect(main.getByRole('alert')).toContainText('invalid filters or dates');
  expect(requests).toEqual([]);
  await page.goto('/mhct-archive' + single.replace('2019-12', '2019-11'));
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
  await page.goto('/mhct-archive' + single.replace('mouse=377', 'mouse=811'));
  await expect(main.getByRole('alert')).toContainText('unknown mouse');
  expect(requests).toBe(0);
  await main.getByRole('link', { name: 'Open this snapshot' }).click();
  await expect(main.getByText('7,220')).toBeVisible();
  expect(new URL(page.url()).hash).toBe(pin);
  await page.goto('/mhct-archive' + single);
  await expect(main.getByRole('group', { name: 'Selected period' })).toContainText('0% drop rate');
  await page.goto('/mhct-archive' + comparison);
  await expect(main.getByRole('group', { name: 'Comparison period' })).toContainText('10.5% drop rate');
  expect(requests).toBe(2);
});

test('compare exact stage sets and restore both cheese selections and exports', async ({ page }) => {
  const requests: string[] = [];
  await page.route(trend, (route) => {
    const params = new URL(route.request().url()).searchParams;
    const cheese = Number(params.get('cheese'));
    const tags = params.getAll('stage');
    requests.push([cheese, params.get('charm'), ...tags].join('/'));
    const setup = { cheese, stages: tags[0] === '-' ? [] : tags.map(Number), charm: params.get('charm') };
    const { meta, data } = trendFixture();
    if (cheese === 2080) data[3].drop_hunts = 42;
    return route.fulfill({ json: { meta: { ...meta, setup }, data } });
  });
  const { main, show, reads } = await openTrend(page);
  await main.getByLabel('Filter by cheese and stage').check();
  const primary = main.getByRole('group', { name: 'Selected setup' });
  const other = main.getByRole('group', { name: 'Comparison setup' });
  await expect(primary).toBeVisible();
  expect(reads).toHaveLength(6);
  await expect(show).toBeDisabled();
  async function choose(group: typeof primary, name: string, value: string) {
    const control = group.getByRole('combobox', { name, exact: true });
    await control.fill(value);
    await page.getByRole('option', { name: value, exact: true }).click();
    await picked(page);
  }
  await choose(primary, 'Cheese', 'Brie String');
  await choose(primary, 'Add stage', 'Battery 6');
  await choose(primary, 'Add stage', 'Battery 5');
  await main.getByLabel('Compare another setup').check();
  await choose(other, 'Cheese', 'Maki String');
  await other.getByRole('button', { name: 'Remove Battery 5' }).click();
  await other.getByRole('button', { name: 'Remove Battery 6' }).click();
  await expect(other.getByText('No stage tags')).toBeVisible();
  await show.click();
  const selected = main.getByRole('group', { name: 'Selected period' });
  const compared = main.getByRole('group', { name: 'Comparison period' });
  await expect(selected).toContainText('10% drop rate');
  await expect(compared).toContainText('20% drop rate');
  const graph = main.getByRole('region', { name: 'Full drop history' });
  await expect(graph.locator('svg path')).toHaveCount(2);
  await expect(graph.getByRole('slider')).toHaveAttribute('aria-valuetext', /Brie String.*10.5%.*Maki String.*21%/);
  await graph.getByRole('slider').press('End');
  await expect(graph.getByRole('tooltip')).toContainText(/Brie String.*10.5%.*Maki String.*21%/);
  const chart = main.getByRole('region', { name: 'Monthly drops' });
  const switchChart = chart.getByRole('button', { name: 'Comparison period' });
  await expect(chart.getByRole('listitem').last()).toContainText('10.5%');
  await switchChart.press('Enter');
  await expect(chart.getByRole('listitem').last()).toContainText('21%');
  await expect(chart).toContainText('Maki String, No stage tags');
  expect(requests.sort()).toEqual(['1424/any/49/59', '2080/any/-']);
  await compared.getByLabel('From').selectOption({ label: 'Mar 2020' });
  await expect(compared).toContainText('21% drop rate');
  await expect.poll(() => new URL(page.url()).hash).toContain('compareFrom=2020-03');
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expect(selected).toContainText('Brie String, Battery 5, Battery 6');
  await expect(compared).toContainText('Maki String, No stage tags');
  await expect(compared).toContainText('21% drop rate');
  await expect(switchChart).toHaveAttribute('aria-pressed', 'true');
  await expect(chart.getByRole('listitem')).toHaveCount(1);
  await expect(chart.getByRole('listitem')).toContainText('21%');
  await chart.getByRole('button', { name: 'Selected period' }).click();
  await expect(chart.getByRole('listitem')).toHaveCount(4);
  await expect(chart.getByRole('listitem').last()).toContainText('10.5%');
  expect(requests).toHaveLength(4);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    compared.getByRole('link', { name: 'JSON' }).click(),
  ]);
  const rows = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ month: '2020-03', mhct_cheese_id: 2080, mhct_stage_ids: 'none', drop_hunts: 42 });
  await compared.getByRole('button', { name: 'Open in SQL editor' }).click();
  await expect(main.getByRole('textbox', { name: 'SQL query' })).toHaveValue(
    /cheese_id = 2080[^]*stage_id\)\)\) = \[\]/,
  );
  await main.getByRole('button', { name: 'Back to Explore' }).click();
  await expect(compared).toContainText('21% drop rate');
  await expect(selected).toContainText('Brie String, Battery 5, Battery 6');
  expect(requests).toHaveLength(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('an unknown setup ID cannot fall back to a pooled result', async ({ page }) => {
  await mockIndexes(page);
  const calls: string[] = [];
  await page.route(trend, (route) => {
    calls.push(route.request().url());
    return route.fulfill({ json: trendFixture() });
  });
  await page.goto('/mhct-archive' + single + '&cheese=1424&stages=99999');
  const main = page.getByRole('main');
  await expect(main.getByRole('alert')).toContainText('no matching cheese, stage, or charm');
  await main.getByLabel('Filter by cheese and stage').uncheck();
  await expect(main.getByRole('button', { name: 'Show trend' })).toBeEnabled();
  expect(calls).toEqual([]);
});

test('compare charm states across all mice, reload and return to a single mouse', async ({ page }) => {
  const calls: string[] = [];
  await page.route(trend, (route) => {
    const p = new URL(route.request().url()).searchParams;
    const token = p.get('charm');
    const charm = token === 'unknown' ? null : token === 'none' ? 0 : token === 'any' ? 'any' : Number(token);
    calls.push([p.get('mouse') ?? 'all', p.get('cheese'), p.get('stage'), token].join('/'));
    const { meta, data } = trendFixture();
    if (charm === 0) {
      data[3].drop_hunts = 0;
      data[3].total_quantity = 0;
    }
    if (charm === 1553) data[3].drop_hunts = 42;
    const result = {
      location: meta.location,
      item: meta.item,
      snapshot_id: archiveId,
      count: 4,
      setup: { cheese: 1424, stages: [], charm },
      ...(p.has('mouse') ? { mouse: 377 } : {}),
    };
    return route.fulfill({ json: { meta: result, data } });
  });
  const { main, show, reads } = await openTrend(page);
  const primary = main.getByRole('group', { name: 'Selected setup' });
  const other = main.getByRole('group', { name: 'Comparison setup' });
  const selected = main.getByRole('group', { name: 'Selected period' });
  const compared = main.getByRole('group', { name: 'Comparison period' });
  async function choose(group: typeof main, name: string, value: string) {
    const control = group.getByRole('combobox', { name, exact: true });
    await control.fill(value);
    await page.getByRole('option', { name: value, exact: true }).click();
    await picked(page);
  }
  await choose(main, 'Mouse', 'All mice');
  await expect(show).toBeDisabled();
  await choose(primary, 'Cheese', 'Brie String');
  await expect(primary.getByLabel('Charm', { exact: true })).toHaveValue('All charms');
  await choose(primary, 'Charm', 'Unknown charm');
  await main.getByLabel('Compare another setup').check();
  await choose(other, 'Charm', 'No charm');
  await show.click();
  await expect(selected).toContainText('10% drop rate');
  await expect(compared).toContainText('0% drop rate');
  expect(calls.sort()).toEqual(['all/1424/-/none', 'all/1424/-/unknown']);
  expect(reads.filter((read) => read.startsWith('charms?'))).toHaveLength(1);
  await page.reload();
  await expect(selected).toContainText('Unknown charm');
  await expect(compared).toContainText('No charm');
  await main.getByRole('button', { name: 'Edit filters' }).click();
  await choose(primary, 'Charm', 'Rift Vacuum');
  await choose(other, 'Charm', 'All charms');
  await show.click();
  await expect(selected).toContainText('20% drop rate');
  await expect(compared).toContainText('10% drop rate');
  expect(calls.slice(-2).sort()).toEqual(['all/1424/-/1553', 'all/1424/-/any']);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    selected.getByRole('link', { name: 'JSON' }).click(),
  ]);
  expect(download.suggestedFilename()).toContain('charm-1553');
  expect(JSON.parse(await readFile(await download.path(), 'utf8'))[0]).toMatchObject({
    mhct_mouse_id: null,
    charm: '1553',
  });
  await main.getByRole('button', { name: 'Edit filters' }).click();
  await main.getByLabel('Compare another setup').uncheck();
  await choose(main, 'Mouse', 'Student of the Chi Belt');
  await expect(primary.getByLabel('Charm', { exact: true })).toHaveCount(0);
  await show.click();
  await expect(selected).toContainText('10% drop rate');
  expect(calls.at(-1)).toBe('377/1424/-/any');
});

test('reject an unknown shared charm before loading the trend', async ({ page }) => {
  await mockIndexes(page);
  const calls: string[] = [];
  await page.route(trend, (route) => {
    calls.push(route.request().url());
    return route.fulfill({ json: trendFixture() });
  });
  await page.goto('/mhct-archive' + single.replace('mouse=377', 'mouse=all') + '&cheese=1424&stages=-&charm=999999');
  const main = page.getByRole('main');
  await expect(main.getByRole('alert')).toContainText('no matching cheese, stage, or charm');
  await main.getByRole('button', { name: 'Reset setup' }).click();
  await expect(main.getByRole('button', { name: 'Show trend' })).toBeDisabled();
  expect(calls).toEqual([]);
});

test('the chart follows each date range and resets when a comparison is removed', async ({ page }) => {
  await page.route(trend, (route) => route.fulfill({ json: trendFixture() }));
  const { main, show } = await openTrend(page);
  await show.click();
  await main.getByRole('button', { name: 'Compare periods' }).click();
  const chart = main.getByRole('region', { name: 'Monthly drops' });
  await expect(chart).toContainText('No records');
  await chart.getByRole('button', { name: 'Comparison period' }).click();
  await expect(chart).toContainText('No catches');
  await expect(chart).not.toContainText('No records');
  await main.getByRole('button', { name: 'Remove comparison' }).click();
  await expect(chart).toContainText('No records');
  await expect(chart.getByRole('group', { name: 'Chart period' })).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).hash).toBe(single);
});

test('the full line chart preserves zeroes and gaps outside a selected period', async ({ page }) => {
  await mockIndexes(page);
  await page.route(trend, (route) => route.fulfill({ json: trendFixture() }));
  await page.goto('/mhct-archive' + single);
  const graph = page.getByRole('region', { name: 'Full drop history' });
  const slider = graph.getByRole('slider');
  await expect(graph).toContainText('Dec 2019 – Mar 2020, 4 months');
  await expect(slider).toHaveAttribute('max', '3');
  const path = await graph.locator('svg path').getAttribute('d');
  expect(path?.match(/M/g)).toHaveLength(2);
  await slider.press('Home');
  await expect(slider).toHaveAttribute(
    'aria-valuetext',
    /Dec 2019, 2 days recorded.*0%, 0 of 10 catches, small sample/,
  );
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', /Jan 2020.*No archive records/);
  await expect(graph.getByRole('tooltip')).toContainText('No archive records');
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', /Feb 2020.*No matching catches/);
  await expect(graph.getByRole('tooltip')).toContainText('No matching catches');
  await slider.press('End');
  await expect(slider).toHaveAttribute('aria-valuetext', /Mar 2020.*10.5%, 21 of 200 catches/);
  await expect(page.getByRole('group', { name: 'Selected period' })).toContainText('0% drop rate');
  expect(new URL(page.url()).hash).toBe(single);
});

const byMouse = 'https://api.mouse.rip/history/mouse-loot/377?*';
function lootPage() {
  const row = {
    month: null,
    mhct_mouse_id: 377,
    mhct_location_id: 53,
    mhct_loot_id: 2092,
    catches: 210,
    drop_hunts: 21,
    total_quantity: 42,
    min: 2,
    max: 2,
    first_seen: '2020-03-01',
    last_seen: '2020-03-31',
  };
  const data = [
    row,
    ...Array.from({ length: 20 }, (_, i) => ({ ...row, mhct_loot_id: 3000 + i })),
    { ...row, mhct_location_id: 5003, catches: 42 },
  ];
  return {
    data,
    meta: {
      snapshot_id: archiveId,
      offset: 0,
      total: data.length,
      count: data.length,
      has_more: false,
      limit: 1000,
      next_offset: null,
    },
  };
}

test('browse loot by location, export every page and open the full monthly history', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  const reads: string[] = [];
  await page.route(byMouse, (route) => {
    reads.push(route.request().url());
    return route.fulfill({ json: lootPage() });
  });
  await page.route(trend, (route) => route.fulfill({ json: trendFixture() }));
  const { main } = await openTrend(page);
  await main.getByRole('button', { name: 'Mouse loot', exact: true }).click();
  const mouse = main.getByRole('combobox', { name: 'Mouse', exact: true });
  await mouse.fill('377');
  await mouse.press('Enter');
  await picked(page);
  await main.getByRole('button', { name: 'Show loot' }).click();
  await expect(main.getByText('1–20 of 22 results')).toBeVisible();
  const list = main.getByRole('list', { name: 'Loot by location' });
  await expect(list.getByRole('listitem').first()).toContainText('10% (21 of 210 catches)');
  await expect(list.getByRole('listitem').first()).toContainText('42 items dropped');
  await main.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(list).toContainText('Tournament Hall (pre-GGG)');
  await expect(list).not.toContainText('MHCT 5003');
  await expect(list).not.toContainText('MHCT 2092');
  await expect(list).toContainText('Small sample');
  await expect(page).toHaveURL(/&page=2$/);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    main.getByRole('link', { name: 'JSON', exact: true }).click(),
  ]);
  expect(JSON.parse(await readFile(await download.path(), 'utf8'))).toHaveLength(22);
  const item = main.getByRole('combobox', { name: 'Loot item' });
  await item.fill('Enerchi');
  await item.press('Enter');
  await picked(page);
  await expect(main.getByText('1–2 of 2 results')).toBeVisible();
  await expect(page).toHaveURL(/&mouse=377&item=2092$/);
  const saved = page.url();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(reads).toEqual([
    'https://api.mouse.rip/history/mouse-loot/377?id_type=mhct&interval=all&snapshot=' +
      archiveId +
      '&offset=0&limit=1000',
  ]);
  await list.getByRole('link', { name: 'Monthly drop rate for Enerchi at Furoma Rift' }).click();
  await expect(main.getByRole('slider')).toBeVisible();
  await expect(mouse).toBeHidden();
  await expect(main.getByRole('button', { name: 'Edit filters' })).toHaveAttribute('aria-expanded', 'false');
  await expect(page).toHaveURL(/&mouse=377&location=53&item=2092&from=2019-12&through=2020-03$/);
  await page.goBack();
  await expect(main.getByText('1–2 of 2 results')).toBeVisible();
  expect(page.url()).toBe(saved);
  await expect(item).toHaveValue('Enerchi');
});

test('retry a mismatched location page and keep an empty selection distinct from zero drops', async ({ page }) => {
  await mockIndexes(page);
  let calls = 0;
  await page.route(byMouse, (route) => {
    const json = lootPage();
    if (!calls++) json.meta.snapshot_id = 'wrong';
    return route.fulfill({ json });
  });
  const pin = '/mhct-archive#snapshot=' + archiveId + '&view=locations&v=1&method=1&mouse=377';
  await page.goto(pin + '&location=5003&item=3000');
  const main = page.getByRole('main');
  await expect(main.getByText(/Couldn’t load mouse loot/)).toBeVisible();
  await main.getByRole('button', { name: 'Try again' }).click();
  await expect(main.getByText(/No recorded drops/)).toBeVisible();
  await main.getByRole('button', { name: 'Clear loot item' }).click();
  await expect(main.getByText('1–1 of 1 results')).toBeVisible();
  await page.goto(pin + '&item=9999');
  await expect(main.getByRole('alert')).toContainText('unknown mouse, location, or item');
  expect(calls).toBe(2);
});

test('focus on comparable rates while keeping the first zero inspectable', async ({ page }) => {
  await mockIndexes(page);
  const archive = archiveFixture();
  archive.coverage.first_hunt = '2019-01-01T00:00:00.000Z';
  archive.coverage.last_hunt = '2020-12-31T23:59:59.000Z';
  archive.coverage.missing_days = [];
  archive.counts.hunts = archive.counts.catches = 2400;
  archive.coverage.months = Array.from({ length: 24 }, (_, i) => ({
    month: new Date(Date.UTC(2019, i, 1)).toISOString().slice(0, 7),
    hunts: 100,
    catches: 100,
    observed_days: new Date(Date.UTC(2019, i + 1, 0)).getUTCDate(),
    partial: false,
  }));
  await page.route('https://api.mouse.rip/history/manifest*', (r) => r.fulfill({ json: archive }));
  const response = trendFixture();
  response.meta.count = 24;
  response.data = archive.coverage.months.map(({ month, observed_days }, i) => ({
    month,
    observed_days,
    coverage: 'complete',
    catches: 100,
    drop_hunts: i ? 90 : 0,
    total_quantity: i ? 90 : 0,
  }));
  await page.route(trend, (r) => r.fulfill({ json: response }));
  await page.goto('/mhct-archive' + single);
  const graph = page.getByRole('region', { name: 'Full drop history' });
  const slider = graph.getByRole('slider');
  await expect(graph.getByText('▼')).toBeVisible();
  await expect(graph.getByText('0%', { exact: true })).toHaveCount(0);
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext', /Jan 2019.*0%, 0 of 100/);
  await graph.getByRole('button', { name: 'Show full range' }).click();
  await expect(graph.getByText('0%', { exact: true })).toBeVisible();
  await expect(graph.getByText('▼')).toHaveCount(0);
  await graph.getByRole('button', { name: 'Focus on typical rates' }).click();
  await expect(graph.getByText('▼')).toBeVisible();
});

async function setupData(page: Page) {
  await mockIndexes(page);
  const url = 'https://mhct-history.mouse.rip/mhct/snapshots/' + archiveId + '/encounters.json';
  const body = JSON.stringify([
    [53, 1424, [49], 377, 200, 200, 170],
    [53, 1424, [49], 1452, 50, 50, 40],
    [53, 1424, [49], null, 50, 0, 0],
    [53, 2080, [], 1452, 6920, 6920, 4907],
  ]);
  const encounters = {
    url,
    bytes: body.length,
    sha256: createHash('sha256').update(body).digest('hex'),
    columns: ['location_id', 'cheese_id', 'stage_ids', 'mouse_id', 'hunts', 'attracted', 'catches'],
  };
  await page.route(url, (r) => r.fulfill({ body, contentType: 'application/json' }));
  await page.route('https://api.mouse.rip/history/manifest*', (r) =>
    r.fulfill({ json: { ...archiveFixture(), encounters } }),
  );
  return url;
}

test('all-time looter uses the full setup for hunts, retains zero-drop catches and opens the exact chart', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await setupData(page);
  const response = lootPage();
  const row = { ...response.data[0], mhct_cheese_id: 1424, mhct_stage_ids: [49] };
  await page.route('https://api.mouse.rip/history/item-drop-rates/2092?*', (r) =>
    r.fulfill({ json: { meta: { ...response.meta, total: 1, count: 1 }, data: [row] } }),
  );
  await page.goto('/mhct-archive' + pin + '&v=1&method=1&view=looter&target=2092');
  const main = page.getByRole('main');
  const list = main.getByRole('list', { name: 'Recorded setups' });
  await expect(list).toContainText('21 of 210 catches');
  await expect(list).toContainText('10% drop rate');
  await main.getByRole('combobox', { name: 'Rate basis' }).selectOption('hunt');
  await expect(list).toContainText('21 of 300 hunts');
  await expect(list).toContainText('7% drop rate');
  await expect(page).toHaveURL(/per=hunt/);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    main.getByRole('button', { name: 'JSON', exact: true }).click(),
  ]);
  expect(JSON.parse(await readFile(await download.path(), 'utf8'))[0]).toMatchObject({
    catches: 210,
    hunts: 300,
    drop_rate_pct: 7,
    per: 'hunt',
    total_quantity: 42,
  });
  await expect(list.getByRole('link')).toHaveAttribute(
    'href',
    /mouse=all&location=53&item=2092&from=2019-12&through=2020-03&charm=any&cheese=1424&stages=49$/,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
test('attraction keeps misses in its denominator and retries a checksum failure', async ({ page }) => {
  const url = await setupData(page);
  await page.route(url, (r) => r.fulfill({ body: '[]' }), { times: 1 });
  await page.goto('/mhct-archive' + pin + '&v=1&method=1&view=attraction&target=377');
  const main = page.getByRole('main');
  await expect(main.getByText(/Couldn’t verify setup/)).toBeVisible();
  await main.getByRole('button', { name: 'Try again' }).click();
  const list = main.getByRole('list', { name: 'Recorded setups' });
  await expect(list).toContainText('80% attraction');
  await expect(list).toContainText('85% catch rate');
  await expect(list).toContainText('200 of 250 attracted hunts');
  await expect(list).toContainText('170 of 200 encounters');
  await expect(list).toContainText('Battery 5');
  await main.getByRole('button', { name: 'All-time looter' }).click();
  await expect(main.getByRole('button', { name: 'Find loot' })).toBeDisabled();
  await main.getByRole('button', { name: 'Attraction by cheese' }).click();
  await expect(page).toHaveURL(/view=attraction&target=377/);
});

test('compare event seasons at a retired location and restore exact dates, gaps and IDs', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await mockIndexes(page);
  const archive = archiveFixture();
  const url = archive.ids.url.replace('ids.json', 'daily-loot/5003.json');
  const body = JSON.stringify([
    ['2019-12-30', 8, [[2092, 2, 4]]],
    ['2019-12-31', 2, []],
  ]);
  const daily_loot = [
    { url, bytes: body.length, sha256: createHash('sha256').update(body).digest('hex'), location: 5003 },
  ];
  await page.route('https://api.mouse.rip/history/manifest*', (r) => r.fulfill({ json: { ...archive, daily_loot } }));
  let reads = 0;
  const pending = Promise.withResolvers<void>();
  await page.route(url, async (r) => {
    const attempt = ++reads;
    if (attempt === 1) await pending.promise;
    await r.fulfill({ body: attempt === 2 ? body.replace('2092', '2093') : body, contentType: 'application/json' });
  });
  await page.goto('/mhct-archive');
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Explore' }).click();
  const next = main.getByRole('button', { name: 'Scroll Explore preset right' });
  await next.click();
  const eventLoot = main.getByRole('button', { name: 'Event loot', exact: true });
  await expect(main.getByRole('button', { name: 'Scroll Explore preset left' })).toBeEnabled();
  await eventLoot.click();
  await expect(eventLoot).toBeInViewport({ ratio: 0.99 });
  await main.getByRole('combobox', { name: 'Event', exact: true }).selectOption('great_winter_hunt');
  for (const [name, id, match] of [
    ['Location', '5003', 'Tournament Hall (pre-GGG)'],
    ['Loot item', '2092', 'Enerchi'],
  ]) {
    const control = main.getByRole('combobox', { name, exact: true });
    await control.fill(id);
    await page.getByRole('listbox').getByRole('option', { name: match, exact: true }).click();
    await picked(page);
  }
  expect(reads).toBe(0);
  const run = main.getByRole('button', { name: 'Compare seasons' });
  await run.click();
  await expect.poll(() => reads).toBe(1);
  await main.getByRole('button', { name: 'Cancel' }).click();
  pending.resolve();
  await run.click();
  await main.getByRole('button', { name: 'Try again' }).click();
  await expect(main.locator('summary').getByText('20%', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/view=events.*location=5003&item=2092/);
  await page.reload();
  await main.getByText('Great Winter Hunt 2019', { exact: true }).click();
  await expect(main.getByText('No archive records', { exact: true })).toBeVisible();
  await expect(main.getByText(/Partial \(2\/30 days\)/)).toBeVisible();
  const download = page.waitForEvent('download');
  await main.getByRole('button', { name: 'Download JSON' }).click();
  const rows = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(rows[0]).toMatchObject({
    mhct_location_id: 5003,
    mhct_loot_id: 2092,
    drop_likelihood: 20,
    catches: 10,
    total_quantity: 4,
  });
  expect(rows[2]).toMatchObject({ catches: null, drop_hunts: null });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(main.locator('a[download$=".sql"]')).toHaveCount(0);
  const editor = main.getByRole('textbox', { name: 'SQL query' });
  const button = (name: string) => main.getByRole('button', { name, exact: true });
  await button('Open in SQL editor').press('Enter');
  const sql = await editor.inputValue();
  expect(sql).toContain("DATE '2019-12-10'");
  expect(sql).toContain('location_id = 5003');
  expect(sql).toContain('loot_id = 2092');
  await expect(page).toHaveURL(/view=events-sql/);
  const shared = page.url() + '&sql=SELECT+123';
  await page.goto(shared);
  await expect(editor).toHaveValue('SELECT 123');
  await expect(button('Run query')).toBeDisabled();
  expect(reads).toBe(4);
  await button('Restore original SQL').click();
  await expect(editor).toHaveValue(sql);
  await button('Back to Explore').click();
  await expect(main.locator('summary').getByText('20%', { exact: true })).toBeVisible();
  await expect(main.getByRole('combobox', { name: 'Event', exact: true })).toHaveValue('great_winter_hunt');
  await page.goto(shared.replace('item=2092', 'item=7777'));
  await expect(main.getByRole('alert')).toContainText('no matching location or item');
  await page.goto(shared.replace('2019-12-10', '2019-12-11'));
  await expect(main.getByRole('alert')).toContainText('event dates');
  await main.getByRole('button', { name: 'Open this snapshot' }).click();
  await expect(page).toHaveURL('/mhct-archive#snapshot=' + archiveId);
  expect(reads).toBe(5);
});

test('compare equipment with one verified mouse download, recover from cancellation and reload pinned choices', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await mockIndexes(page);
  const archive = archiveFixture();
  const link = (name: string, body: string) => ({
    url: archive.ids.url.replace('ids.json', name),
    bytes: body.length,
    sha256: createHash('sha256').update(body).digest('hex'),
  });
  const body = JSON.stringify([
    [53, 201912, 7, 8, 5, 4, [[2092, 2, 5]]],
    [53, 201912, 7, 9, 5, 4, []],
  ]);
  const file = { ...link('equipment/377-0.json', body), mouse: 377, part: 0 };
  const index = JSON.stringify({
    traps: [{ id: 7, name: 'Test' }],
    bases: [
      { id: 8, name: 'Gift' },
      { id: 9, name: 'Seasonal' },
    ],
    gift_base_id: 8,
    files: [file],
  });
  const equipment = link('equipment.json', index);
  let indexes = 0,
    reads = 0;
  const pending = Promise.withResolvers<void>();
  await page.route('https://api.mouse.rip/history/manifest*', (r) => r.fulfill({ json: { ...archive, equipment } }));
  await page.route(equipment.url, (r) => {
    indexes++;
    return r.fulfill({ body: index, contentType: 'application/json' });
  });
  await page.route(file.url, async (r) => {
    const attempt = ++reads;
    if (attempt === 1) await pending.promise;
    await r.fulfill({ body: attempt === 2 ? body.replace('2092', '2093') : body, contentType: 'application/json' });
  });
  await page.goto('/mhct-archive');
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Explore' }).click();
  const open = main.getByRole('button', { name: 'Compare equipment' });
  await expect(open).toBeVisible();
  expect(indexes).toBe(0);
  await open.click();
  for (const [label, value, match] of [
    ['Mouse', '377', 'Student of the Chi Belt'],
    ['Location', '53', 'Furoma Rift'],
    ['Loot item (optional)', '2092', 'Enerchi'],
  ]) {
    const input = main.getByRole('combobox', { name: label, exact: true });
    await input.fill(value);
    await page.getByRole('listbox').getByRole('option', { name: match, exact: true }).click();
    await picked(page);
  }
  expect(reads).toBe(0);
  const run = main.getByRole('button', { name: 'Compare setups' });
  await run.click();
  await expect.poll(() => reads).toBe(1);
  await main.getByRole('button', { name: 'Cancel' }).click();
  pending.resolve();
  await run.click();
  await main.getByRole('button', { name: 'Try again' }).click();
  await expect(main.getByText('25%', { exact: true })).toBeVisible();
  await expect(main.getByText('0%', { exact: true })).toBeVisible();
  await expect(main.getByText(/Setups share 5 encounters/)).toBeVisible();
  await expect(page).toHaveURL(/view=equipment.*compareBase=except-gift/);
  await page.reload();
  await expect(main.getByText('Equipment comparison', { exact: true })).toBeVisible();
  const download = page.waitForEvent('download');
  await main.getByRole('button', { name: 'Download JSON' }).click();
  const rows = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(rows[0]).toMatchObject({ mhct_mouse_id: 377, encounters: 10, catches: 8, drop_hunts: 2, total_quantity: 5 });
  expect(rows[1]).toMatchObject({ base: 'except-gift', encounters: 5, catches: 4, drop_pct: 0 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const pin = page.url();
  await main.getByRole('combobox', { name: 'From', exact: true }).selectOption('2020-03');
  await expect(main.getByText('Equipment comparison', { exact: true })).toHaveCount(0);
  await expect(page).toHaveURL('/mhct-archive#snapshot=' + archiveId);
  await page.goto(pin.replace('except-gift', '9999'));
  await expect(main.getByRole('alert')).toContainText('no matching equipment');
  expect(reads).toBe(4);
});

test('edit both trend periods independently and reopen a pinned draft without loading hunts', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const reads = await mockIndexes(page);
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url() + ' ' + (r.postData() ?? '')));
  let summaries = 0;
  await page.route(trend, (route) => {
    summaries++;
    return route.fulfill({ json: trendFixture() });
  });
  await page.goto('/mhct-archive' + comparison + '&chart=compare');
  const main = page.getByRole('main');
  const button = (name: string) => main.getByRole('button', { name, exact: true });
  const selected = main.getByRole('group', { name: 'Selected period' });
  const other = main.getByRole('group', { name: 'Comparison period' });
  const editor = main.getByRole('textbox', { name: 'SQL query' });
  await other.getByRole('button', { name: 'Open in SQL editor' }).press('Enter');
  const sql = await editor.inputValue();
  expect(sql).toContain(archiveId);
  expect(sql).toContain("DATE '2020-02-01', DATE '2020-03-01'");
  await expect(button('Run query')).toBeDisabled();
  await expect(main.getByRole('heading', { name: 'Comparison period, Feb 2020 to Mar 2020' })).toBeVisible();
  const edit = "SELECT '<img src=local_only_marker>' AS value";
  await editor.fill(edit);
  await expect(main.getByText(/Review this shared query/)).toHaveCount(0);
  await editor.press('Control+Enter');
  await expect(button('Run query')).toBeDisabled();
  await button('Copy query link').click();
  await expect(main.getByText('Query link copied.')).toBeVisible();
  const shared = await page.evaluate(() => navigator.clipboard.readText());
  const params = new URLSearchParams(new URL(shared).hash.slice(1));
  expect(Object.fromEntries(params)).toMatchObject({
    view: 'trend-sql',
    snapshot: archiveId,
    side: 'comparison',
    chart: 'compare',
    sql: edit,
  });
  expect(params.has('sample')).toBe(false);
  await expect(button('Download SQL')).toHaveCount(0);
  await button('Sample hunts').click();
  await expect(editor).toHaveValue(/SELECT mouse_name/);
  await editor.fill('SELECT 123');
  await button('Monthly drops').click();
  await expect(editor).toHaveValue(edit);
  await button('Back to Explore').click();
  await expect(button('Comparison period')).toHaveAttribute('aria-pressed', 'true');
  await selected.getByRole('button', { name: 'Open in SQL editor' }).click();
  await expect(editor).toHaveValue(/DATE '2019-12-01', DATE '2020-01-01'/);
  await editor.fill('SELECT 42');
  await button('Explore').click();
  await other.getByRole('button', { name: 'Open in SQL editor' }).click();
  await expect(editor).toHaveValue(edit);
  await button('Restore original SQL').click();
  await expect(editor).toHaveValue(sql);
  expect(summaries).toBe(1);
  reads.length = 0;
  await page.goto(shared);
  await expect(editor).toHaveValue(edit);
  await expect(button('Run query')).toBeDisabled();
  await expect(main.getByText(/Review this shared query/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(reads).toEqual([]);
  expect(summaries).toBe(1);
  await button('Back to Explore').click();
  await expect(other).toContainText('10.5% drop rate');
  await expect(button('Comparison period')).toHaveAttribute('aria-pressed', 'true');
  expect(requests.some((url) => url.includes('local_only_marker') || url.includes('/archive-sql/'))).toBe(false);
});

test('location SQL covers all pages and a shared draft restores the filtered results page', async ({ page }) => {
  await mockIndexes(page);
  let reads = 0;
  await page.route(byMouse, (route) => {
    reads++;
    return route.fulfill({ json: lootPage() });
  });
  const path = '/mhct-archive' + pin + '&view=locations&v=1&method=1&mouse=377&location=53&page=2';
  await page.goto(path);
  const main = page.getByRole('main');
  const button = (name: string) => main.getByRole('button', { name, exact: true });
  const editor = main.getByRole('textbox', { name: 'SQL query' });
  await expect(main.getByText('21–21 of 21 results')).toBeVisible();
  await expect(main.locator('a[download$=".sql"]')).toHaveCount(0);
  await button('Open in SQL editor').press('Enter');
  const sql = await editor.inputValue();
  expect(sql).toContain('mouse_id = 377 AND location_id = 53');
  expect(sql).not.toMatch(/LIMIT|OFFSET/i);
  await expect(button('Run query')).toBeDisabled();
  await expect(page).toHaveURL(/view=locations-sql.*location=53&page=2$/);
  await editor.fill('SELECT 42');
  await button('Back to Explore').click();
  await expect(main.getByText('21–21 of 21 results')).toBeVisible();
  await button('Previous').click();
  await button('Open in SQL editor').click();
  await expect(editor).toHaveValue('SELECT 42');
  expect(reads).toBe(1);
  await page.goto(path.replace('view=locations', 'view=locations-sql') + '&sql=SELECT+123');
  await expect(editor).toHaveValue('SELECT 123');
  expect(reads).toBe(1);
  await button('Back to Explore').click();
  await expect(main.getByText('21–21 of 21 results')).toBeVisible();
  await expect(main.getByRole('combobox', { name: 'Location', exact: true })).toHaveValue('Furoma Rift');
  const item = main.getByRole('combobox', { name: 'Loot item' });
  await item.fill('Enerchi');
  await item.press('Enter');
  await picked(page);
  await button('Open in SQL editor').click();
  await expect(editor).toHaveValue(/location_id = 53[^]*AND loot_id = 2092/);
  await expect(page).toHaveURL(/view=locations-sql.*location=53&item=2092$/);
  expect(reads).toBe(2);
});

test('open and share equipment SQL with verified gear, without running it or reloading the comparison', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 790 });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const choices = await mockIndexes(page);
  const archive = archiveFixture();
  const link = (name: string, body: string) => ({
    url: archive.ids.url.replace('ids.json', name),
    bytes: body.length,
    sha256: createHash('sha256').update(body).digest('hex'),
  });
  const rows = JSON.stringify([
    [53, 201912, 7, 8, 5, 4, [[2092, 2, 5]]],
    [53, 201912, 7, 9, 5, 4, []],
  ]);
  const file = { ...link('equipment/377-0.json', rows), mouse: 377, part: 0 };
  const body = JSON.stringify({
    traps: [{ id: 7, name: 'Test trap' }],
    bases: [
      { id: 8, name: 'Gift' },
      { id: 9, name: 'Seasonal' },
    ],
    gift_base_id: 8,
    files: [file],
  });
  const equipment = link('equipment.json', body);
  let names = 0,
    counts = 0,
    corrupt = false;
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url() + ' ' + (r.postData() ?? '')));
  await page.route('https://api.mouse.rip/history/manifest*', (r) => r.fulfill({ json: { ...archive, equipment } }));
  await page.route(equipment.url, (r) => {
    names++;
    return r.fulfill({ body: corrupt ? body.replace('Gift', 'GIFT') : body, contentType: 'application/json' });
  });
  await page.route(file.url, (r) => {
    counts++;
    return r.fulfill({ body: rows, contentType: 'application/json' });
  });
  const path =
    '/mhct-archive' +
    pin +
    '&view=equipment&v=1&method=1&mouse=377&location=53&item=2092&from=2019-12&through=2020-02&trap=7&base=any&compareTrap=any&compareBase=except-gift';
  await page.goto(path);
  const main = page.getByRole('main');
  const button = (name: string) => main.getByRole('button', { name, exact: true });
  const editor = main.getByRole('textbox', { name: 'SQL query' });
  await expect(main.locator('a[download$=".sql"]')).toHaveCount(0);
  await button('Open in SQL editor').press('Enter');
  const sql = await editor.inputValue();
  expect(sql).toContain('base_id IS DISTINCT FROM 8');
  expect(sql).toContain('loot_id = 2092');
  await expect(page).toHaveURL(/view=equipment-sql/);
  const edit = "SELECT 'equipment_draft_marker' AS draft";
  await editor.fill(edit);
  await button('Copy query link').click();
  await expect(main.getByText('Query link copied.')).toBeVisible();
  const shared = await page.evaluate(() => navigator.clipboard.readText());
  expect(Object.fromEntries(new URLSearchParams(new URL(shared).hash.slice(1)))).toEqual({
    ...Object.fromEntries(new URLSearchParams(path.split('#')[1])),
    view: 'equipment-sql',
    sql: edit,
  });
  await button('Back to Explore').click();
  await expect(main.getByText(/Setups share 5 encounters/)).toBeVisible();
  await button('Open in SQL editor').click();
  await expect(editor).toHaveValue(edit);
  expect([names, counts]).toEqual([1, 1]);
  await page.goto(shared);
  await expect(editor).toHaveValue(edit);
  await expect(button('Run query')).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect([names, counts]).toEqual([2, 1]);
  await button('Restore original SQL').click();
  await expect(editor).toHaveValue(sql);
  const before = choices.length;
  await button('Back to Explore').click();
  await expect(main.getByText(/Setups share 5 encounters/)).toBeVisible();
  await expect(main.getByRole('combobox', { name: 'Through', exact: true })).toHaveValue('2020-02');
  await expect(main.getByRole('combobox', { name: 'Trap A', exact: true })).toHaveValue(/Test trap/);
  await expect(main.getByRole('combobox', { name: 'Loot item (optional)' })).toHaveValue('Enerchi');
  expect(
    choices
      .slice(before)
      .map((url) => url.split('?')[0])
      .sort(),
  ).toEqual(['bases', 'traps']);
  expect([names, counts]).toEqual([2, 2]);
  for (const bad of [shared.replace('trap=7', 'trap=9999'), shared.replace('item=2092', 'item=9999')]) {
    await page.goto(bad);
    await expect(main.getByRole('alert')).toContainText('no matching equipment');
    await expect(editor).toHaveCount(0);
  }
  corrupt = true;
  await page.goto(shared);
  await expect(button('Try again')).toBeVisible();
  await expect(editor).toHaveCount(0);
  corrupt = false;
  await button('Try again').click();
  await expect(editor).toHaveValue(edit);
  expect(counts).toBe(2);
  expect(requests.some((url) => url.includes('equipment_draft_marker') || url.includes('/archive-sql/'))).toBe(false);
});

test('share a filtered looter query, reuse its counts and restore the rate basis', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await setupData(page);
  const response = lootPage();
  const row = { ...response.data[0], mhct_cheese_id: 1424, mhct_stage_ids: [49] };
  let reads = 0;
  await page.route('https://api.mouse.rip/history/item-drop-rates/2092?*', (r) => {
    reads++;
    return r.fulfill({ json: { meta: { ...response.meta, total: 1, count: 1 }, data: [row] } });
  });
  await page.goto('/mhct-archive' + pin + '&v=1&method=1&view=looter&target=2092&location=53&cheese=1424&per=hunt');
  const main = page.getByRole('main');
  const button = (name: string) => main.getByRole('button', { name, exact: true });
  const editor = main.getByRole('textbox', { name: 'SQL query' });
  await expect(main.locator('a[download$=".sql"]')).toHaveCount(0);
  await button('Open in SQL editor').press('Enter');
  await expect(editor).toHaveValue(/FROM setup_counts\nWHERE location_id = 53 AND cheese_id = 1424/);
  await expect(editor).toHaveValue(/2092 AS mhct_loot_id/);
  await button('Run query').click();
  await expect(main.getByRole('table')).toBeVisible({ timeout: 15000 });
  const data = page.waitForEvent('download');
  await button('Download JSON').click();
  expect(JSON.parse(await readFile(await (await data).path(), 'utf8'))).toMatchObject([
    {
      mhct_stage_ids: '49',
      hunts: '300',
      catches: '210',
      drop_hunts: '21',
      total_quantity: '42',
      per: 'hunt',
      drop_rate_pct: '7.0',
    },
  ]);
  const edit = 'SELECT hunts, drop_hunts FROM setup_counts';
  await editor.fill(edit);
  await button('Copy query link').click();
  await expect(main.getByText('Query link copied.')).toBeVisible();
  const shared = await page.evaluate(() => navigator.clipboard.readText());
  expect(shared).toContain('view=looter-sql');
  await page.goto(shared);
  await expect(editor).toHaveValue(edit);
  await expect(main.getByRole('table')).toHaveCount(0);
  await expect(button('Download SQL')).toHaveCount(0);
  await button('Back to Explore').click();
  await expect(main.getByRole('combobox', { name: 'Rate basis' })).toHaveValue('hunt');
  await expect(main.getByRole('list', { name: 'Recorded setups' })).toContainText('21 of 300 hunts');
  expect(reads).toBe(2);
  await page.goto(shared.replace('cheese=1424', 'cheese=9999'));
  await expect(main.getByRole('alert')).toContainText('setup or rate is unavailable');
  expect(reads).toBe(2);
});
test('attraction SQL works from a pinned link with no folder and no fictional hunts', async ({ page }) => {
  await setupData(page);
  await page.goto('/mhct-archive' + pin + '&v=1&method=1&view=attraction-sql&target=377');
  const main = page.getByRole('main');
  const button = (name: string) => main.getByRole('button', { name, exact: true });
  await button('Run query').click();
  await expect(main.getByRole('cell')).toHaveText(
    [archiveId, '1', '53', '1424', '49', '300', '377', '250', '200', '170', '80.0', '85.0'],
    { timeout: 15000 },
  );
  await main.getByRole('textbox', { name: 'SQL query' }).fill('SELECT * FROM hunts');
  await button('Run query').click();
  await expect(main.getByRole('alert')).toContainText(/hunts.*does not exist/);
  await button('Restore original SQL').click();
  await button('Back to Explore').click();
  await expect(main.getByRole('list', { name: 'Recorded setups' })).toContainText('80% attraction');
});
