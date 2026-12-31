import { assetRoot, bucketFor } from '../src/lib/agents/http';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

import {
  CALCULATION_DATA,
  ITEM_PAGE_DATA,
  MOUSE_PAGE_DATA,
  SLUG_INDEX,
  WORKER_GAME_DATA_PATH,
  typeSlug,
} from '../src/lib/game-data-files';

const build = Bun.spawnSync(['opennextjs-cloudflare', 'build', ...process.argv.slice(2)], {
  stdin: 'inherit',
  stdout: 'inherit',
  stderr: 'inherit',
});
if (build.exitCode !== 0) process.exit(build.exitCode);

const assetDir = join('.open-next/assets', WORKER_GAME_DATA_PATH);
mkdirSync(assetDir, { recursive: true });

for (const file of [...ITEM_PAGE_DATA, ...MOUSE_PAGE_DATA, ...CALCULATION_DATA]) {
  copyFileSync(join('src/data/generated', file), join(assetDir, file));
}
for (const [kind, source] of [
  ['items', 'game-items.json'],
  ['mice', 'mice.json'],
] as const) {
  const entries: { type: string }[] = JSON.parse(readFileSync(join('src/data/generated', source), 'utf8'));
  writeFileSync(join(assetDir, SLUG_INDEX[kind]), JSON.stringify(entries.map((entry) => typeSlug(entry.type))));
}

const destination = join('.open-next/assets', assetRoot);
const pages: string[] = JSON.parse(readFileSync('build/agents/manifest.json', 'utf8'));
const buckets = new Map<string, Record<string, string>>();
for (const file of [...pages, '/manifest.json', '/search-records.json']) {
  const key = bucketFor(file);
  if (key === file) {
    mkdirSync(dirname(destination + file), { recursive: true });
    copyFileSync('build/agents' + file, destination + file);
  } else {
    const bucket = buckets.get(key) ?? {};
    bucket[file] = readFileSync('build/agents' + file, 'utf8');
    buckets.set(key, bucket);
  }
}
for (const [key, docs] of buckets) writeFileSync(destination + key, JSON.stringify(docs));
