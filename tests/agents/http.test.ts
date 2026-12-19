import { expect, test } from 'bun:test';
import { documentResponse, matchDocument, prefersMarkdown } from '@/lib/agents/http';
test('explicit preference, media ranges and refusals', () => {
  for (const value of ['text/markdown', 'text/html;q=.1, TEXT/MARKDOWN;q=0.8', 'text/markdown, */*'])
    expect(prefersMarkdown(value)).toBe(true);
  for (const value of [
    '*/*',
    'text/*',
    'text/markdown;q=0',
    'text/markdown;q=oops',
    'text/markdown;q=.1,text/html',
    'text/markdown;q=.5,*/*',
  ])
    expect(prefersMarkdown(value)).toBe(false);
});
test('only registered public pages negotiate', () => {
  const routes = new Set(['/index.md', '/guides/trap-progression.md']);
  const match = (path: string, headers = {}) =>
    matchDocument(new Request('https://mouse.rip' + path, { headers }), routes);
  expect(match('/?format=markdown')?.file).toBe('/index.md');
  expect(match('/index?format=markdown')).toBeUndefined();
  expect(match('/index.md')?.canonical).toBe('/');
  expect(match('/guides/trap-progression.md')?.file).toBe('/guides/trap-progression.md');
  expect(match('/guides/trap-progression-guide.md')?.redirect?.pathname).toBe('/guides/trap-progression.md');
  expect(match('/missing.md')?.missing).toBe(true);
  expect(match('/style-guide', { accept: 'text/markdown' })).toBeUndefined();
  expect(match('/', { rsc: '1', accept: 'text/markdown' })).toBeUndefined();
});
test('a shared setup reads as the estimator and keeps its inputs', () => {
  const routes = new Set(['/catch-rate-estimator.md']);
  const match = (path: string, headers = {}) =>
    matchDocument(new Request('https://mouse.rip' + path, { headers }), routes);
  const shared = '/catch-rate-estimator/s?location=meadow&cheese=cheddar_cheese';
  expect(match(shared, { accept: 'text/markdown' })).toEqual({
    file: '/catch-rate-estimator.md',
    canonical: '/catch-rate-estimator',
  });
  expect(match(shared.replace('/s?', '/s.md?'))?.canonical).toBe('/catch-rate-estimator');
  expect(match(shared)?.alternate).toBe('/catch-rate-estimator.md?location=meadow&cheese=cheddar_cheese');
  expect(match('/catch-rate-estimator?location=meadow')?.alternate).toBe('/catch-rate-estimator.md');
  expect(match('/catch-rate-estimator/sample.md')?.missing).toBe(true);
});
test('only the pages themselves are left for search engines to index', async () => {
  const robots = async (path: string, canonical?: string, dynamic = false) =>
    (await documentResponse(new Request('https://mouse.rip' + path), '[]', path, canonical, 200, dynamic)).headers.get(
      'x-robots-tag',
    );
  expect(await robots('/results.json', undefined, true)).toBe('noindex');
  expect(await robots('/results.md', undefined, true)).toBe('noindex');
  expect(await robots('/mice/acolyte.md', '/mice/acolyte')).toBe('noindex');
  expect(await robots('/mice/acolyte', '/mice/acolyte')).toBeNull();
  // An address with format=markdown serves only the document, so it is a copy of the page.
  const chosen = await documentResponse(
    new Request('https://mouse.rip/mice/acolyte?format=markdown'),
    '# Acolyte',
    '/mice/acolyte',
    '/mice/acolyte',
  );
  expect(chosen.headers.get('x-robots-tag')).toBe('noindex');
  expect(await robots('/llms.txt')).toBeNull();
});
test('HEAD and validators use the same UTF-8 representation', async () => {
  const response = (init?: RequestInit) => documentResponse(new Request('https://mouse.rip/', init), '🐭!', '/', '/');
  const head = await response({ method: 'HEAD' });
  expect(await head.text()).toBe('');
  expect(head.headers.get('x-markdown-tokens')).toBe('2');
  expect((await response({ headers: { 'If-None-Match': head.headers.get('etag')! } })).status).toBe(304);
});

test('a changed snapshot invalidates a previously cached document', async () => {
  const url = 'https://mouse.rip/mice/acolyte.md';
  const read = (text: string, etag = '') =>
    documentResponse(
      new Request(url, { headers: { 'If-None-Match': etag } }),
      text,
      '/mice/acolyte.md',
      '/mice/acolyte',
    );
  const old = (await read('100 hunts')).headers.get('etag')!;
  expect((await read('100 hunts', old)).status).toBe(304);
  const updated = await read('125 hunts', old);
  expect(updated.status).toBe(200);
  expect(updated.headers.get('etag')).not.toBe(old);
  expect(await updated.text()).toBe('125 hunts');
});
