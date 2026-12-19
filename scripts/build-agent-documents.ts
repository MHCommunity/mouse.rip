import type { IndexedMouse } from '../src/lib/client-index';
import { getStaticSearchRecords, gameItemRecordsFor, toMouseRecord } from '../src/lib/search';
import mice from '../src/data/generated/mice-search.json';
import items from '../src/data/generated/game-items-search.json';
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

// The Worker reads this private asset once per isolate. Only publish results that have public pages.
const records = [
  ...getStaticSearchRecords(),
  ...gameItemRecordsFor(items),
  ...(mice as IndexedMouse[]).map(toMouseRecord),
].filter((record) => paths.has(record.href) || (record.external && /^https:\/\//.test(record.href)));
writeFileSync(root + '/search-records.json', JSON.stringify(records));
