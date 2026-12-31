import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { PAGES } from './pages';

/** Typing a decimal into a whole-number field, which shows the field's error. */
async function refuseDecimal(page: Page, label: string) {
  await page.getByLabel(label, { exact: true }).fill('12.5');
  await expect(page.getByRole('alert').filter({ hasText: 'Whole numbers only.' })).toBeVisible();
}

/**
 * Pages with their tools filled in, so the results, errors, and failed loads get checked as well as the empty form.
 * `consoleErrors` is the test's list of console errors, for a check that fails a request on purpose.
 */
const FILLED: {
  name: string;
  path: string;
  fill?: (page: Page, consoleErrors: string[]) => Promise<void>;
}[] = [
  {
    name: 'minluck lookup with no matches',
    path: '/minlucks',
    fill: async (page) => {
      await page.getByRole('searchbox', { name: 'Search mice or groups' }).fill('zyxqqq');
      await expect(page.getByText(/No mice match/)).toBeVisible();
    },
  },
  {
    name: 'map planner with a plan',
    path: '/map-planner',
    fill: async (page) => {
      await page.getByRole('textbox').first().fill('Glazy\nAbominable Snow\nZombie\nBurglar\nNot a mouse');
      await expect(page.getByText(/hunting spots? attracts? at least one of your mice/)).toBeVisible();
    },
  },
  {
    name: 'rank-up calculator with an answer',
    path: '/rank-up-calculator?title=baron_baroness&target=duke_dutchess&progress=42.5&mouse=Glazy',
    fill: async (page) => {
      await expect(page.getByRole('region', { name: 'Result' })).toContainText('catches of Glazy Mouse');
    },
  },
  {
    name: 'catch rate estimator with results',
    path: '/catch-rate-estimator?location=meadow&cheese=cheddar_cheese&weapon=floating_law_upgraded_weapon&base=rainbow_diamond_refractor_base&charm=ultimate_ancient_trinket',
    fill: async (page) => {
      await expect(page.getByRole('term').filter({ hasText: /^Catch rate$/ })).toBeVisible();
      await page.getByText('Other bonuses').click();
    },
  },
  {
    name: 'best setup with results and my items',
    path: '/best-setup?location=fort_rox&stage=Midnight&cheese=crescent_cheese&own_weapons=dark_magic_mirror_weapon,acronym_weapon&own_bases=rift_base',
    fill: async (page) => {
      await expect(page.locator('#results ol > li')).toHaveCount(2);
      await page.getByRole('button', { name: 'Edit my items' }).click();
      await page.getByText('Import gear', { exact: true }).click();
      await page
        .getByLabel('Gear list', { exact: true })
        .fill(
          'Clockwork Base, Power Charm, Luck Charm, Chrome MonstroBot, Sandtail Sentinel, Wooden Base with Target, Ultimate Ancient Charm',
        );
      await expect(page.getByRole('region', { name: 'Gear to add' })).toBeVisible();
    },
  },
  {
    name: 'rank-up calculator with progress over 100%',
    path: '/rank-up-calculator?title=baron_baroness&target=duke_dutchess',
    fill: async (page) => {
      const progress = page.getByLabel('Progress to the next title (%)');
      await progress.fill('150');
      await expect(progress).toHaveAttribute('aria-invalid', 'true');
    },
  },
  {
    name: 'essence calculator refusing a decimal',
    path: '/essence-calculator',
    fill: (page) => refuseDecimal(page, 'Aleth'),
  },
  {
    name: 'queso pump calculator refusing a decimal',
    path: '/queso-pump-calculator',
    fill: (page) => refuseDecimal(page, 'Nachore wanted'),
  },
  {
    name: 'Valour Rift floors refusing a decimal',
    path: '/valour-rift-floors',
    fill: async (page) => {
      await page.getByLabel('Current floor').fill('12.5');
      await expect(
        page.getByRole('alert').filter({ hasText: 'Enter a whole number from 1 to 9,999,999.' }),
      ).toBeVisible();
    },
  },
  {
    name: 'rank-up calculator with an invalid hunt average',
    path: '/rank-up-calculator?wisdom=4500&perhunt=-25',
    fill: async (page) => {
      await expect(page.getByLabel(/Wisdom per hunt/)).toHaveAttribute('aria-invalid', 'true');
    },
  },
  {
    name: 'scavenger planner with two matched items',
    path: '/scavenger-map-planner',
    fill: async (page) => {
      await page.getByLabel('Paste one item per line').fill('Scrap Metal\nRadioactive Sludge');
      await page.getByRole('button', { name: 'Find hunting spots (2)' }).click();
      await expect(page.getByText('2 of 2 items')).toBeVisible();
    },
  },
  {
    name: 'loot drops with results',
    path: '/loot-drops?id=246',
    fill: async (page) => {
      await expect(page.getByRole('list', { name: 'Drops by location' }).getByRole('listitem')).toHaveCount(1);
    },
  },
  {
    name: 'loot drops when MHCT is down',
    path: '/loot-drops',
    fill: async (page, consoleErrors) => {
      await page.route('https://api.mouse.rip/mhct/records/loot/*', (route) =>
        route.fulfill({ status: 503, json: { error: { code: 'unavailable', message: 'MHCT is unavailable.' } } }),
      );
      await page.goto('/loot-drops?id=246', { waitUntil: 'networkidle' });
      await expect(page.getByRole('alert').filter({ hasText: 'Couldn’t load records from MHCT.' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
      // The failed request is logged to the console on purpose.
      consoleErrors.splice(0);
    },
  },
  { name: 'rankings, focused on a mouse', path: '/mice/rankings?by=gold&mouse=glazed' },
  {
    name: 'marketplace with the daily price table open',
    path: '/items/super-brie-cheese',
    fill: async (page) => {
      await page.getByText('Show these prices as a table').click();
      await expect(page.getByRole('table', { name: /Price and amount/ })).toBeVisible();
    },
  },
  {
    name: 'convertible with reward prices',
    path: '/items/unstable-curd-convertible',
    fill: async (page) => {
      await expect(page.getByRole('columnheader', { name: 'Avg. value' })).toBeVisible();
    },
  },
  { name: 'items, filtered', path: '/items?type=stat&sub=currency&tradable=1' },
  { name: 'mice, filtered to nothing', path: '/mice?q=zzzz' },
  { name: 'mice, with a power type chosen', path: '/mice?weakto=arcane' },
  { name: 'userscripts, on a tag with a two-digit count', path: '/userscripts/tags/ui' },
  {
    name: 'search open with results',
    path: '/',
    fill: async (page) => {
      await page.keyboard.press('ControlOrMeta+k');
      await page.getByRole('dialog', { name: 'Search' }).getByRole('combobox').fill('glazy');
      await expect(page.getByRole('option').first()).toBeVisible();
    },
  },
];

const CHECKS = [...PAGES.map((path) => ({ name: path, path, fill: undefined })), ...FILLED];

/** The WCAG 2.2 A and AA rules, which add a minimum size for things to tap. */
async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    help: violation.help,
    targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
    count: violation.nodes.length,
  }));
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} mode`, () => {
    test.use({ colorScheme: scheme });

    for (const check of CHECKS) {
      test(`${check.name} meets WCAG 2.2 AA`, async ({ page, consoleErrors }) => {
        await page.goto(check.path, { waitUntil: 'networkidle' });
        await check.fill?.(page, consoleErrors);
        // Let transitions finish, so colours are measured at rest.
        await page.waitForTimeout(400);
        expect(await audit(page)).toEqual([]);
      });
    }
  });
}
