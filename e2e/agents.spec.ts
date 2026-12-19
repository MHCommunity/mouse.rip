import { expect, test } from './fixtures';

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
  const read = async (name: string, input: Record<string, string> = {}) =>
    page.evaluate(({ name, input }) => window.registeredTools[name].execute(input), { name, input });
  expect(await read('get_page_markdown')).toContain('# Data and agents');
  expect(await read('search_site', { query: 'sb' })).toContain('super-brie-cheese.md');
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
});
