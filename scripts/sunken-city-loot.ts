// Writes src/data/generated/sunken-city-loot.json: MHCT's loot per catch in each Sunken City zone and depth band,
// with only the items the Sunken City calculator counts. Same shape as setup-loot.json's entries, so the calculator
// can pool it with poolSetupLoot.
//
//   bun scripts/sunken-city-loot.ts
//
// Kept apart from update-data.js's SETUP_LOOT_ITEMS for now. Moving `sunken_city` into that list (with these item
// types) would refresh it with the weekly data update.

import fs from 'node:fs';
import path from 'node:path';

const API_URL = process.env.API_URL ?? 'https://api.mouse.rip';
const OUT = path.join(import.meta.dir, '..', 'src/data/generated/sunken-city-loot.json');

/** The items the calculator counts, by MHCT item ID. */
export const SUNKEN_CITY_ITEMS: Record<number, string> = {
  1502: 'barnacle_crafting_item',
  1504: 'damaged_coral_crafting_item',
  1505: 'mouse_scale_crafting_item',
  1511: 'sand_dollar_stat_item',
  1503: 'brined_curd_crafting_item',
  1510: 'oxygen_stat_item',
  423: 'anchor_trinket',
  1506: 'predatory_processor_crafting_item',
  1507: 'black_pearl_collectible',
  1508: 'corrupt_trident_collectible',
  1509: 'dinglehopper_collectible',
};

interface ApiSetup {
  stage: string;
  mhct_stage: string;
  cheese: string;
  charm: string | null;
  catches: number;
  loot: { item_id: number; drops_per_catch: number; drop_likelihood: number }[];
}

export function toSetupLoot(json: { data_through: string; setups: ApiSetup[] }) {
  if (!Array.isArray(json.setups) || json.setups.length === 0)
    throw new Error('location-loot/sunken_city has no setups');
  return {
    data_through: json.data_through,
    setups: json.setups.map((setup) => ({
      stage: setup.stage,
      mhct_stage: setup.mhct_stage,
      cheese: setup.cheese,
      charm: setup.charm,
      catches: setup.catches,
      loot: Object.fromEntries(
        setup.loot
          .filter((row) => SUNKEN_CITY_ITEMS[row.item_id])
          .map((row) => [
            SUNKEN_CITY_ITEMS[row.item_id],
            { per_catch: row.drops_per_catch, chance: Math.round(row.drop_likelihood * 100) / 10000 },
          ]),
      ),
    })),
  };
}

if (import.meta.main) {
  const response = await fetch(`${API_URL}/location-loot/sunken_city`, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`location-loot/sunken_city: ${response.status}`);
  const data = toSetupLoot(await response.json());
  fs.writeFileSync(OUT, `${JSON.stringify(data)}\n`);
  console.log(`Wrote ${data.setups.length} Sunken City setups through ${data.data_through}`);
}
