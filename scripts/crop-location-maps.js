import fs from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

import POSITIONS from '../src/data/location-map-positions.json';

// Cuts each location's picture out of the game's travel map into public/images/locations/map/<slug>.jpg.
//
//   bun run crop:maps             download the map and write every crop
//   bun run crop:maps meadow      only these locations
//   MAP=./map.jpg bun run crop:maps   use a copy of the full-size map you already have
//
// The game's map is one 4124x3299 painting. src/data/location-map-positions.json has, for each mouse.rip location
// id, [x, y]: where the travel page puts that location's marker tip (the bottom of its pointer), in the map's own
// pixels. An optional third value, [dx, dy], moves the crop off that spot, to keep a landmark whole or the map's
// white edge out of the picture. The location page shows a crop for every id in that file, so a new location needs
// its position added and the script run. To measure one: open the travel page's map, and read the
// `.travelPage-map-image-environment` pointer's position relative to `.travelPage-map-image-wrapper`, scaled by
// 4124 / the wrapper's width.

const root = path.join(import.meta.dir, '..');
/** The map the positions were measured on. Another size would put every crop in the wrong place. */
const MAP_SIZE = { width: 4124, height: 3299 };
const MAP_URL = 'https://www.mousehuntgame.com/images/map/map.jpg';
const OUT_DIR = path.join(root, 'public/images/locations/map');

/** The size of each crop, in map pixels. It's also the size of the file: the map isn't scaled. */
const WIDTH = 750;
const HEIGHT = 275;

/** Where the marker's tip lands in a crop. The marker floats above the place it marks, so the tip sits near the top. */
const ANCHOR = { x: WIDTH / 2, y: 70 };

async function loadMap() {
  if (process.env.MAP) return fs.promises.readFile(process.env.MAP);
  const response = await fetch(MAP_URL);
  if (!response.ok) throw new Error(`${MAP_URL}: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

const map = await loadMap();
const { width: mapWidth, height: mapHeight } = await sharp(map).metadata();
if (mapWidth !== MAP_SIZE.width || mapHeight !== MAP_SIZE.height) {
  throw new Error(
    `The map is ${mapWidth}x${mapHeight}, but the positions are measured on a ${MAP_SIZE.width}x${MAP_SIZE.height} map. No crops were written.`,
  );
}
const only = process.argv.slice(2);
const ids = only.length ? only : Object.keys(POSITIONS);
const unknown = ids.filter((id) => !Object.hasOwn(POSITIONS, id));
if (unknown.length) throw new Error(`No map position for: ${unknown.join(', ')}.`);

await fs.promises.mkdir(OUT_DIR, { recursive: true });

for (const id of ids) {
  const [x, y, [dx, dy] = [0, 0]] = POSITIONS[id];
  // Keep the crop on the map; a location by the edge gets a crop that isn't centred on it.
  const left = Math.min(Math.max(Math.round(x - ANCHOR.x + dx), 0), mapWidth - WIDTH);
  const top = Math.min(Math.max(Math.round(y - ANCHOR.y + dy), 0), mapHeight - HEIGHT);
  await sharp(map)
    .extract({ left, top, width: WIDTH, height: HEIGHT })
    // The map's ragged edge is transparent white paper; flatten keeps it white instead of black.
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 82, progressive: true, mozjpeg: true })
    .toFile(path.join(OUT_DIR, `${id.replaceAll('_', '-')}.jpg`));
}

console.log(`Wrote ${ids.length} crop(s) to ${path.relative(root, OUT_DIR)}`);
