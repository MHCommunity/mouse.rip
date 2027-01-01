import { archiveFixture } from '../tests/fixtures/hunt-archive';
import { expect, test as base, type Page } from '@playwright/test';

/** A 1×1 transparent PNG, served for every game image so the tests don't wait on i.mouse.rip. */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** Timers that are always current, whenever the tests run. */
export function timers() {
  const hour = 3_600_000;
  const now = Date.now();
  const iso = (offset: number) => new Date(now + offset).toISOString();
  return {
    now: iso(0),
    daily_reset: { at: iso(10 * hour) },
    locations: [
      {
        id: 'forbidden_grove',
        name: 'Forbidden Grove',
        current: { name: 'Open', starts_at: iso(-hour), ends_at: iso(2 * hour) },
        upcoming: [
          { name: 'Closed', starts_at: iso(2 * hour), ends_at: iso(6 * hour) },
          { name: 'Open', starts_at: iso(6 * hour), ends_at: iso(26 * hour) },
        ],
      },
    ],
  };
}

/** Where the Relic Hunter is, as api.mouse.rip answers. */
export function relicHunter() {
  return {
    id: 'laboratory',
    name: 'Laboratory',
    image: 'https://www.mousehuntgame.com/images/environments/laboratory.jpg',
    last_seen: new Date(Date.now() - 20 * 60_000).toISOString(),
  };
}

/** A month of prices ending `endedDaysAgo` days back, so an item's price chart has something to draw. */
export function marketHistory(itemId: number, endedDaysAgo = 0) {
  const day = 86_400_000;
  const start = Date.now() - (30 + endedDaysAgo) * day;
  return {
    item_info: { item_id: itemId, name: 'Test item', currently_tradeable: true },
    market_data: Array.from({ length: 30 }, (_, i) => ({
      date: new Date(start + i * day).toISOString().slice(0, 10),
      price: 1000 + i * 10,
      sb_price: 1 + i / 100,
      volume: 100 + i,
    })),
  };
}

type MhctId = { mhct_id: number; name: string; kind?: string; id?: number | null; type?: string | null };
type MhctStub = {
  /** Each lookup's picker entries, as /mhct/ids/:type lists them. */
  ids?: Partial<Record<string, MhctId[]>>;
  /** The rows for one lookup, MHCT ID, and time period. */
  records?: (kind: string, id: string, time: string) => unknown[];
  filters?: { id: string; name: string; kind: string }[];
};

const LOOT_ROW = {
  location: 'Catacombs',
  stage: null,
  cheese: 'Gouda',
  total_hunts: 100,
  total_catches: 50,
  total_drops: 25,
  min_amt: 1,
  max_amt: 1,
  drop_pct: 50,
};

/**
 * Answer api.mouse.rip's MHCT lookups (/mhct/ids, /mhct/filters, /mhct/records) for the Hunt Data pages. A later
 * call replaces what an earlier one answers.
 */
export async function stubMhct(page: Page, stub: MhctStub = {}) {
  const ids = stub.ids ?? {
    loot: [
      { mhct_id: 246, name: 'Scrap Metal', kind: 'item', id: 246, type: 'scrap_metal_craft_item' },
      { mhct_id: 3, name: 'Radioactive Sludge', kind: 'item', id: 3, type: 'radioactive_sludge_craft_item' },
    ],
  };
  const records = stub.records ?? ((_kind: string, _id: string, time: string) => (time === '3_days' ? [] : [LOOT_ROW]));
  const filters = stub.filters ?? [
    { id: 'all_time', name: 'All Time', kind: 'all_time' },
    { id: '3_days', name: 'Last 3 Days', kind: 'rolling' },
  ];
  await page.route('https://api.mouse.rip/mhct/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/mhct/filters') return route.fulfill({ json: filters });
    const list = path.match(/^\/mhct\/ids\/(\w+)$/);
    if (list) return route.fulfill({ json: ids[list[1]] ?? [] });
    const lookup = path.match(/^\/mhct\/records\/(\w+)\/(\d+)(?:-(\w+))?$/);
    if (lookup) return route.fulfill({ json: records(lookup[1], lookup[2], lookup[3] ?? 'all_time') });
    return route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'Not found' } } });
  });
}

/** Serve the site's outside requests from here, so a slow or changed service can't fail a test. */
export async function stubOutsideServices(page: Page) {
  await stubMhct(page);
  await page.route('https://api.mouse.rip/history/manifest*', (route) => route.fulfill({ json: archiveFixture() }));
  await page.route('https://i.mouse.rip/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
  );
  await page.route('https://api.mouse.rip/timers', (route) => route.fulfill({ json: timers() }));
  await page.route('https://api.mouse.rip/relic-hunter', (route) => route.fulfill({ json: relicHunter() }));
  await page.route('https://api.markethunt.win/items', (route) =>
    route.fulfill({
      json: [106, 114, 157].map((item_id) => ({
        item_info: { item_id },
        latest_market_data: marketHistory(item_id).market_data.at(-1),
      })),
    }),
  );
  await page.route(/^https:\/\/api\.markethunt\.win\/items\/(\d+)$/, (route) =>
    route.fulfill({ json: marketHistory(Number(route.request().url().split('/').pop())) }),
  );
}

/**
 * Every test fails on a console error or an uncaught exception: that's how a hydration mismatch shows up,
 * and it's easy to miss by eye.
 */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await stubOutsideServices(page);
      await use(errors);
      expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * Wait after picking an option in an item picker. Focus returns to the picker's field a moment after the click, and
 * a `fill()` on the next field in that moment would type into the picker just left. Two frames cover it.
 */
export async function picked(page: Page) {
  await page
    .evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    // The pick opened another page, so there is nothing left to wait for.
    .catch(() => {});
}

export { expect };
