// Prints the mouse tables the area guides use, from the same generated data the location pages read, so the
// guides' power types, minlucks, and cheeses match the site. Run with the react-server condition, because the data
// helpers are server-only:
//
//   bun --conditions=react-server scripts/area-guide-tables.ts "Queso River" "Prickly Plains"
//
// Each location prints one table per stage (or one table when the location has no stages), listing every mouse the
// game places there with its strongest power type, its lowest minluck, and the cheeses MHCT has seen attract it in
// that stage (charm-free hunts, best rate first). Pass --loot to also print the location's top loot.

import { getLocationLoot, getMiceForRegionName, getMouseAttraction, mouseSlug } from '@/lib/game-data';
import { bestPowerTypes, minlucksByValue, powerTypeLabel } from '@/lib/power-types';
import type { Mouse } from '@/types';

const args = process.argv.slice(2);
const withLoot = args.includes('--loot');
const locations = args.filter((arg) => !arg.startsWith('--'));

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });

/** The mouse's name as the site's tables write it, without the trailing "Mouse". */
export function shortName(mouse: Mouse): string {
  return mouse.name.replace(/ Mouse$/, '');
}

function powerTypes(mouse: Mouse): string {
  return bestPowerTypes(mouse.effectivenesses)
    .map((type) => powerTypeLabel(type))
    .join(', ');
}

function minluck(mouse: Mouse): string {
  const lowest = minlucksByValue(mouse.minlucks)[0];
  return lowest ? String(lowest.value) : 'Unknown';
}

/** Charm-free attraction rows for this mouse here, grouped by stage, each stage's cheeses best rate first. */
function stages(mouse: Mouse, location: string): Map<string, { cheese: string; rate: number; hunts: number | null }[]> {
  const byStage = new Map<string, { cheese: string; rate: number; hunts: number | null }[]>();
  for (const row of getMouseAttraction(mouse.id)) {
    if (row.location !== location || row.charm !== null) continue;
    const stage = row.stage ?? '';
    const list = byStage.get(stage) ?? [];
    list.push({ cheese: row.cheese, rate: row.rate / 100, hunts: row.total_hunts });
    byStage.set(stage, list);
  }
  for (const list of byStage.values()) list.sort((a, b) => b.rate - a.rate);
  return byStage;
}

const escape = (text: string) => text.replaceAll('|', '\\|');

for (const location of locations) {
  const mice = getMiceForRegionName(location);
  console.log(`\n# ${location} (${mice.length} mice)\n`);

  const tables = new Map<string, string[]>();
  const unseen: Mouse[] = [];
  for (const mouse of mice) {
    const seen = stages(mouse, location);
    if (seen.size === 0) unseen.push(mouse);
    for (const [stage, cheeses] of seen) {
      const rows = tables.get(stage) ?? [];
      const cheeseText = cheeses
        .map(({ cheese, rate, hunts }) => `${escape(cheese)} ${rate.toFixed(1)}%${hunts === null ? '' : ` (${hunts})`}`)
        .join('; ');
      rows.push(
        `| [${escape(shortName(mouse))}](/mice/${mouseSlug(mouse.type)}) | ${powerTypes(mouse)} | ${minluck(mouse)} | ${cheeseText} |`,
      );
      tables.set(stage, rows);
    }
  }

  for (const [stage, rows] of [...tables].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`## ${stage || '(no stage)'}\n`);
    console.log('| Mouse | Power type | Minluck | Cheese (attraction, hunts) |');
    console.log('| --- | --- | --- | --- |');
    for (const row of rows) console.log(row);
    console.log('');
  }

  if (unseen.length) {
    console.log(
      `No attraction data: ${listFormat.format(unseen.map((mouse) => `${shortName(mouse)} (${powerTypes(mouse)}, ${minluck(mouse)})`))}\n`,
    );
  }

  if (withLoot) {
    console.log(`## Loot\n`);
    console.log('| Item | Rate | Per catch | Min–max | Best mouse | Catches |');
    console.log('| --- | --- | --- | --- | --- | --- |');
    for (const row of getLocationLoot(location).slice(0, 60)) {
      console.log(
        `| [${escape(row.name)}](/items/${row.slug}) | ${row.rate}% | ${row.drops_per_catch} | ${row.min}–${row.max} | ${escape(row.mouse_name)} | ${row.catches} |`,
      );
    }
    console.log('');
  }
}
