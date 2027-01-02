/**
 * Small api.mouse.rip feeds the site reads alongside the main catalog: treasure map groups, Library research
 * assignments, M400 locations, event portraits, and King's Crowns power type mastery. Each is reduced to mouse ids here, so the pages
 * join them without matching names at request time.
 *
 * `bun scripts/update-extra-data.js` refreshes only these files from the API, reading mice.json from the snapshot.
 * The weekly update (scripts/update-data.js) runs the same builders with the mice it just fetched.
 */
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(__dirname, '../src/data/generated');
const API_URL = process.env.API_URL ?? 'https://api.mouse.rip';
const REQUEST_TIMEOUT_MS = 60_000;

export const EXTRA_DATA_FEEDS = {
  'mice-image-variants': 'mice-image-variants',
  'map-groups': 'map/groups',
  'library-assignments': 'library-assignments',
  'm400-locations': 'm400-locations',
  'powertype-mastery': 'mice-powertype-mastery',
};

const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** Looks up mice by the names the game's task lists and the API use, which drift from the mouse's own name. */
export function mouseNameIndex(mice) {
  const index = new Map();
  const add = (name, id) => {
    const key = String(name).toLowerCase().replaceAll('’', "'").trim();
    if (key && !index.has(key)) index.set(key, id);
  };
  for (const mouse of mice) {
    add(mouse.name, mouse.id);
    add(mouse.name.replace(/ Mouse$/, ''), mouse.id);
    if (mouse.abbreviated_name) add(mouse.abbreviated_name, mouse.id);
  }
  return index;
}

// Spellings in the API's lists that differ from the mouse's name.
const MISSPELLED = { sorceror: 'sorcerer' };

/** "Students of the Cheese Fang Mice", "Mystic Pawns", "Derpicorn Mice": the singular name, or undefined. */
export function resolveMouseName(name, index) {
  const lower = String(name).toLowerCase().replaceAll('’', "'").trim();
  const base = MISSPELLED[lower] ?? lower;
  const tries = new Set([base]);
  const stripped = base.replace(/ (?:mouse|mice)$/, '');
  tries.add(stripped);
  // A plural on the first word ("Students of the Cheese Belt") or the last ("Mystic Pawns").
  for (const word of [stripped.replace(/^(\w+)s\b/, '$1'), stripped.replace(/s$/, '')]) tries.add(word);
  for (const value of tries) {
    const id = index.get(value) ?? index.get(value + ' mouse');
    if (id !== undefined) return id;
  }
  return undefined;
}

const typeIndex = (mice) => new Map(mice.map((mouse) => [mouse.type, mouse.id]));

/**
 * The legacy MH Improved map groups, keyed by map: each category's name, the cheese or stage it notes, and its mice as
 * ids. A mouse with a subcategory ("Aurora Bocconcini (ABC)") keeps it as a note.
 */
export function buildMapGroups(raw, mice) {
  if (!isRecord(raw)) throw new TypeError('map/groups returned no object');
  const ids = typeIndex(mice);
  /** @type {Record<string, any>} */
  const out = {};
  for (const [key, map] of Object.entries(raw)) {
    if (!Array.isArray(map?.categories)) continue;
    const subcategories = new Map((map.subcategories ?? []).map((sub) => [sub.id, sub.name]));
    const categories = map.categories
      .map((category) => {
        const entries = (category.mice ?? []).flatMap((entry) => {
          const type = typeof entry === 'string' ? entry : entry?.mouse;
          const id = ids.get(type);
          if (id === undefined) return [];
          const note = typeof entry === 'object' ? subcategories.get(entry.subcategory) : undefined;
          return [note ? { id, note } : { id }];
        });
        return {
          name: String(category.name),
          ...(category.subtitle ? { subtitle: String(category.subtitle) } : {}),
          mice: entries,
        };
      })
      .filter((category) => category.mice.length > 0);
    if (categories.length) out[key] = categories;
  }
  return out;
}

// "2 Effervescent Mice using a Tactical trap", "Walker Mice", "10 mice in the Seasonal Garden using Luck Charm".
const TASK = /^(?:(\d+) )?(.+?)(?: in the ([^,(]+?))?(?: using (?:an? |the )?(.+?))?$/i;
// The M400 assignment: "Collect intel from Bark Mice in the Living Garden".
const INTEL = /^Collect intel from (.+?) in the (.+)$/i;

/** One task line, with the mouse it names resolved to an id where it names one. */
export function parseLibraryTask(text, index) {
  const intel = INTEL.exec(String(text).trim());
  if (intel) {
    const id = resolveMouseName(intel[1], index);
    return id === undefined ? { text } : { text, mouse: id, location: intel[2] };
  }
  const match = TASK.exec(String(text).trim());
  if (!match || /^(?:collect|craft) /i.test(text)) return { text };
  const [, count, name, place, using] = match;
  const id = /^mice?$/i.test(name) ? undefined : resolveMouseName(name, index);
  if (id === undefined) return { text };
  const power = using && /^(\w+) trap$/i.exec(using)?.[1]?.toLowerCase();
  return {
    text,
    mouse: id,
    ...(count ? { count: Number(count) } : {}),
    ...(place ? { location: place } : {}),
    ...(power ? { power } : using ? { using } : {}),
  };
}

/** Each research envelope's assignments and task lists, with the mice in them resolved to ids. */
export function buildLibraryAssignments(raw, mice) {
  if (!isRecord(raw)) throw new TypeError('library-assignments returned no object');
  const index = mouseNameIndex(mice);
  /** @type {Record<string, any>} */
  const out = {};
  for (const [type, envelope] of Object.entries(raw)) {
    if (!Array.isArray(envelope?.assignments)) continue;
    out[type] = {
      name: String(envelope.name),
      assignments: envelope.assignments.map((assignment) => ({
        name: String(assignment.name),
        tasks: (assignment.tasks ?? [])
          .filter((task) => Array.isArray(task?.text))
          .map((task) => ({
            // "Three of the following:, with at least one task" is how the game writes it; drop the stray comma.
            title: String(task.title ?? '')
              .replace(/:,/, ',')
              .trim(),
            items: [...new Set(task.text.map(String))].map((line) => parseLibraryTask(line, index)),
          })),
      })),
    };
  }
  return out;
}

/** Each location's M400 intel mice by id, keyed by the game's environment id (the first name in each list is the place). */
export function buildM400Locations(raw, mice) {
  if (!isRecord(raw)) throw new TypeError('m400-locations returned no object');
  const index = mouseNameIndex(mice);
  /** @type {Record<string, any>} */
  const out = {};
  for (const [environment, names] of Object.entries(raw)) {
    if (!Array.isArray(names) || names.length === 0) continue;
    // The list also repeats the area's other names ("Twisted Garden", "S.S. Huntington IV"), which match no mouse.
    const ids = [...new Set(names.slice(1).flatMap((name) => resolveMouseName(name, index) ?? []))];
    out[environment] = { name: String(names[0]), mice: ids };
  }
  return out;
}

/** The mice that count toward each King's Crowns power type mastery, by id. */
export function buildPowerTypeMastery(raw, mice) {
  if (!isRecord(raw)) throw new TypeError('mice-powertype-mastery returned no object');
  const ids = typeIndex(mice);
  return Object.fromEntries(
    Object.entries(raw)
      .filter(([, types]) => Array.isArray(types))
      .map(([power, types]) => [power, [...new Set(types.flatMap((type) => ids.get(type) ?? []))]]),
  );
}

// Keep the original file stem so the image updater gives a redraw its own URL.
export function buildMousePortraits(raw, mice) {
  if (!Array.isArray(raw)) throw new TypeError('Expected a list of mouse portraits');
  const ids = typeIndex(mice);
  const portraits = {};
  for (const { id, type, event, images } of raw) {
    const match = /^https:\/\/www\.mousehuntgame\.com\/images\/mice\/large\/([a-z0-9_]+)\.jpg$/i.exec(images?.large);
    if (
      !match ||
      ids.get(type) !== id ||
      !Number.isInteger(id) ||
      typeof event !== 'string' ||
      !/^[a-z][a-z0-9_]*$/.test(event)
    ) {
      throw new Error('Invalid mouse portrait for ' + type);
    }
    const versions = (portraits[id] ??= {});
    if (Object.hasOwn(versions, event)) throw new Error('Duplicate portrait for ' + type);
    versions[event] = match[1];
  }
  for (const [id, versions] of Object.entries(portraits)) {
    if (!versions.standard || Object.keys(versions).length < 2) throw new Error('Incomplete portraits for mouse ' + id);
  }
  return portraits;
}

const BUILDERS = {
  'mice-image-variants': buildMousePortraits,
  'map-groups': buildMapGroups,
  'library-assignments': buildLibraryAssignments,
  'm400-locations': buildM400Locations,
  'powertype-mastery': buildPowerTypeMastery,
};

const fetchFeed = async (endpoint) => {
  const response = await fetch(`${API_URL}/${endpoint}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${endpoint} responded ${response.status}`);
  return response.json();
};

/**
 * Fetches and builds the extra files. A feed that fails or comes back empty is left out, so the caller keeps last
 * week's file for it.
 */
export async function extraDataFiles(mice, fetchJson = fetchFeed) {
  /** @type {Record<string, any>} */
  const files = {};
  for (const [file, endpoint] of Object.entries(EXTRA_DATA_FEEDS)) {
    try {
      const data = BUILDERS[file](await fetchJson(endpoint), mice);
      if (Object.keys(data).length === 0) throw new Error('nothing matched the mouse list');
      files[file] = data;
    } catch (error) {
      console.warn(`::warning::${file} not updated, keeping the previous snapshot: ${error.message}`);
    }
  }
  return files;
}

if (import.meta.main) {
  const mice = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'mice.json'), 'utf-8'));
  const files = await extraDataFiles(mice);
  for (const [file, data] of Object.entries(files)) {
    fs.writeFileSync(path.join(DATA_DIR, `${file}.json`), `${JSON.stringify(data)}\n`, 'utf-8');
    console.log(`Updated ${file}`);
  }
}
