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
  const mouse = pages.find((p) => p.path === '/mice/acolyte')!;
  expect(mouse.body).toContain('Forgotten');
  expect(mouse.body).toMatch(/\d+(\.\d+)?% attraction/);
  expect(mouse.body).not.toContain('0% effectiveness · 0 luck');
  expect(render({ path: '/', title: 'Home', body: '[Old basket](/items/excluded)' }, paths)).toEndWith('Old basket\n');
});
