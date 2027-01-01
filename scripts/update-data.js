import fs from 'node:fs';
import path from 'node:path';

import chestAliases from '../src/data/chest-aliases.json' with { type: 'json' };
import { CATALOG_FORMAT_VERSION, POWER_TYPE_ORDER } from '../src/lib/catch-rate/data.ts';
import { extraDataFiles } from './update-extra-data.js';
import { attractionRows, bestAttractionRow } from '../src/lib/attraction.ts';
import { minluck } from '../src/lib/catch-rate/engine.ts';
import { TRAP_ART_RULE } from '../src/lib/trap-art.ts';

const DATA_DIR = path.join(__dirname, '../src/data/generated');
// Override to update from a local `wrangler dev` of the API.
const API_URL = process.env.API_URL ?? 'https://api.mouse.rip';
const pendingFiles = new Map();

// Written compact: only the build reads these, and it keeps the weekly diffs small.
const stage = (file, data) => {
  pendingFiles.set(file, `${JSON.stringify(data)}\n`);
};

/**
 * Works out each mouse's minlucks with the site's own formula. The upstream figures are one too high in a few cells,
 * and this way the mouse pages, the minlucks table and the estimator all show the same number.
 */
const setMinlucks = (mice) => {
  for (const mouse of mice) {
    const power = mouse.effectivenesses?.power;
    if (!mouse.minlucks || !(power > 0)) continue;
    for (const type of Object.keys(mouse.minlucks)) {
      if (!(type in mouse.effectivenesses)) continue;
      mouse.minlucks[type] = minluck(mouse.effectivenesses[type] / 100, power) ?? 0;
    }
  }
};

/**
 * A mouse as the client-side mouse index has it: what site search, the /mice browser, the minlucks table, and the
 * rank-up calculator need, without the descriptions and images that make the full file ~3MB.
 */
export const slimMouse = (mouse) => {
  // Non-zero power-type effectivenesses, so the browser can work out what a mouse is weak to with bestPowerTypes()
  // rather than this script re-implementing the rule. `power` is the mouse's power stat, not a power type, so it
  // doesn't belong here.
  const eff = {};
  for (const [type, value] of Object.entries(mouse.effectivenesses ?? {})) {
    if ('power' !== type && value > 0) eff[type] = value;
  }
  const power = mouse.effectivenesses?.power;

  return {
    id: mouse.id,
    type: mouse.type,
    name: mouse.name,
    abbreviated_name: mouse.abbreviated_name,
    group: mouse.group,
    subgroup: mouse.subgroup,
    minlucks: mouse.minlucks,
    // For the rank-up calculator's "in catches of" answer, and the /mice browser's sort.
    wisdom: mouse.wisdom,
    points: mouse.points,
    gold: mouse.gold,
    // The mouse's power stat, for the minlucks table and the /mice browser's sort.
    power: power > 0 ? power : undefined,
    eff: Object.keys(eff).length > 0 ? eff : undefined,
    // The game's ids for the areas it lives in, for the location, region, and event filters.
    env: mouse.environments?.length ? mouse.environments : undefined,
  };
};

const slugify = (value) => String(value).replaceAll('_', '-');

// The CDN's large folder mirrors images.upscaled when it exists. Some equipment only
// has a white inventory icon there, but the API also supplies the transparent trap art.
export function trapArtSlugs(items) {
  return items
    .filter(({ images }) => images?.trap && !images.upscaled && !images.transparent_large)
    .map(({ type }) => slugify(type))
    .sort();
}

/**
 * The trap-art list as differences from the rule in src/lib/trap-art.ts (weapons and skins use trap art), so the
 * browser carries the couple of dozen exceptions rather than every slug.
 */
export function trapArtExceptions(items) {
  const trap = new Set(trapArtSlugs(items));
  const slugs = items.map(({ type }) => slugify(type)).sort();
  return {
    add: slugs.filter((slug) => trap.has(slug) && !TRAP_ART_RULE.test(slug)),
    remove: slugs.filter((slug) => !trap.has(slug) && TRAP_ART_RULE.test(slug)),
  };
}

// MHCT logs a few areas under their own names, but they share a page here.
const DROP_LOCATION_ALIASES = {
  'Twisted Garden': 'Living Garden',
  'Cursed City': 'Lost City',
  'Sand Crypts': 'Sand Dunes',
};

const MIN_LOCATION_LOOT_CATCHES = 500;

// The API's mouse loot comes in this many parts (/mouse-loot/parts/1 to 16).
const LOOT_PARTS = 16;

// The calculators that work out loot per catch for a setup, and the items each
// one uses, by the API's location ID. Only these items are kept in setup-loot.
const SETUP_LOOT_ITEMS = {
  // Furoma Rift calculator: Enerchi in the Training Grounds.
  rift_furoma: ['combat_energy_stat_item'],
  // Moussu Picchu calculator: vines, Dragon Scales, and the Windy and Rainy Potions.
  moussu_picchu: [
    'arcanevine_crafting_item',
    'shadowvine_crafting_item',
    'dragon_scale_crafting_item',
    'wind_cheese_potion',
    'rain_cheese_potion',
  ],
  // Bristle Woods Rift sand calculator: the Rift loot that charges the Obelisk.
  rift_bristle_woods: [
    'rift_clockwork_cog_stat_item',
    'rift_quantum_quartz_stat_item',
    'rift_sprocket_stat_item',
    'rift_hourglass_sand_stat_item',
    'runic_string_cheese_potion',
  ],
};

// Without a timeout, one hung request would stall the weekly job until GitHub kills it.
const REQUEST_TIMEOUT_MS = 60_000;

const readGeneratedText = (file) => {
  try {
    return fs.readFileSync(path.join(DATA_DIR, `${file}.json`), 'utf-8');
  } catch {
    return null;
  }
};

const flushPendingFiles = () => {
  const changed = [...pendingFiles].filter(([file, contents]) => readGeneratedText(file) !== contents);
  // A no-op refresh leaves the catalog revision and Markdown validators intact.
  if (changed.length)
    changed.push(['snapshot', JSON.stringify({ date: new Date().toISOString().slice(0, 10) }) + '\n']);
  for (const [file, contents] of changed) {
    fs.writeFileSync(path.join(DATA_DIR, `${file}.json`), contents, 'utf-8');
  }
};

const readGenerated = (file, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${file}.json`), 'utf-8'));
  } catch {
    return fallback;
  }
};

export const requireArray = (value, label) => {
  if (!Array.isArray(value)) {
    throw new TypeError(`${label} returned ${null === value ? 'null' : typeof value}; expected an array`);
  }
  return value;
};

const requireRecord = (value, label) => {
  if (!value || Array.isArray(value) || 'object' !== typeof value) {
    throw new TypeError(`${label} returned ${null === value ? 'null' : typeof value}; expected an object`);
  }
  return value;
};

export function requireCatchRateData(data, previous) {
  requireRecord(data, 'catch-rate-data');
  if (data.formatVersion !== CATALOG_FORMAT_VERSION) {
    throw new Error(`Unsupported catch rate catalog format: ${data.formatVersion}`);
  }
  const lookups = ['locations', 'stages', 'cheeses', 'populationCharms'];
  const widths = { mice: 6 + POWER_TYPE_ORDER.length, weapons: 8, bases: 8, charms: 8 };
  for (const key of [...lookups, 'populations', ...Object.keys(widths)]) {
    const rows = requireArray(data[key], `catch-rate-data.${key}`);
    validateMinimumCoverage(`catch-rate.${key}`, rows.length, previous[key]?.length ?? 0);
  }
  const groups = requireRecord(data.groups, 'catch-rate-data.groups');
  validateMinimumCoverage('catch-rate.groups', Object.keys(groups).length, Object.keys(previous.groups ?? {}).length);

  // A single missing mouse can pass the size check and leave many populations pointing past the table.
  for (const [key, width] of Object.entries(widths)) {
    const strings = key === 'mice' ? 2 : 3;
    const invalid = data[key].findIndex(
      (row) =>
        !Array.isArray(row) ||
        row.length !== width ||
        row.some((value, i) => (i < strings ? typeof value !== 'string' : !Number.isFinite(value))),
    );
    if (invalid !== -1) throw new Error(`Invalid catch-rate-data.${key}[${invalid}]`);
  }
  for (const [index, row] of data.populations.entries()) {
    const label = `catch-rate-data.populations[${index}]`;
    if (
      !Array.isArray(row) ||
      row.length < 8 ||
      row.length % 2 ||
      row.some((n) => !Number.isSafeInteger(n) || n < 0) ||
      row[4] > 1
    ) {
      throw new Error(`Invalid ${label}`);
    }
    for (const [column, key] of lookups.entries()) {
      if (data[key][row[column]] == null) throw new Error(`${label} references missing ${key}[${row[column]}]`);
    }
    for (let i = 6; i < row.length; i += 2) {
      if (row[i] >= data.mice.length || row[i + 1] > 10_000)
        throw new Error(`Invalid mouse or rate in ${label} at column ${i}`);
    }
  }
  return data;
}

// The page maps every effect's items, so a record missing a field would break the build, not just one row.
export const requireTrapEffects = (locations, label) => {
  const fail = (where, field) => {
    throw new TypeError(`${label}: ${where} has no valid ${field}`);
  };
  locations.forEach((location, l) => {
    if ('string' !== typeof location?.location) fail(`location ${l}`, 'location');
    if (!Array.isArray(location.effects)) fail(location.location, 'effects');
    location.effects.forEach((effect, e) => {
      const where = `${location.location} effect ${e}`;
      if ('string' !== typeof effect?.name) fail(where, 'name');
      if ('string' !== typeof effect.effect) fail(where, 'effect');
      if (!Array.isArray(effect.items)) fail(where, 'items');
      for (const item of effect.items) {
        if ('string' !== typeof item?.type || 'string' !== typeof item.name) fail(where, 'item');
      }
    });
  });
  return locations;
};

// Labels allowed to shrink past the coverage floor on this run, for when the API
// deliberately serves less (e.g. ALLOW_SHRINK=item-drops,location-loot).
const ALLOW_SHRINK = new Set(
  (process.env.ALLOW_SHRINK ?? '')
    .split(',')
    .map((label) => label.trim())
    .filter(Boolean),
);

export const validateMinimumCoverage = (label, currentCount, previousCount, ratio = 0.9) => {
  const minimum = Math.max(1, Math.floor(previousCount * ratio));
  if (currentCount < minimum && ALLOW_SHRINK.has(label)) {
    console.warn(`${label}: ${currentCount} records, down from ${previousCount}; allowed by ALLOW_SHRINK`);
    return;
  }
  if (currentCount < minimum) {
    throw new Error(
      `${label}: received ${currentCount} records, expected at least ${minimum} ` +
        `based on the previous ${previousCount}; refusing to replace the snapshot`,
    );
  }
};

// The game API sometimes returns names HTML-escaped (e.g. "&lt3 Gift Basket",
// without the semicolon). React renders those literally, so decode them once here.
const NAME_KEYS = new Set(['name', 'mouse_name', 'abbreviated_name', 'convertible']);
const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", '#39': "'" };

const decodeEntities = (value) => value.replace(/&(lt|gt|amp|quot|apos|#39);?/g, (_, entity) => ENTITIES[entity]);

const decodeNameEntities = (value) => {
  if (Array.isArray(value)) return value.map(decodeNameEntities);
  if (value && 'object' === typeof value) {
    for (const [key, child] of Object.entries(value)) {
      value[key] = NAME_KEYS.has(key) && 'string' === typeof child ? decodeEntities(child) : decodeNameEntities(child);
    }
  }
  return value;
};

export function storeRewards(rows) {
  // Keep historical listings, without storefront copy, prices or platform-specific SKUs.
  return rows.map(({ name, items }) => {
    if (typeof name !== 'string' || !name || !Array.isArray(items) || !items.length)
      throw new Error('Invalid store listing');
    return {
      name,
      items: items.map(({ type, quantity }) => {
        if (typeof type !== 'string' || !type || !Number.isSafeInteger(quantity) || quantity < 1)
          throw new Error('Invalid store reward');
        return { type, quantity };
      }),
    };
  });
}

export function requirePotions(rows) {
  const item = (part) =>
    part && typeof part.type === 'string' && part.type && typeof part.name === 'string' && part.name;
  const amount = (part) => item(part) && Number.isSafeInteger(part.quantity) && part.quantity > 0;
  for (const potion of rows) {
    if (
      !item(potion) ||
      !Array.isArray(potion.recipes) ||
      !potion.recipes.length ||
      !potion.recipes.every(
        (r) =>
          amount(r.input) &&
          amount(r.output) &&
          Number.isFinite(r.gold_cost) &&
          r.gold_cost >= 0 &&
          typeof r.title_required === 'string' &&
          r.title_required,
      )
    ) {
      throw new Error('Invalid potion recipe');
    }
  }
}

// The feed can return every recipe but omit the ingredient data for all of them.
// A recipe with an unknown formula explicitly sets both fields to null.
export function requireRecipeIngredients(rows) {
  let known = 0;
  for (const { type, ingredients, ingredient_source } of rows) {
    if (ingredients === null && ingredient_source === null) continue;
    if (!Array.isArray(ingredients) || !ingredients.length || !ingredient_source) {
      throw new Error(`Missing ingredient data for ${type}`);
    }
    known++;
  }
  if (!known) throw new Error('No recipes have known ingredients');
}

const updateDataFiles = async () => {
  const files = [
    { file: 'store', shape: 'array', validateCoverage: true, optional: true },
    { file: 'potions', shape: 'array', validateCoverage: true, optional: true, validate: requirePotions },
    { file: 'shops', shape: 'array', validateCoverage: true, optional: true },
    { file: 'recipes', shape: 'array', validateCoverage: true, optional: true, validate: requireRecipeIngredients },
    { file: 'environments-events', shape: 'array', validateCoverage: false },
    { file: 'environments', shape: 'array', validateCoverage: true },
    { file: 'mice', shape: 'array', validateCoverage: true },
    { file: 'mice-groups', shape: 'array', validateCoverage: true },
    { file: 'mice-regions', shape: 'array', validateCoverage: true },
    { file: 'titles', shape: 'array', validateCoverage: true },
    { file: 'relic-hunter-hints', shape: 'record', validateCoverage: true },
    // What hunters call items for short, from MH Improved's Enhanced Search by way of the API.
    { file: 'item-abbreviations', shape: 'record', validateCoverage: true },
    // The community trap effects sheet, which the API reads and links to items. The sheet can be down or
    // misread, so a failure keeps last week's snapshot instead of stopping the rest of the update.
    { file: 'trap-effects', shape: 'array', validateCoverage: true, validate: requireTrapEffects, optional: true },
    { file: 'game-items', shape: 'array', validateCoverage: true },
  ];

  const itemsToSkip = new Set([
    'arch_duke_achievement',
    'bucket_o_cannon_parts_crafting_item',
    'charm_level_2_trinket_slot',
    'charm_level_3_trinket_slot',
    'expired_cheese',
    'fools_claw_shot_crate_convertible',
    'halloween_2020_journal_theme_collectible',
    'tournament_reaper_skin',
  ]);

  let gameItems = [];
  let mice = [];

  // Staging keeps the previous snapshot intact if a required feed fails validation.
  for (const config of files) {
    const { file } = config;
    const endpoint = 'game-items' === file ? 'items' : file;
    let json;
    try {
      json = await fetchJson(endpoint);
      json = 'array' === config.shape ? requireArray(json, endpoint) : requireRecord(json, endpoint);
      if (file === 'store') json = storeRewards(json);
      config.validate?.(json, endpoint);

      if (config.validateCoverage) {
        const previous = readGenerated(file, 'array' === config.shape ? [] : {});
        validateMinimumCoverage(
          file,
          'array' === config.shape ? json.length : Object.keys(json).length,
          'array' === config.shape && Array.isArray(previous) ? previous.length : Object.keys(previous).length,
        );
      }
    } catch (error) {
      if (!config.optional) throw error;
      // A ::warning:: line shows as an annotation on the GitHub Actions run.
      console.warn(`::warning::${file} not updated, keeping the previous snapshot: ${error.message}`);
      continue;
    }

    console.log(`Updating ${file}...`);

    if ('game-items' === file) {
      json = json.filter((item) => !itemsToSkip.has(item.type));
      gameItems = json;
      stage(file, json);
      stage('item-trap-art', trapArtExceptions(json));

      // The client-side item index: the only item data that ever reaches the
      // browser. Shared by site search and the /items browser, so
      // it downloads once and stays cached — carry every field they filter on.
      const slim = json.map((item) => ({
        id: item.id,
        name: item.name,
        type: item.type,
        classification: item.classification,
        tradable: item.is_tradable || undefined,
        tags: item.tags?.length ? item.tags : undefined,
      }));
      stage('game-items-search', slim);

      // Small cheese (bait) + location name → slug lookup, used to cross-link
      // MHCT attraction/drop tables to item and location pages.
      const cheese = {};
      for (const item of json) {
        if (item.classification !== 'bait') continue;
        const itemSlug = slugify(item.type);
        const name = item.name.toLowerCase();
        cheese[name] = itemSlug;
        const stripped = name.replace(/\s*cheese$/, '');
        if (stripped !== name && !cheese[stripped]) cheese[stripped] = itemSlug;
      }
      const locations = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/locations.json'), 'utf-8'));
      const location = {};
      for (const region of locations) {
        for (const loc of region.locations) location[loc.name.toLowerCase()] = loc.id;
      }
      stage('name-lookup', { cheese, location });
      continue;
    }

    if ('mice' === file) setMinlucks(json);

    stage(file, json);

    if ('mice' === file) {
      mice = json;
      stage('mice-search', json.map(slimMouse));
    }
  }

  await updateRelationalData(gameItems, mice);
  for (const [file, data] of Object.entries(await extraDataFiles(mice, fetchJson))) stage(file, data);
  flushPendingFiles();
};

const fetchJson = async (endpoint) => {
  const response = await fetch(`${API_URL}/${endpoint}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`${endpoint} responded ${response.status}`);
  }
  const json = await response.json();
  if (undefined === json || null === json) {
    throw new TypeError(`${endpoint} returned no JSON data`);
  }
  // Every response, not just the item list: names reach the site from several
  // endpoints (reverse convertibles, attraction, map relations…).
  return decodeNameEntities(json);
};

/**
 * Fetch one endpoint per entity (or per part of a split file), a few at a time.
 *
 * A 404 is a legitimate empty result unless `allowMissing` is off. Any other
 * failure after retries aborts the update, because omitting even one failed
 * entity would replace a complete snapshot with partial data.
 */
export const fetchPerEntity = async (
  label,
  ids,
  endpoint,
  {
    concurrency = 12,
    fetchImpl = fetch,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    parse = requireArray,
    allowMissing = true,
  } = {},
) => {
  const results = {};
  const failures = [];
  let done = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < ids.length) {
      const id = ids[cursor++];
      let rows = null;
      let lastError = null;
      for (let attempt = 0; attempt < 3 && rows === null; attempt++) {
        try {
          const response = await fetchImpl(`${API_URL}/${endpoint(id)}`, {
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          });
          // A 404 is a real answer: this entity has no rows.
          if (404 === response.status && allowMissing) {
            rows = [];
            break;
          }
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const json = await response.json();
          rows = decodeNameEntities(parse(json, `${label} entity ${id}`));
        } catch (error) {
          lastError = error;
          if (attempt === 2) break;
          await sleep(300 * (attempt + 1));
        }
      }

      if (rows === null) {
        failures.push({ id, error: lastError });
      } else if (Object.keys(rows).length > 0) {
        results[id] = rows;
      }

      done++;
      if (0 === done % 500) console.log(`  ${label}: ${done}/${ids.length}`);
    }
  };

  await Promise.all(Array.from({ length: concurrency }, worker));

  if (failures.length > 0) {
    const sample = failures
      .slice(0, 8)
      .map(({ id, error }) => `${id} (${error instanceof Error ? error.message : 'unknown error'})`)
      .join(', ');
    throw new Error(
      `${label}: ${failures.length}/${ids.length} requests failed after retries: ${sample}; ` +
        'refusing to write a partial dataset',
    );
  }
  console.log(`  ${label}: ${Object.keys(results).length} of ${ids.length} returned data`);
  return results;
};

/**
 * Each SETUP_LOOT_ITEMS location's setups (stage, cheese and charm, with a null
 * charm for every charm together), with only the listed items' loot, by type.
 * A setup that never dropped an item has no entry for it.
 */
export const buildSetupLoot = async (items, fetchLocation = (location) => fetchJson(`location-loot/${location}`)) => {
  const typesById = new Map(items.map((item) => [item.id, item.type]));
  const result = {};
  for (const [location, types] of Object.entries(SETUP_LOOT_ITEMS)) {
    const json = requireRecord(await fetchLocation(location), `location-loot/${location}`);
    const setups = requireArray(json.setups, `location-loot/${location} setups`);
    const wanted = new Set(types);
    result[location] = {
      data_through: json.data_through,
      setups: setups.map((setup) => ({
        stage: setup.stage,
        mhct_stage: setup.mhct_stage,
        cheese: setup.cheese,
        charm: setup.charm,
        catches: setup.catches,
        loot: Object.fromEntries(
          setup.loot
            .filter((row) => wanted.has(typesById.get(row.item_id)))
            .map((row) => [
              typesById.get(row.item_id),
              { per_catch: row.drops_per_catch, chance: Math.round(row.drop_likelihood * 100) / 10000 },
            ]),
        ),
      })),
    };
    if (result[location].setups.length === 0) throw new Error(`location-loot/${location} has no setups`);
  }
  return result;
};

export const selectPreferredItemsByName = (items) => {
  const selected = new Map();
  for (const item of items) {
    const current = selected.get(item.name);
    if (!current || ('convertible' === item.classification && 'convertible' !== current.classification)) {
      selected.set(item.name, item);
    }
  }
  return selected;
};

// The MHCT reverse feed carries names, not chest IDs. Each alias was checked
// against the numeric ID in MHCT's convertible list. Never match by year alone.
export const indexConvertibles = (items, reverse, aliases = chestAliases) => {
  const itemByName = selectPreferredItemsByName(items);
  for (const { id, name, mhct } of aliases) {
    const chest = itemByName.get(name);
    if (chest?.id === id && chest.classification === 'convertible' && !itemByName.has(mhct)) {
      itemByName.set(mhct, chest);
    }
  }
  const foundIn = {};
  const contents = {};
  for (const entry of reverse) {
    if (!entry.mhct_id) continue;
    const convertibles = new Map();
    const rates = new Map();
    for (const row of entry.convertibles ?? []) {
      if (!row.convertible) continue;
      const item = itemByName.get(row.convertible);
      if (!item) {
        convertibles.set(`name:${row.convertible}`, { name: row.convertible });
        continue;
      }
      convertibles.set(item.id, { id: item.id, name: item.name });
      // If MHCT publishes both labels, use the canonical row once. A batch
      // opening is evidence of contents but never supplies a single-open rate.
      if (row.single_opens && (item.name === row.convertible || !rates.has(item.id))) rates.set(item.id, row);
    }
    if (convertibles.size > 0) foundIn[entry.mhct_id] = [...convertibles.values()];
    for (const [convertibleId, row] of rates) {
      (contents[convertibleId] ??= []).push({
        id: entry.mhct_id,
        name: entry.name,
        min: row.min_item_quantity ?? 0,
        max: row.max_item_quantity ?? 0,
        chance: ((100 * row.times_with_any) / row.single_opens).toFixed(2),
      });
    }
  }
  for (const rows of Object.values(contents)) {
    rows.sort((a, b) => Number(b.chance) - Number(a.chance) || a.name.localeCompare(b.name));
  }
  return { foundIn, contents };
};

export const validateItemReferences = (label, ids, itemIds) => {
  const normalized = ids.map(Number);
  if (normalized.some((id) => !Number.isFinite(id))) {
    throw new TypeError(`${label}: contains an invalid item ID`);
  }
  const missing = [...new Set(normalized.filter((id) => !itemIds.has(id)))];
  if (missing.length > 0) {
    throw new Error(
      `${label}: references ${missing.length} item IDs absent from game-items.json: ` + missing.slice(0, 20).join(', '),
    );
  }
};

/**
 * Loot seen in at least this share of locations is left off as event or global loot.
 *
 * Event and global drops (Party, Snowball and Wealth charms, SUPER|brie+, Ful'Mina's Gift…)
 * turn up at nearly every location, often at high rates, and would top every
 * location's loot list without saying anything about the place. Real location
 * loot is the opposite: almost every item drops in fewer than five locations.
 */
export const GLOBAL_LOOT_SHARE = 0.4;

/**
 * Seasonal event loot that any mouse can drop while the event runs.
 *
 * Lunar New Year candles, Spring Egg Hunt eggs and charge charms, Winter Hunt
 * gift boxes, birthday cupcakes, the yearly charms: it reaches too few locations
 * for the share rule to catch, but says nothing about the place.
 *
 * Listed by ID, not matched by name: plenty of real location loot shares a word
 * with event loot (Golden Goose Egg in Bountiful Beanstalk, Festive Spirit in
 * Cinnamon Hill), and the Great Winter Hunt's own locations keep their loot.
 * Each year's new charms need adding here.
 */
export const EVENT_LOOT_IDS = new Set([
  151, // Red Pocket Envelope
  437, // Red Winter Hunt Gift Box
  547, // Antique Green Plaid Egg
  549, // Antique Blue Argyle Egg
  550, // Antique Stripy Red Egg
  551, // Antique Wavy Purple Egg
  552, // Antique Scalloped Pink Egg
  553, // Gift Egg
  554, // Antique Sharing Egg
  555, // Antique Friendly Egg
  556, // Antique Caring Egg
  700, // Dreaded Charm
  701, // Spooky Charm
  823, // Party Charm
  1029, // Purple Winter Hunt Gift Box
  1164, // Eggscavator Charge Charm
  1228, // Sugar Rush Plushie
  1237, // Ultimate Spooky Charm
  1288, // Festive Ultimate Luck Charm
  1289, // Festive Ultimate Power Charm
  1290, // Snowball Charm
  1439, // High Charge Egg
  1442, // Low Charge Egg
  1443, // Lucky Egg
  1448, // Medium Charge Egg
  1451, // Gnawnia Rift Egg
  1576, // Super Spooky Charm
  1688, // Cupcake Charm
  1699, // Enlarged Rift Egg
  1714, // Eggstra Charge Charm
  1715, // Egg Basket Box Trap Skin
  1990, // Orange Winter Hunt Gift Box
  2038, // Extra Sweet Cupcake Charm
  2262, // 2017 Charm
  2269, // Lunar Lantern Candle
  2286, // Sprinkly Sweet Cupcake Charm
  2307, // Enerchi Egg
  2523, // Extreme Snowball Charm
  2527, // Super Snowball Charm
  2528, // Ultimate Snowball Charm
  2539, // 2018 Charm
  2547, // Red Lunar Lantern Candle
  2598, // Rainy Egg
  2603, // Windy Egg
  2701, // Extreme Spooky Charm
  2734, // 2019 Charm
  2799, // Over 9,000 Egg
  2801, // Queso Pump Egg
  2803, // Wild Tonic Egg
  2806, // Lightning Storm Egg
  2812, // Dragonshard Egg
  2957, // 2020 Charm
  2958, // Rift 2020 Charm
  2959, // Rift Extreme Snowball Charm
  2960, // Rift Snowball Charm
  2961, // Rift Super Snowball Charm
  2962, // Rift Ultimate Snowball Charm
  2990, // Extreme Party Charm
  2991, // Super Party Charm
  2992, // Ultimate Party Charm
  2995, // 20K Golden Egg
  3153, // 2021 Charm
  3154, // Rift 2021 Charm
  3366, // 2022 Charm
  3367, // Rift 2022 Charm
  3527, // 2023 Charm
  3528, // Rift 2023 Charm
  3630, // 2024 Charm
  3631, // Rift 2024 Charm
  3810, // Golden Winter Hunt Gift Box
  3817, // 2025 Charm
  3818, // Rift 2025 Charm
  3957, // 2026 Charm
  3958, // Rift 2026 Charm
]);

/**
 * Event loot that is real loot in the event's own locations but a stray drop
 * anywhere else. Keyed by item ID, with the locations (as keyed in
 * location-loot) where it belongs.
 */
const WINTER_HUNT_LOCATIONS = ['event area', 'cinnamon hill', 'golem workshop', 'ice fortress'];
export const EVENT_LOOT_HOMES = new Map([
  [3521, WINTER_HUNT_LOCATIONS], // Festive Spirit
]);

/**
 * One mouse's drops of one item at each of its locations, pooled, most catches first.
 *
 * The API leaves out charm and aura loot that any mouse can drop, so every row is the mouse's own.
 */
export const poolDropRows = (rows) => {
  const sorted = rows.toSorted((a, b) => b.catches - a.catches);
  const catches = sorted.reduce((sum, row) => sum + row.catches, 0);
  const dropped = sorted.reduce((sum, row) => sum + (row.drop_likelihood / 100) * row.catches, 0);
  const total = sorted.reduce((sum, row) => sum + row.drops_per_catch * row.catches, 0);
  return {
    locations: sorted.map((row) => row.location),
    catches,
    drop_likelihood: Math.round((10000 * dropped) / catches) / 100,
    drops_per_catch: Math.round((10000 * total) / catches) / 10000,
    min: Math.min(...sorted.map((row) => row.min)),
    max: Math.max(...sorted.map((row) => row.max)),
  };
};

/** The most items kept for each mouse page; the long tail is mostly tiny samples. */
const MOUSE_DROPS_LIMIT = 50;

/**
 * What each mouse drops, by mouse ID: one row per item with its locations pooled, most likely first.
 * Mice with no drops on record are left out.
 */
export const buildMouseDrops = (loot, itemsById) =>
  Object.fromEntries(
    Object.entries(loot)
      .map(([mouseId, rows]) => [
        mouseId,
        [...Map.groupBy(rows, (row) => row.item_id)]
          .map(([itemId, itemRows]) => {
            const item = itemsById.get(itemId);
            return {
              id: itemId,
              name: item?.name ?? itemRows[0].item_name,
              slug: item ? slugify(item.type) : null,
              ...poolDropRows(itemRows),
            };
          })
          .sort(
            (a, b) => b.drop_likelihood - a.drop_likelihood || b.catches - a.catches || a.name.localeCompare(b.name),
          )
          .slice(0, MOUSE_DROPS_LIMIT),
      ])
      .filter(([, rows]) => rows.length > 0),
  );

/** Whether a drop at this location says something about the place rather than an event. */
export const isLocationLoot = (itemId, location) => {
  if (EVENT_LOOT_IDS.has(itemId)) return false;
  const homes = EVENT_LOOT_HOMES.get(itemId);
  return !homes || homes.includes(location);
};

export const withoutGlobalLoot = (lootByLocation) => {
  const locationCount = Object.keys(lootByLocation).length;
  const seenIn = new Map();
  for (const rows of Object.values(lootByLocation)) {
    for (const row of rows) seenIn.set(row.id, (seenIn.get(row.id) ?? 0) + 1);
  }
  const isGlobal = (id) => seenIn.get(id) >= locationCount * GLOBAL_LOOT_SHARE;
  return Object.fromEntries(
    Object.entries(lootByLocation).map(([location, rows]) => [location, rows.filter((row) => !isGlobal(row.id))]),
  );
};

export const bestSpot = (all) => {
  const pick = bestAttractionRow(attractionRows(all));
  if (!pick) return undefined;
  return {
    location: pick.location,
    stage: pick.stage ?? undefined,
    cheese: pick.cheese,
    charm: pick.charm ?? undefined,
    rate: pick.rate,
    // Null for MH-Tools rates, which publish no sample size.
    hunts: pick.total_hunts ?? null,
    source: pick.source,
    ...(pick.inferredFromCharm && { inferredFromCharm: true }),
  };
};

/**
 * Pull the relational datasets the API generates. These are what let an item
 * page say what it opens into, what opens into it, and where a mouse is found —
 * all at build time, so the pages server-render those answers.
 */
const updateRelationalData = async (items, mice) => {
  const itemIds = new Set(items.map((item) => item.id));

  // Scroll case -> map -> treasure chests. Small, used as-is.
  console.log('Updating map-relations...');
  const mapRelations = requireArray(await fetchJson('map-relations'), 'map-relations');
  validateMinimumCoverage('map-relations', mapRelations.length, readGenerated('map-relations', []).length);
  validateItemReferences(
    'map-relations',
    mapRelations.flatMap((relation) => [relation.scrollCase?.id, ...(relation.chests ?? []).map((chest) => chest.id)]),
    itemIds,
  );
  stage('map-relations', mapRelations);

  // Item -> the convertibles that contain it. Preserve catalog IDs when a
  // source still exists; historical/virtual sources remain unlinked names.
  console.log('Updating item-found-in...');
  const reverse = requireArray(await fetchJson('mhct-reverse-convertibles'), 'mhct-reverse-convertibles');
  const { foundIn, contents } = indexConvertibles(items, reverse);
  validateItemReferences('item-found-in rewards', Object.keys(foundIn), itemIds);
  validateItemReferences(
    'item-found-in convertibles',
    Object.values(foundIn).flatMap((rows) => rows.map((row) => row.id).filter(Boolean)),
    itemIds,
  );
  validateMinimumCoverage(
    'item-found-in',
    Object.keys(foundIn).length,
    Object.keys(readGenerated('item-found-in', {})).length,
  );
  stage('item-found-in', foundIn);

  // What each convertible opens into. Inverted out of the reverse-convertibles
  // data we already have above, rather than asking /convertible/{id} 1,380 more
  // times: an item's entry there carries the same quantities, and its chance is
  // times_with_any / single_opens.
  console.log('Updating convertible-contents...');
  validateItemReferences('convertible-contents convertibles', Object.keys(contents), itemIds);
  validateItemReferences(
    'convertible-contents rewards',
    Object.values(contents).flatMap((rows) => rows.map((row) => row.id)),
    itemIds,
  );
  validateMinimumCoverage(
    'convertible-contents',
    Object.keys(contents).length,
    Object.keys(readGenerated('convertible-contents', {})).length,
  );
  stage('convertible-contents', contents);

  // MHCT drop, attraction and map tables, baked in so item and mouse pages
  // ship them in the HTML instead of fetching them on every view. The API
  // builds all three in bulk each week, so this is a handful of requests
  // rather than one per item and mouse.
  //
  // Only the rows the pages actually render are kept. The long tail is mostly
  // small-sample noise, and storing all of it would triple these files for rows
  // nobody ever sees.
  const best = (rows, key, limit) => [...rows].sort((a, b) => Number(b[key]) - Number(a[key])).slice(0, limit);

  // Which mice drop each item, where. The API serves every mouse's loot in 16
  // parts, each keyed by mouse ID. Mice the site doesn't list are left out.
  console.log('Updating item-drops and location-loot...');
  const miceById = new Map(mice.map((mouse) => [mouse.id, mouse]));
  const lootParts = await fetchPerEntity(
    'mouse-loot parts',
    Array.from({ length: LOOT_PARTS }, (_, i) => i + 1),
    (part) => `mouse-loot/parts/${part}`,
    { parse: requireRecord, allowMissing: false },
  );
  const loot = Object.fromEntries(
    Object.values(lootParts)
      .flatMap((part) => Object.entries(part))
      .filter(([mouseId]) => miceById.has(Number(mouseId)))
      .map(([mouseId, rows]) => [mouseId, requireArray(rows, `mouse-loot ${mouseId}`)]),
  );
  validateItemReferences(
    'mouse-loot',
    Object.values(loot).flatMap((rows) => rows.map((row) => row.item_id)),
    itemIds,
  );

  // Item pages: one row per mouse, its locations pooled, so a mouse that drops
  // the item everywhere it's caught doesn't fill the table on its own.
  const drops = {};
  for (const [mouseId, rows] of Object.entries(loot)) {
    const mouse = miceById.get(Number(mouseId));
    const byItem = Map.groupBy(rows, (row) => row.item_id);
    for (const [itemId, itemRows] of byItem) {
      (drops[itemId] ??= []).push({
        mouse_name: mouse.name,
        mouse_slug: slugify(mouse.type),
        ...poolDropRows(itemRows),
      });
    }
  }
  validateMinimumCoverage('item-drops', Object.keys(drops).length, Object.keys(readGenerated('item-drops', {})).length);
  stage(
    'item-drops',
    Object.fromEntries(
      Object.entries(drops).map(([id, rows]) => [
        id,
        rows.sort((a, b) => b.drop_likelihood - a.drop_likelihood || b.catches - a.catches).slice(0, 50),
      ]),
    ),
  );

  // Mouse pages: what each mouse drops, one row per item with its locations pooled.
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const mouseDrops = buildMouseDrops(loot, itemsById);
  validateMinimumCoverage(
    'mouse-drops',
    Object.keys(mouseDrops).length,
    Object.keys(readGenerated('mouse-drops', {})).length,
  );
  stage('mouse-drops', mouseDrops);

  // Location pages: each item seen dropping there, with the mouse most likely
  // to drop it and that mouse's drop chance. A rate averaged across every mouse
  // at the location would hide that one mouse always drops it. Built from every
  // row, not just the ones the item pages keep.
  // The mice that live at each location. A drop recorded there from any other
  // mouse came from an event visitor, not from the place itself.
  const regionList = pendingFiles.has('mice-regions')
    ? JSON.parse(pendingFiles.get('mice-regions'))
    : readGenerated('mice-regions', []);
  const nativeMice = new Map(regionList.map((region) => [region.name.toLowerCase(), new Set(region.mouse_ids)]));
  const lootByLocation = new Map();
  for (const [mouseId, rows] of Object.entries(loot)) {
    const mouse = miceById.get(Number(mouseId));
    for (const row of rows) {
      // From one mouse at a location, a small sample is mostly charm effects and event loot.
      if (row.catches < MIN_LOCATION_LOOT_CATCHES) continue;
      const location = (DROP_LOCATION_ALIASES[row.location] ?? row.location).toLowerCase();
      const native = nativeMice.get(location);
      if (native && !native.has(Number(mouseId))) continue;
      if (!isLocationLoot(row.item_id, location)) continue;
      const item = itemsById.get(row.item_id);
      const byItem = lootByLocation.get(location) ?? new Map();
      lootByLocation.set(location, byItem);
      const current = byItem.get(row.item_id);
      if (
        current &&
        (current.rate > row.drop_likelihood || (current.rate === row.drop_likelihood && current.catches >= row.catches))
      ) {
        continue;
      }
      byItem.set(row.item_id, {
        id: item.id,
        slug: slugify(item.type),
        name: item.name,
        rate: row.drop_likelihood,
        drops_per_catch: row.drops_per_catch,
        mouse_name: mouse.name,
        mouse_slug: slugify(mouse.type),
        catches: row.catches,
        min: row.min,
        max: row.max,
      });
    }
  }
  validateMinimumCoverage('location-loot', lootByLocation.size, Object.keys(readGenerated('location-loot', {})).length);
  stage(
    'location-loot',
    withoutGlobalLoot(
      Object.fromEntries(
        [...lootByLocation].map(([location, byItem]) => [
          location,
          [...byItem.values()].sort((a, b) => b.rate - a.rate || a.name.localeCompare(b.name)),
        ]),
      ),
    ),
  );

  // Loot per catch at a few locations for each stage, cheese and charm, for the
  // calculators that need it. Until the API serves it, and whenever it fails,
  // the calculators keep last week's snapshot rather than stopping the update.
  console.log('Updating setup-loot...');
  try {
    stage('setup-loot', await buildSetupLoot(items));
  } catch (error) {
    console.warn(`::warning::setup-loot not updated, keeping the previous snapshot: ${error.message}`);
  }

  // Attraction is published per population (location, stage, cheese, charm),
  // so turn it around into the populations that attract each mouse.
  console.log('Updating mice-attraction...');
  const populations = requireArray(await fetchJson('attraction'), 'attraction');
  const mouseIdByType = new Map(mice.map((mouse) => [mouse.type, mouse.id]));
  const attraction = {};
  for (const population of populations) {
    for (const mouse of population.mice ?? []) {
      const mouseId = mouseIdByType.get(mouse.type);
      if (!mouseId) continue;
      (attraction[mouseId] ??= []).push({
        location: population.location_name,
        stage: '-' === population.stage ? null : population.stage,
        cheese: population.cheese_name,
        charm: '-' === population.charm ? null : population.charm_name,
        // In hundredths of a percent, as MHCT reports it.
        rate: Math.round(mouse.rate * 100),
        total_hunts: population.sample_size ?? null,
        source: population.source,
      });
    }
  }
  validateMinimumCoverage(
    'mice-attraction',
    Object.keys(attraction).length,
    Object.keys(readGenerated('mice-attraction', {})).length,
  );
  const storedAttraction = Object.fromEntries(
    Object.entries(attraction).map(([id, rows]) => [id, best(rows, 'rate', 50)]),
  );
  stage('mice-attraction', storedAttraction);
  stage('map-planner', buildMapPlanner(attraction, new Map(populations.map((row) => [row.cheese_name, row.cheese]))));

  // The catch rate estimator and Best Setup: every population, with mouse and item stats to work catch rates out.
  console.log('Updating catch-rate...');
  stage('catch-rate', requireCatchRateData(await fetchJson('catch-rate-data'), readGenerated('catch-rate', {})));

  // Fold each mouse's best place to hunt into the client search index, so search
  // can answer "where do I catch it" without shipping the full attraction table.
  // Picked from the stored rows, so it matches what the mouse page shows.
  const searchIndex = pendingFiles.has('mice-search')
    ? JSON.parse(pendingFiles.get('mice-search'))
    : readGenerated('mice-search', []);
  stage(
    'mice-search',
    searchIndex.map((mouse) => {
      const { best: _previous, ...rest } = mouse;
      const spot = bestSpot(storedAttraction[mouse.id] ?? []);
      return spot ? { ...rest, best: spot } : rest;
    }),
  );

  // The maps each mouse turns up on. Maps seen fewer than five times, and
  // retired maps, aren't worth listing.
  console.log('Updating mouse-maps...');
  const mapper = requireArray(await fetchJson('mhct/reverse-mapper'), 'mhct/reverse-mapper');
  const mouseMaps = {};
  for (const entry of mapper) {
    const rows = (entry.maps ?? [])
      .filter((map) => map.seen >= 5 && map.total >= 5 && !/\(retired\b/i.test(map.map))
      .map((map) => ({ map: map.map, rate: map.rate, seen_maps: map.seen, total_maps: map.total }));
    if (entry.id && rows.length > 0) mouseMaps[entry.id] = best(rows, 'rate', 40);
  }
  validateMinimumCoverage(
    'mouse-maps',
    Object.keys(mouseMaps).length,
    Object.keys(readGenerated('mouse-maps', {})).length,
  );
  stage('mouse-maps', mouseMaps);

  // The reverse mapper gives us names, but Map clues looks up a map by its MHCT id.
  const maps = requireArray(await fetchJson('mhct/ids/map'), 'mhct/ids/map');
  const mapIds = Object.fromEntries(maps.map(({ name, mhct_id }) => [name, mhct_id]));
  validateMinimumCoverage('map-ids', Object.keys(mapIds).length, Object.keys(readGenerated('map-ids', {})).length);
  stage('map-ids', mapIds);
};

/**
 * Keep the best sampled plain and charm observations for each location, stage and cheese.
 * The planner can then prefer a plain setup after checking the hunter's trap and sample sizes.
 * Even a very low rate may be a mouse's only known spot.
 */
export function buildMapPlanner(attraction, cheeseTypes = new Map()) {
  const tables = { locations: [], stages: [''], cheeses: [], charms: [''] };
  const indexes = Object.fromEntries(
    Object.keys(tables).map((key) => [key, new Map(tables[key].map((v, i) => [v, i]))]),
  );
  const indexOf = (key, value) => {
    let index = indexes[key].get(value);
    if (index === undefined) {
      index = tables[key].push(value) - 1;
      indexes[key].set(value, index);
    }
    return index;
  };

  const mice = {};
  for (const [id, rows] of Object.entries(attraction)) {
    const bySetup = new Map();
    for (const row of rows) {
      if (!(row.rate > 0) || !row.location || !row.cheese) continue;
      const key = `${row.location}|${row.stage ?? ''}|${row.cheese}|${Boolean(row.charm)}`;
      const current = bySetup.get(key);
      const samples = (row.total_hunts ?? 0) - (current?.total_hunts ?? 0);
      if (!current || samples > 0 || (samples === 0 && row.rate > current.rate)) bySetup.set(key, row);
    }
    if (bySetup.size === 0) continue;
    mice[id] = [...bySetup.values()]
      .sort((a, b) => b.rate - a.rate)
      .map((row) => {
        const entry = [
          indexOf('locations', row.location),
          indexOf('stages', row.stage ?? ''),
          indexOf('cheeses', row.cheese),
          row.rate,
          row.total_hunts ?? null,
        ];
        if (row.charm) entry.push(indexOf('charms', row.charm));
        return entry;
      });
  }

  return { ...tables, cheeseTypes: tables.cheeses.map((name) => cheeseTypes.get(name) ?? name), mice };
}

if (import.meta.main) {
  updateDataFiles().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
