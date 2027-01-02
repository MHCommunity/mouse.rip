import { readFile } from 'node:fs/promises';
import { archiveEvents } from '../src/lib/archive-events';
import { eventHash } from '../src/lib/archive-link';
import { archiveEndpoint, readArchive } from '../src/lib/hunt-archive';
import { expect, test } from './fixtures';

test('load the SQL engine only on Run and export the same typed sample rows', async ({ page }) => {
  const assets: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/archive-sql/')) assets.push(r.url());
  });
  await page.goto('/data');
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'SQL', exact: true }).click();
  await expect(main.getByText(/28 hunts are fictional/)).toBeVisible();
  await main.getByText('hunt_details', { exact: true }).click();
  await expect(main.locator('details[open]').getByText('mouse_name', { exact: true })).toBeVisible();
  expect(assets).toEqual([]);
  await main.getByRole('combobox', { name: 'Example query' }).selectOption('Drops per successful catch');
  await main.getByRole('textbox', { name: 'SQL query' }).press('Control+Enter');
  const table = main.getByRole('table');
  await expect(table).toContainText('Sample Meadow', { timeout: 15000 });
  await expect(table.getByRole('row').filter({ hasText: 'Sample Meadow' }).getByRole('cell')).toHaveText([
    'Sample Meadow',
    '3',
    '1',
    '5',
    '33.33',
  ]);
  expect(assets.some((x) => x.endsWith('duckdb-eh.wasm.gz'))).toBe(true);
  for (const format of ['CSV', 'JSON', 'Parquet']) {
    const download = page.waitForEvent('download');
    await main.getByRole('button', { name: 'Download ' + format }).click();
    const bytes = await readFile(await (await download).path());
    if (format === 'Parquet') {
      expect(bytes.subarray(0, 4).toString()).toBe('PAR1');
      expect(bytes.subarray(-4).toString()).toBe('PAR1');
    } else if (format === 'JSON')
      expect(JSON.parse(bytes.toString())[1]).toMatchObject({
        location_name: 'Sample Meadow',
        drop_hunts: '1',
        crumbs: '5',
      });
    else expect(bytes.toString()).toContain('"Sample Meadow","3","1","5","33.33"');
  }
  await main.getByRole('button', { name: 'Overview' }).click();
  await main.getByRole('button', { name: 'SQL', exact: true }).click();
  await expect(table).toContainText('Sample Meadow');
});

test('Gift of the Dragons examples combine split drops and exclude hunts without gifts', async ({ page }) => {
  await page.goto('/data#view=sql&sample=1&v=2');
  const main = page.getByRole('main');
  const examples = main.getByRole('combobox', { name: 'Example query' });
  const run = main.getByRole('button', { name: 'Run query' });
  const table = main.getByRole('table');
  await examples.selectOption('Gift of the Dragons distribution');
  await run.click();
  await expect(table.getByRole('row')).toHaveCount(14, { timeout: 15000 });
  await expect(table.locator('tbody tr td:first-child')).toHaveText([
    '10',
    '11',
    '12',
    '13',
    '14',
    '15',
    '16',
    '17',
    '18',
    '19',
    '20',
    '50',
    '100',
  ]);
  await expect(table.getByRole('row').filter({ hasText: '14.2857' }).getByRole('cell')).toHaveText([
    '15',
    '2',
    '14.2857',
    '7.0',
  ]);
  await examples.selectOption('Gift of the Dragons summary');
  await run.click();
  await expect(table.getByRole('cell')).toHaveText(
    ['14', '330', '23.5714', '15.5', '15', '10', '100', '23.1939', '13', '19', '50', '100'],
    { timeout: 15000 },
  );
});

test('shared SQL stays idle and local, including when the archive is offline', async ({ page, consoleErrors }) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await page.emulateMedia({ colorScheme: 'dark' });
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url() + ' ' + (r.postData() ?? '')));
  await page.route('https://api.mouse.rip/history/manifest*', (r) => r.fulfill({ status: 503, json: {} }));
  const sql = "SELECT '<img src=private_marker>' AS value, i FROM range(1005) t(i)";
  await page.goto('/data#' + new URLSearchParams({ view: 'sql', v: '1', sample: '1', sql }));
  const main = page.getByRole('main');
  const input = main.getByRole('textbox', { name: 'SQL query' });
  await expect(input).toHaveValue(sql);
  await expect(main.getByText(/sample grew from 12 to 28 hunts/)).toBeVisible();
  await main.getByRole('button', { name: 'Show schema' }).click();
  await expect(main.getByText('loot_per_hunt_item', { exact: true })).toBeVisible();
  await main.getByRole('button', { name: 'Hide schema' }).click();
  await expect(main.getByText(/Review this shared query/)).toBeVisible();
  expect(requests.some((r) => r.includes('/archive-sql/') || r.includes('/history/manifest'))).toBe(false);
  await main.getByRole('button', { name: 'Run query' }).click();
  await expect(main.getByText('First 1,000 rows')).toBeVisible({ timeout: 15000 });
  await expect(main.getByRole('table').getByRole('row')).toHaveCount(51);
  await main.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(main.getByText('51–100 of 1000')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(requests.some((r) => r.includes('private_marker'))).toBe(false);
  await main.getByRole('button', { name: 'Back to hunt archive' }).click();
  await main.getByRole('link', { name: 'Try SQL on sample hunts' }).click();
  await expect(input).toHaveValue(/SELECT mouse_name/);
  const error = consoleErrors.findIndex((text) => text.startsWith('Failed to load resource:') && text.includes('503'));
  if (error >= 0) consoleErrors.splice(error, 1);
});

test('recover from cancellation, invalid SQL, size limits and blocked external reads', async ({ page }) => {
  const attempts: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('example.invalid')) attempts.push(r.url());
  });
  await page.goto('/data#view=sql&sample=1&v=2');
  const main = page.getByRole('main');
  const input = main.getByRole('textbox', { name: 'SQL query' });
  const run = main.getByRole('button', { name: 'Run query' });
  await input.fill('SELECT sum(random()) FROM range(10000000000)');
  await run.click();
  await main.getByRole('button', { name: 'Cancel' }).click();
  await expect(main.getByText('Query cancelled.')).toBeVisible();
  for (const [sql, error] of [
    ['SELECT 1; DELETE FROM hunts', /one SELECT/],
    ['SELECT missing_column FROM hunts', /missing_column/],
    ["SELECT * FROM read_csv_auto('https://example.invalid/blocked.csv')", /disabled|access/i],
    ["SELECT repeat('x',1200000) AS big", /1 MiB/],
  ] as const) {
    await input.fill(sql);
    await run.click();
    await expect(main.getByRole('alert')).toContainText(error, { timeout: 12000 });
    await expect(input).toHaveValue(sql);
  }
  expect(attempts).toEqual([]);
  await input.fill('SELECT * FROM hunts WHERE false');
  await run.click();
  await expect(main.getByText('No matching rows')).toBeVisible();
  await input.fill('SELECT COUNT(*) AS hunts FROM hunts');
  await run.click();
  await expect(main.getByRole('cell', { name: '28', exact: true })).toBeVisible();
});

test('run both Gift of the Dragons queries against the January 1 MHCT export', async ({ page }) => {
  const folder = process.env.MHCT_JAN_01_SNAPSHOT;
  test.skip(!folder, 'Requires the sanitized January 1, 2027 export.');
  test.setTimeout(320000);
  await page.goto('/data#view=sql&sample=1&v=2');
  const main = page.getByRole('main');
  const results = main.getByRole('table');
  const error = main.getByRole('alert');
  const examples = main.getByRole('combobox', { name: 'Example query' });
  const run = main.getByRole('button', { name: 'Run query' });
  await main.getByLabel('Snapshot folder', { exact: true }).setInputFiles(folder!);
  await main
    .getByText(/54,571,121 selected hunts/)
    .or(error)
    .waitFor({ timeout: 30000 });
  await expect(error).toHaveCount(0);
  const manifest = JSON.parse(await readFile(folder + '/manifest.json', 'utf8'));
  const warning = manifest.review_required ? 'This snapshot is under review. ' : '';
  await expect(main.getByText(/Excluded .* loot rows/)).toHaveText(
    warning + 'Excluded 51,936 loot rows and 49 stage rows without a matching hunt.',
  );
  for (const type of ['distribution', 'summary']) {
    await examples.selectOption('Gift of the Dragons ' + type);
    await run.click();
    await results.or(error).waitFor({ timeout: 95000 });
    await expect(error).toHaveCount(0);
    if (type === 'distribution') {
      await expect(results.getByRole('row')).toHaveCount(14);
      await expect(results.getByRole('row').last().getByRole('cell')).toHaveText(['100', '2907', '2.0447', '48.91']);
    } else {
      await expect(results.getByRole('cell')).toHaveText([
        '142175',
        '2849166',
        '20.0399',
        '16.0',
        '50',
        '10',
        '100',
        '15.7071',
        '13',
        '19',
        '50',
        '100',
      ]);
    }
  }
  for (const option of await examples.locator('option:not(:disabled)').allTextContents()) {
    if (option.endsWith('distribution') || option.endsWith('summary')) continue;
    await examples.selectOption(option);
    await run.click();
    await results.or(error).or(main.getByText('No matching rows')).first().waitFor({ timeout: 95000 });
    await expect(error, option).toHaveCount(0);
    await expect(results.getByRole('cell').first(), option).toBeVisible();
    if (option.includes('missed catches'))
      await expect(results.getByRole('row').nth(1).getByRole('cell').last()).toHaveText('NULL');
  }
  await page.setViewportSize({ width: 320, height: 850 });
  await main.getByRole('combobox', { name: 'From year' }).selectOption('2027');
  await expect(results).toHaveCount(0);
  await main
    .getByRole('textbox', { name: 'SQL query' })
    .fill('SELECT (SELECT count(*) FROM hunts), (SELECT count(*) FROM hunt_loot), (SELECT count(*) FROM hunt_stage)');
  await run.click();
  await expect(results.getByRole('cell')).toHaveText(['5918', '27310', '2520'], { timeout: 15000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const download = page.waitForEvent('download');
  await main.getByRole('button', { name: 'Download CSV' }).click();
  const csv = await download;
  expect(csv.suggestedFilename()).toContain('2027-2027');
  expect(await readFile(await csv.path(), 'utf8')).toContain('"5918","27310","2520"');
  await main.getByRole('button', { name: 'Use sample hunts' }).click();
  await expect(results).toHaveCount(0);
  await expect(main.getByText(/28 hunts are fictional/)).toBeVisible();
});

test('read only selected years from the January 1 published snapshot without opening a folder', async ({ page }) => {
  const id = process.env.MHCT_JAN_01_PUBLISHED;
  test.skip(!id, 'Requires the published January 1, 2027 snapshot ID.');
  test.setTimeout(120000);
  await page.unroute('https://api.mouse.rip/history/manifest*');
  const parts: string[] = [];
  page.on('response', (response) => {
    if (response.url().endsWith('.parquet')) parts.push(response.status() + ' ' + response.url());
  });
  await page.goto('/data#snapshot=' + id);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'SQL', exact: true }).click();
  await expect(main.getByText(/54,571,121 selected hunts/)).toBeVisible({ timeout: 25000 });
  expect(parts).toEqual([]);
  const run = main.getByRole('button', { name: 'Run query' });
  await main.getByRole('combobox', { name: 'From year' }).selectOption('2026');
  await main.getByRole('combobox', { name: 'Through year' }).selectOption('2026');
  await main.getByRole('textbox', { name: 'SQL query' }).fill('SELECT count(*), countif(caught) FROM hunts');
  await run.click();
  await expect(main.getByRole('cell')).toHaveText(['4800261', '4327726'], { timeout: 95000 });
  const root = '206 https://mhct-history.mouse.rip/mhct/snapshots/' + id + '/parquet/';
  expect(parts.length).toBeGreaterThan(0);
  for (const part of parts) {
    expect(part.startsWith(root)).toBe(true);
    expect(part.includes('/dimensions/') || part.includes('/year=2026/')).toBe(true);
  }
});

// DuckDB returns text for every non-null cell in a preview.
function expectSqlRows(actual: Record<string, unknown>[], expected: Record<string, unknown>[]) {
  expect(
    actual.map((row, i) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [k, v !== null && typeof expected[i]?.[k] === 'number' ? Number(v) : v]),
      ),
    ),
  ).toEqual(expected);
}

test('ten Great Winter Hunts match the published daily counts without scanning the intervening months', async ({
  page,
  request,
}) => {
  const id = process.env.MHCT_JAN_01_PUBLISHED;
  test.skip(!id, 'Requires the published January 1, 2027 snapshot ID.');
  test.setTimeout(130000);
  await page.unroute(archiveEndpoint + '*');
  const response = await request.get(archiveEndpoint + '?snapshot=' + id);
  const archive = readArchive(await response.json(), id);
  const winter = archiveEvents(archive).find((event) => event.id === 'great_winter_hunt')!;
  const hash = eventHash(archive, { event: winter.id, dates: winter.dates, location: 70, item: 2718 });
  let bytes = 0;
  page.on('response', (part) => {
    if (part.url().endsWith('.parquet')) bytes += Number(part.headers()['content-length']);
  });
  await page.goto('/data' + hash);
  const main = page.getByRole('main');
  const button = (name: string) => main.getByRole('button', { name, exact: true });
  async function rows() {
    const download = page.waitForEvent('download');
    await button('Download JSON').click();
    return JSON.parse(await readFile(await (await download).path(), 'utf8')) as Record<string, unknown>[];
  }
  const expected = await rows();
  expect(expected).toHaveLength(30);
  expect(expected[0]).toMatchObject({ observed_days: 25, catches: 102311, drop_hunts: 9753, total_quantity: 14898 });
  await button('Open in SQL editor').click();
  await button('Run query').click();
  await expect(main.getByRole('table')).toBeVisible({ timeout: 95000 });
  const actual = await rows();
  expectSqlRows(actual, expected);
  expect(bytes).toBeGreaterThan(0);
  expect(bytes).toBeLessThan(256 * 1024 * 1024);
});

test('published setups match both SQL results across pages without fetching Parquet', async ({ page }) => {
  const id = process.env.MHCT_JAN_01_PUBLISHED;
  test.skip(!id, 'Requires the published January 1, 2027 snapshot ID.');
  test.setTimeout(120000);
  await page.unroute(archiveEndpoint + '*');
  const parts: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('.parquet')) parts.push(r.url());
  });
  const main = page.getByRole('main');
  const button = (name: string) => main.getByRole('button', { name, exact: true });
  async function rows(name: string) {
    const download = page.waitForEvent('download');
    await button(name).click({ timeout: 30000 });
    return JSON.parse(await readFile(await (await download).path(), 'utf8')) as Record<string, unknown>[];
  }
  for (const [params, total] of [
    ['looter&target=2092&per=hunt', 116],
    ['attraction&target=377', 51],
  ] as const) {
    await page.goto('/data#snapshot=' + id + '&method=1&v=1&view=' + params + '&page=2');
    const expected = await rows('JSON');
    expect(expected).toHaveLength(total);
    await button('Open in SQL editor').click();
    await expect(page).toHaveURL(/page=2/);
    await button('Run query').click({ timeout: 20000 });
    await expect(main.getByRole('table')).toBeVisible({ timeout: 15000 });
    const actual = await rows('Download JSON');
    expectSqlRows(actual, expected);
    await page.reload();
    await button('Back to Explore').click({ timeout: 30000 });
    await expect(main.getByText('21–40 of ' + total + ' setups')).toBeVisible();
    await expect(page).toHaveURL(/page=2/);
  }
  expect(parts).toEqual([]);
});
