import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { Markdown } from '@/components/markdown';

test('old item icons embedded in guides use the generated files', () => {
  const html = renderToStaticMarkup(
    <Markdown>
      {'<img class="icon" src="https://i.mouse.rip/images/items/thumbnail/red-pepper-seed-craft-item.png">'}
    </Markdown>,
  );
  expect(html).toContain('/images/items/icons/large/red-pepper-seed-craft-item.webp');
});

test('footnote links point at ids that exist', () => {
  const html = renderToStaticMarkup(<Markdown>{'A claim.[^1]\n\n[^1]: The source.'}</Markdown>);
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]));
  const targets = [...html.matchAll(/ href="#([^"]+)"/g)].map((match) => match[1]);
  expect(targets.length).toBeGreaterThanOrEqual(2);
  for (const target of targets) expect(ids).toContain(target);
});

test('sanitizing still drops script from guide HTML', () => {
  const html = renderToStaticMarkup(
    <Markdown>{'<div onclick="x()">ok</div><script>x()</script><a href="javascript:x()">link</a>'}</Markdown>,
  );
  expect(html).not.toMatch(/onclick|<script|javascript:/);
});

test('a guide table is not a region or a tab stop until the browser finds it wider than the page', () => {
  const html = renderToStaticMarkup(
    <Markdown>{'## Weapons\n\n| Trap | Power |\n| --- | --- |\n| Mouse Trap | 20 |'}</Markdown>,
  );
  expect(html).toContain('<div data-wide-table="" class="');
  expect(html).toContain('<th scope="col"');
  expect(html).not.toMatch(/role="region"|tabindex|aria-label="Table"/);
});
