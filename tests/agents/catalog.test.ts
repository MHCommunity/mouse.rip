import { test, expect } from 'bun:test';
import sitemap from '@/app/sitemap';
import { catalogPages } from '@/lib/agents/catalog';
import { getConvertibleContents } from '@/lib/game-data';
import { formatChance, formatQuantity } from '@/lib/reward-values';
import { render } from '@/lib/agents/documents';
test('catalog coverage matches public routes and preserves rate units', () => {
  const pages = catalogPages();
  const paths = new Set(pages.map((p) => p.path));
  const publicPaths = sitemap().map((p) => new URL(p.url).pathname);
  expect([...paths].filter((p) => !publicPaths.includes(p))).toEqual([]);
  expect(
    publicPaths.filter(
      (p) => /^\/(mice|items|locations|regions|groups|userscripts|reference)(\/|$)/.test(p) && !paths.has(p),
    ),
  ).toEqual([]);
  const glossary = pages.find((p) => p.path === '/reference/glossary')!.body;
  for (const term of ['FTA — Failure to attract', 'FTC — Failure to catch', 'Minluck — Minimum luck'])
    expect(glossary).toContain(term);
  const doc = (slug: string) => pages.find((p) => p.path === '/items/' + slug)!.body;
  const gift = doc('2011-bday-gift-convertible');
  const contents = getConvertibleContents(503);
  expect(contents.length).toBeGreaterThan(0);
  for (const row of contents) {
    const lines = gift.split('\n').filter((line) => line.startsWith('- [' + row.name + ']'));
    expect(lines).toHaveLength(1);
    const quantity = row.min === row.max ? String(row.min) : row.min + '–' + row.max;
    expect(lines[0]).toEndWith(
      (row.max ? quantity : 'quantity unknown') + ' · ' + (Number(row.chance) ? row.chance + '%' : 'chance unknown'),
    );
  }
  expect(doc('cheddar-cheese')).toContain(
    '[Meadow](https://mouse.rip/catch-rate-estimator?location=meadow&cheese=cheddar_cheese',
  );
  expect(doc('seasoned-gouda-cheese')).toContain('2017 · attracted mice on 33 of 52 hunts without a charm');
  const mouse = pages.find((p) => p.path === '/mice/acolyte')!;
  expect(mouse.meta?.snapshot_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(mouse.meta?.data_source).toBe('https://api.mouse.rip/docs');
  expect(mouse.body).toContain('https://tsitu.github.io/MH-Tools/');
  expect(mouse.body).toContain('https://mhct.win/');
  expect(mouse.body).toContain('Forgotten');
  expect(mouse.body).toMatch(/\d+(\.\d+)?% attraction/);
  expect(mouse.body).not.toContain('0% effectiveness · 0 luck');
  expect(render({ path: '/', title: 'Home', body: '[Old basket](/items/excluded)' }, paths)).toEndWith('Old basket\n');
});

test('item rows carry no markup and name titles the way the item pages do', () => {
  const pages = catalogPages();
  expect(pages.filter((p) => /<br/i.test(p.body)).map((p) => p.path)).toEqual([]);
  const essence = pages.find((p) => p.path === '/items/magic-essence-craft-item')!.body;
  expect(essence).toContain("1 × Brewer's Boon Potion, 3 × Magic Essence → 6 × Magic Essence (Novice and up)");
  expect(pages.find((p) => p.path === '/items/super-brie-cheese')!.body).toContain(
    'Paid store listing · 1,200 SUPER|brie+ Plus 600 Mobile Charms! × 1200',
  );
});

test('missing quantities and odds stay distinct from observed rewards', () => {
  expect(formatQuantity(0, 0)).toBe('');
  expect(formatChance('0.00')).toBe('');
  expect(formatQuantity(3, 4)).toBe('3–4');
  expect(formatChance('40.00')).toBe('40.00%');
});
