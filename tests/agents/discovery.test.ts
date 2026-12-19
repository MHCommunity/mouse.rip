import { test, expect } from 'bun:test';
import { createHash } from 'node:crypto';
import { guides, indexes, skillPath } from '@/lib/agents/discovery';
import { render } from '@/lib/agents/documents';
import { catalogPath, markdownPath } from '@/lib/agents/http';
test('guide documents retain attribution, tables and links, with a matching skill digest', () => {
  const pages = guides();
  const paths = new Set(pages.map((p) => p.path));
  const files = new Map(pages.map((p) => [markdownPath(p.path), render(p, paths)]));
  indexes(files, pages);
  const peppers = files.get('/guides/jungle-of-dread-peppers.md')!;
  for (const pair of ['Red + Yellow', 'Yellow + Blue', 'Red + Blue']) expect(peppers).toContain('| ' + pair + ' |');
  const traps = files.get('/guides/trap-progression.md')!;
  expect(traps).toContain('https://mouse.rip/guides/rank-progression.md');
  expect(traps).toContain('authors:');
  expect(traps).toContain('| Unlock |');
  expect(files.get('/guides/llms-full.txt')).toContain(traps);
  expect(files.get('/guides/llms-full.txt')).not.toMatch(/<div|<span|01234567891011/);
  const catalog = JSON.parse(files.get('/.well-known/api-catalog')!);
  expect(catalog.linkset).toContainEqual({
    anchor: 'https://api.mouse.rip/mcp',
    'service-doc': [{ href: 'https://api.mouse.rip/docs/mcp', type: 'text/html' }],
  });
  expect(files.get(skillPath)).toContain('https://api.mouse.rip/mcp');
  expect(files.has('/.well-known/poppy.json')).toBe(false);
  const agents = JSON.parse(files.get(catalogPath)!);
  expect(agents.host.identifier).toBe('mouse.rip');
  for (const entry of agents.entries) {
    expect(entry.mediaType).toBe(entry.type);
    expect('url' in entry).not.toBe('data' in entry);
    if (entry.url) expect(files.has(new URL(entry.url).pathname)).toBe(true);
  }
  expect(agents.entries.map((entry: { data?: { endpoint: string } }) => entry.data?.endpoint)).toContain(
    'https://api.mouse.rip/mcp',
  );
  const spec = JSON.parse(files.get('/.well-known/search/openapi.json')!);
  expect(Object.keys(spec.paths['/.well-known/search'].get.responses)).toEqual(['200', '400']);
  const index = JSON.parse(files.get('/.well-known/agent-skills/index.json')!);
  expect(index.skills[0].digest).toBe('sha256:' + createHash('sha256').update(files.get(skillPath)!).digest('hex'));
});
