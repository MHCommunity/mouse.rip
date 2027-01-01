import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test } from './fixtures';

test('public HTTP responses agree with the generated documents', async ({ baseURL }) => {
  test.setTimeout(120_000);
  // The suite starts Next's own server. An address given in E2E_BASE_URL is checked as the Worker is.
  const server = process.env.E2E_BASE_URL ? [] : ['--next-server'];
  await promisify(execFile)('bun', ['scripts/check-agents.ts', baseURL!, ...server]);
});

type BrowserTool = {
  name: string;
  annotations: { readOnlyHint: boolean };
  execute: (input: Record<string, string>) => Promise<string>;
};
declare global {
  interface Window {
    registeredTools: Record<string, BrowserTool>;
  }
}
test('read-only tools follow navigation and use public data', async ({ page }) => {
  await page.addInitScript(() => {
    window.registeredTools = {};
    Object.defineProperty(document, 'modelContext', {
      value: {
        registerTool(tool: BrowserTool, { signal }: { signal: AbortSignal }) {
          window.registeredTools[tool.name] = tool;
          signal.addEventListener('abort', () => delete window.registeredTools[tool.name]);
        },
      },
    });
  });
  await page.goto('/about');
  await page.waitForFunction(() => Object.keys(window.registeredTools).length === 8);
  expect(
    await page.evaluate(() => Object.values(window.registeredTools).every((t) => t.annotations.readOnlyHint)),
  ).toBe(true);
  await page.locator('main a[href="/agents"]').first().click();
  await expect(page.getByRole('heading', { name: 'Data and agents', level: 1 })).toBeVisible();
  const example = page.getByRole('link', { name: 'Acolyte Mouse (Markdown) (opens in a new tab)' });
  await expect(example).toHaveAttribute('href', '/mice/acolyte.md');
  await expect(example).toHaveAttribute('target', '_blank');
  await expect(example).toHaveAttribute('rel', /noopener/);
  const read = async (name: string, input: Record<string, string> = {}) =>
    page.evaluate(({ name, input }) => window.registeredTools[name].execute(input), { name, input });
  expect(await read('get_page_markdown')).toContain('# Data and agents');
  expect(await read('search_site', { query: 'sb' })).toContain('super-brie-cheese.md');
  expect(await read('get_mouse', { mouse: 'acolyte' })).toContain('Hunting spot:');
  expect(await read('get_item', { item: 'magic_essence_craft_item' })).toContain('# Magic Essence');
  await page.route('https://api.mouse.rip/items/211/sources', (route) =>
    route.fulfill({ json: { id: 211 }, headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
  expect(JSON.parse(await read('find_item_sources', { id: '211' }))).toEqual({ id: 211 });
  expect(
    await read('compare_setups', {
      location: 'meadow',
      cheese: 'cheddar_cheese',
      weapons: 'acronym_weapon,hot_tub_weapon',
      bases: 'rift_base',
    }),
  ).toContain('catch-rate-estimator/s?');
  expect(await read('get_minimum_luck', { mouse: 'acolyte' })).toContain('Forgotten');
  expect(
    await read('calculate_catch_rate', {
      location: 'meadow',
      cheese: 'cheddar_cheese',
      type: 'physical',
      power: '1000',
      luck: '10',
    }),
  ).toContain('estimated catch rate');
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.goto(
    '/catch-rate-estimator/s?location=meadow&cheese=cheddar_cheese&type=physical&power=1234&luck=9#setup',
  );
  await page.waitForFunction(() => Boolean(window.registeredTools.get_page_markdown));
  const requested = page.waitForRequest((r) => new URL(r.url()).pathname.endsWith('.md'));
  expect(await read('get_page_markdown')).toContain('# Catch rate estimator');
  expect(new URL((await requested).url()).search).toBe('');
});
