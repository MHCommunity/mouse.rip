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
  expect(match('/index.md')?.canonical).toBe('/');
  expect(match('/guides/trap-progression.md')?.file).toBe('/guides/trap-progression.md');
  expect(match('/guides/trap-progression-guide.md')?.redirect?.pathname).toBe('/guides/trap-progression.md');
  expect(match('/missing.md')?.missing).toBe(true);
  expect(match('/style-guide', { accept: 'text/markdown' })).toBeUndefined();
  expect(match('/', { rsc: '1', accept: 'text/markdown' })).toBeUndefined();
});
test('HEAD and validators use the same UTF-8 representation', async () => {
  const response = (init?: RequestInit) => documentResponse(new Request('https://mouse.rip/', init), '🐭!', '/', '/');
  const head = await response({ method: 'HEAD' });
  expect(await head.text()).toBe('');
  expect(head.headers.get('x-markdown-tokens')).toBe('2');
  expect((await response({ headers: { 'If-None-Match': head.headers.get('etag')! } })).status).toBe(304);
});
