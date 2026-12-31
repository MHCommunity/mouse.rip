// Writes src/data/generated/beanstalk-loot.json: MHCT's Bountiful Beanstalk loot by stage, cheese, and charm, with
// only the items the Bountiful Beanstalk calculator uses. Same shape as one location in setup-loot.json.
//
//   bun scripts/beanstalk-loot.ts
//
// Set API_URL to read from a local `wrangler dev` of the API.

import fs from 'node:fs';
import path from 'node:path';

import { BEANSTALK_LOOT_ITEMS } from '../src/lib/beanstalk-items.ts';

const API_URL = process.env.API_URL ?? 'https://api.mouse.rip';
const LOCATION = 'bountiful_beanstalk';
const OUT = path.join(import.meta.dirname, '../src/data/generated/beanstalk-loot.json');

interface ApiLoot {
  item_id: number;
  drop_likelihood: number;
  drops_per_catch: number;
}

interface ApiSetup {
  stage: string;
  mhct_stage: string;
  cheese: string;
  charm: string | null;
  catches: number;
  loot: ApiLoot[];
}

const items = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, '../src/data/generated/game-items.json'), 'utf-8'),
) as { id: number; type: string }[];
const typesById = new Map(items.map((item) => [item.id, item.type]));
const wanted = new Set<string>(BEANSTALK_LOOT_ITEMS);

const response = await fetch(`${API_URL}/location-loot/${LOCATION}`, { signal: AbortSignal.timeout(60_000) });
if (!response.ok) throw new Error(`location-loot/${LOCATION}: HTTP ${response.status}`);
const json = (await response.json()) as { data_through: string; setups: ApiSetup[] };
if (!Array.isArray(json.setups) || json.setups.length === 0) throw new Error(`location-loot/${LOCATION} has no setups`);

const result = {
  data_through: json.data_through,
  setups: json.setups.map((setup) => ({
    stage: setup.stage,
    mhct_stage: setup.mhct_stage,
    cheese: setup.cheese,
    charm: setup.charm,
    catches: setup.catches,
    loot: Object.fromEntries(
      setup.loot
        .filter((row) => wanted.has(typesById.get(row.item_id) ?? ''))
        .map((row) => [
          typesById.get(row.item_id),
          { per_catch: row.drops_per_catch, chance: Math.round(row.drop_likelihood * 100) / 10000 },
        ]),
    ),
  })),
};

fs.writeFileSync(OUT, `${JSON.stringify(result)}\n`);
console.log(`beanstalk-loot: ${result.setups.length} setups through ${result.data_through}`);
