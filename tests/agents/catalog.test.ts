import { test, expect } from 'bun:test';
import sitemap from '@/app/sitemap';
import { catalogPages } from '@/lib/agents/catalog';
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
  expect(gift.match(/Attraction Charm/g)).toHaveLength(1);
  expect(gift).not.toContain('0–0 · 0.00%');
  expect(gift).toContain('quantity unknown · chance unknown');
  expect(gift).toContain('3–4 · 40.00%');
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
