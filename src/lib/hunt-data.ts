export const lookups = {
  mouse: 'Mouse',
  loot: 'Item',
  map: 'Map',
  mousemaps: 'Mouse or item',
  convertible: 'Convertible',
  itemconvertibles: 'Item',
};
export type Lookup = keyof typeof lookups;
export type View = Lookup | 'scavenger';

/** A picker entry: MHCT's name and ID, and the game's type for the mice and items the game knows. */
export type Choice = { name: string; value: string; aliases?: string[]; type?: string; kind?: 'mouse' | 'item' };
export type Cell = string | number | null;
export type DataSet = {
  title: string;
  columns: string[];
  rows: Cell[][];
  note?: string;
  /** A headline figure shown above the rows. */
  summary?: string;
  /** The column the rows open sorted by, highest first. */
  sort?: number;
};
export type Drop = {
  location: string;
  stage: string;
  cheese: string;
  drop_pct: number;
  total_catches: number;
  total_hunts: number;
  total_drops: number;
  min_amt: number | null;
  max_amt: number | null;
};

export function lootTable(drops: Drop[]): DataSet {
  return {
    title: 'Drops by location',
    sort: 3,
    note: 'Drop chance counts catches that yielded at least one item. Averages include zero drops. Margins use 95% confidence.',
    columns: [
      'Location',
      'Stage',
      'Cheese',
      'Drop chance %',
      'Margin of error %',
      'Quantity',
      'Per catch',
      'Per hunt',
      'Catches',
      'Hunts',
    ],
    rows: drops.map((d) => [
      d.location,
      d.stage,
      d.cheese,
      d.drop_pct,
      margin(d.drop_pct, d.total_catches),
      quantity(d.min_amt, d.max_amt),
      d.total_catches ? d.total_drops / d.total_catches : null,
      d.total_hunts ? d.total_drops / d.total_hunts : null,
      d.total_catches,
      d.total_hunts,
    ]),
  };
}

/**
 * The 95% margin of error on a rate, in percentage points. At 0% or 100% the usual formula gives no margin at all,
 * however few the hunts, so those use the "rule of three": 3 / n.
 */
export function margin(percent: number, count: number) {
  const p = percent / 100;
  if (!(count > 0 && p >= 0 && p <= 1)) return null;
  return p === 0 || p === 1 ? Math.min(100, 300 / count) : 196 * Math.sqrt((p * (1 - p)) / count);
}

export function quantity(low: number | null, high: number | null) {
  if (low === null || high === null) return null;
  return low === high ? low : `${low}–${high}`;
}

/** Keep years and punctuation that distinguish items, while accepting typographic apostrophes and extra spaces. */
function itemKey(name: string) {
  return name.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
}

/** A primary name takes precedence over aliases. Ambiguous names have no safe destination. */
export function indexChoices(options: Choice[]) {
  const names = new Map<string, Choice | null>();
  function add(name: string, item: Choice) {
    const key = itemKey(name);
    const previous = names.get(key);
    names.set(key, previous === undefined || previous?.value === item.value ? item : null);
  }
  for (const item of options) add(item.name, item);
  const primary = new Set(names.keys());
  for (const item of options) {
    for (const alias of item.aliases ?? []) {
      if (!primary.has(itemKey(alias))) add(alias, item);
    }
  }
  return (name: string) => names.get(itemKey(name));
}

const amount = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)`;
const trailingCount = new RegExp(String.raw`\s+(?:[x×]\s*${amount}|\(${amount}(?:\s*\/\s*${amount})?\))$`);
const leadingCount = new RegExp(String.raw`^${amount}\s+`);
const multiplier = new RegExp(String.raw`^${amount}\s*[x×]\s*`);

export function matchItems(text: string, options: Choice[] | ReturnType<typeof indexChoices>) {
  const lookup = Array.isArray(options) ? indexChoices(options) : options;
  const matched = new Set<Choice>();
  const unknown = new Set<string>();
  for (const line of text.split(/[\r\n]+/)) {
    const name = line.trim().replace(/^(?:[-•*]|\d+[.)]\s)\s*/, '');
    if (!name) continue;
    const key = itemKey(name);
    // A year can belong to either end of a name. Try removing just one count before stripping both.
    const bare = key.replace(trailingCount, '');
    // "3 XL Winter Supply Kit" starts with a count, but the X belongs to the item.
    const candidates = new Set([
      key,
      bare,
      key.replace(leadingCount, ''),
      key.replace(multiplier, ''),
      bare.replace(leadingCount, ''),
      bare.replace(multiplier, ''),
    ]);
    let item;
    for (const candidate of candidates) {
      item = lookup(candidate);
      if (item !== undefined) break;
    }
    if (item) matched.add(item);
    else unknown.add(name);
  }
  return { items: [...matched], unknown: [...unknown] };
}

export const SMALL_SAMPLE = 100;

export function groupDrops(results: { name: string; drops: Drop[] }[]) {
  const groups = new Map<string, { location: string; stage: string; items: Map<string, Drop[]> }>();
  for (const { name, drops } of results) {
    for (const drop of drops) {
      const { location, stage } = drop;
      const key = JSON.stringify([location, stage]);
      const group = groups.get(key) ?? { location, stage, items: new Map<string, Drop[]>() };
      const list = group.items.get(name) ?? [];
      list.push(drop);
      group.items.set(name, list);
      groups.set(key, group);
    }
  }
  return [...groups.values()].sort((a, b) => b.items.size - a.items.size || a.location.localeCompare(b.location));
}
