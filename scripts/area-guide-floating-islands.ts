// Prints the Floating Islands guide's island table: for each of the eight island power types, the mice MHCT has
// seen on Cloud Cheesecake or Extra Rich Cloud Cheesecake at low altitude, the ones high altitude adds, the island's
// Paragon, and the Sky Palace vault mice, each with its minluck for that power type. Run with the react-server
// condition, because the data helpers are server-only:
//
//   bun --conditions=react-server scripts/area-guide-floating-islands.ts

import { getMiceForRegionName, getMouseAttraction, mouseSlug } from '@/lib/game-data';
import { minluckFor, powerTypeLabel, type PowerType } from '@/lib/power-types';
import type { Mouse } from '@/types';

const LOCATION = 'Floating Islands';
const ISLANDS: PowerType[] = ['arcane', 'draconic', 'forgotten', 'hydro', 'law', 'physical', 'shadow', 'tactical'];
const CLOUD_CHEESE = new Set(['Cloud Cheesecake', 'Extra Rich Cloud Cheesecake']);
/** The Cloud Commoners turn up on every island and every power type works on them, so the guide lists them once. */
const COMMONERS = new Set(['daydreamer', 'kite_flyer']);

const mice = getMiceForRegionName(LOCATION);

/** The mice seen in a stage on the island cheeses, with no charm. */
function miceIn(stage: string): Mouse[] {
  return mice.filter(
    (mouse) =>
      getMouseAttraction(mouse.id).some(
        (row) => row.location === LOCATION && row.stage === stage && row.charm === null && CLOUD_CHEESE.has(row.cheese),
      ) && !COMMONERS.has(mouse.type),
  );
}

function link(mouse: Mouse, type: PowerType): string {
  const name = mouse.name.replace(/ Mouse$/, '');
  return `[${name}](/mice/${mouseSlug(mouse.type)}) (${minluckFor(mouse.minlucks, type) ?? '?'})`;
}

const byMinluck = (type: PowerType) => (a: Mouse, b: Mouse) =>
  (minluckFor(a.minlucks, type) ?? 0) - (minluckFor(b.minlucks, type) ?? 0);

console.log('| Island | Low altitude | High altitude adds | Paragon | Sky Palace vault |');
console.log('| --- | --- | --- | --- | --- |');
for (const type of ISLANDS) {
  const label = powerTypeLabel(type);
  const low = miceIn(`${label} Low`).sort(byMinluck(type));
  const lowTypes = new Set(low.map((mouse) => mouse.type));
  const high = miceIn(`${label} High`)
    .filter((mouse) => !lowTypes.has(mouse.type))
    .sort(byMinluck(type));
  // Each island's Paragon is named after its power type: Paragon of the Lawless is law_paragon, and so on.
  const paragon = mice.filter((mouse) => mouse.type === `${type}_paragon`);
  const palace = miceIn(`${label} Palace`).sort(byMinluck(type));
  const cell = (list: Mouse[]) => list.map((mouse) => link(mouse, type)).join(', ') || 'None';
  console.log(`| ${label} | ${cell(low)} | ${cell(high)} | ${cell(paragon)} | ${cell(palace)} |`);
}
