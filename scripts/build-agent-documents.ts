import { catalogPages } from '../src/lib/agents/catalog';
import { guides, indexes } from '../src/lib/agents/discovery';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { markdownPath } from '../src/lib/agents/http';
import { render, type Page } from '../src/lib/agents/documents';

const pages: Page[] = [
  ...guides(),
  ...catalogPages(),
  {
    path: '/',
    title: 'mouse.rip',
    body: 'Community guides, tools and game data for MouseHunt. Browse [sections](/llms.txt), [guides](/guides), [mice](/mice), [items](/items), [locations](/locations) and [tools](/tools).',
  },
];
const paths = new Set(pages.map((p) => p.path));
const files = new Map(pages.map((page) => [markdownPath(page.path), render(page, paths)]));
indexes(files, pages);
const root = 'build/agents';
rmSync(root, { recursive: true, force: true });
files.set('/manifest.json', JSON.stringify([...files.keys()]));
for (const [path, body] of files) {
  mkdirSync(dirname(root + path), { recursive: true });
  writeFileSync(root + path, body);
}
console.log('Generated ' + pages.length + ' Markdown pages.');
