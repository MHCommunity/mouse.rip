/**
 * Rebuilds src/data/generated/mice-search.json from the mice.json and mice-attraction.json already on disk, the same
 * way `bun run update:data` does, without fetching anything. For a change to what the mouse index holds.
 *
 *   bun scripts/rebuild-mice-search.js
 */
import fs from 'node:fs';
import path from 'node:path';

import { bestSpot } from './update-data.js';
import { slimMouse } from './catalog.ts';

const DATA_DIR = path.join(import.meta.dirname, '../src/data/generated');
const read = (file) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf-8'));

const mice = read('mice.json');
const attraction = read('mice-attraction.json');

const index = mice.map((mouse) => {
  const slim = slimMouse(mouse);
  const spot = bestSpot(attraction[mouse.id] ?? []);
  return spot ? { ...slim, best: spot } : slim;
});

fs.writeFileSync(path.join(DATA_DIR, 'mice-search.json'), `${JSON.stringify(index)}\n`, 'utf-8');
console.log(`Wrote ${index.length} mice to mice-search.json`);
