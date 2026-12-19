import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { markdownPath } from '../src/lib/agents/http';
import { render, type Page } from '../src/lib/agents/documents';

const pages: Page[] = [{ path: '/', title: 'mouse.rip', body: 'Community guides, tools and game data for MouseHunt.' }];
const paths = new Set(pages.map((p) => p.path));
const files = new Map(pages.map((page) => [markdownPath(page.path), render(page, paths)]));
const root = 'build/agents';
rmSync(root, { recursive: true, force: true });
files.set('/manifest.json', JSON.stringify([...files.keys()]));
for (const [path, body] of files) {
  mkdirSync(dirname(root + path), { recursive: true });
  writeFileSync(root + path, body);
}
console.log('Generated ' + pages.length + ' Markdown pages.');
