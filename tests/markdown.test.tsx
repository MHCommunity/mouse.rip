import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { Markdown } from '@/components/markdown';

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
