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
export type Choice = { name: string; value: string; type?: string; kind?: 'mouse' | 'item' };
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

export function matchItems(text: string, options: Choice[]) {
  const index = new Map(options.map((item) => [item.name.toLowerCase(), item]));
  const matched = new Set<Choice>();
  const unknown = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const name = line.trim().replace(/^[-•*]\s*/, '');
    if (!name) continue;
    const key = name.toLowerCase();
    const item =
      index.get(key) ??
      index.get(key.replace(/^\d+(?:\s*x\s*|\s+)/, '').replace(/\s+(?:x\s*\d+|\(\d+(?:\/\d+)?\))$/, ''));
    if (item) matched.add(item);
    else unknown.add(name);
  }
  return { items: [...matched], unknown: [...unknown] };
}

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
