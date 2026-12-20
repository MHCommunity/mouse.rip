import { margin, quantity, type Choice, type DataSet, type Drop, type Lookup } from './hunt-data';

/**
 * MHCT's records, through api.mouse.rip. The API checks MHCT's answers, puts names in plain text, and caches them, so
 * the pages read it straight from the browser.
 */
const API = 'https://api.mouse.rip';

/** The names and MHCT IDs a lookup's picker offers. */
export const choicesUrl = (kind: Lookup) => `${API}/mhct/ids/${kind}`;
/** MHCT's time periods, for the lookups that take one. */
export const periodsUrl = () => `${API}/mhct/filters`;
/** The records for one MHCT ID. Mouse and loot lookups take a time period after the ID. */
export const recordsUrl = (kind: Lookup, id: string, time?: string) =>
  `${API}/mhct/records/${kind}/${encodeURIComponent(id)}${time && time !== 'all_time' ? '-' + encodeURIComponent(time) : ''}`;

type Row = Record<string, unknown>;

function rows(data: unknown): Row[] {
  if (!Array.isArray(data) || !data.every((row) => row && typeof row === 'object')) {
    throw new TypeError('api.mouse.rip sent records of an unexpected shape');
  }
  return data as Row[];
}

const num = (value: unknown) => (typeof value === 'number' ? value : Number(value));
const str = (value: unknown) => (typeof value === 'string' ? value : '');
const orNull = (value: unknown) => (value === null || value === undefined ? null : num(value));

/** A lookup's picker entries. `type` is the game's, for the mice and items the game knows. */
export function toChoices(data: unknown): Choice[] {
  return rows(data).map((row) => ({
    value: String(row.mhct_id),
    name: str(row.name),
    ...(typeof row.type === 'string' ? { type: row.type, kind: row.kind === 'mouse' ? 'mouse' : 'item' } : {}),
  })) as Choice[];
}

/** "All Time" and "Last 3 Days" read as "All time" and "Last 3 days", like the rest of the site. */
export function toPeriods(data: unknown): Choice[] {
  const options = rows(data).map((row) => ({
    value: str(row.id),
    name: str(row.name).replace(
      /^(All|Last(?: \d+)?) (\w+)$/,
      (_, lead: string, unit: string) => lead + ' ' + unit.toLowerCase(),
    ),
  }));
  if (!options.some((option) => option.value === 'all_time')) throw new Error('Missing MHCT time filters');
  return options;
}

const hunt = (row: Row) => ({
  location: str(row.location),
  stage: str(row.stage),
  cheese: str(row.cheese),
  total_hunts: num(row.total_hunts),
});

export function toDrops(data: unknown): Drop[] {
  return rows(data).map((row) => ({
    ...hunt(row),
    total_catches: num(row.total_catches),
    total_drops: num(row.total_drops),
    drop_pct: num(row.drop_pct),
    min_amt: orNull(row.min_amt),
    max_amt: orNull(row.max_amt),
  }));
}

export function results(kind: Exclude<Lookup, 'loot'>, data: unknown): DataSet {
  if (kind === 'mouse') {
    const parsed = rows(data).map((row) => ({ ...hunt(row), rate: num(row.rate) }));
    return {
      title: 'Attraction by location',
      note: 'Each result covers at least 100 hunts. The margin of error uses a 95% confidence level.',
      columns: ['Location', 'Stage', 'Cheese', 'Attraction %', 'Margin of error %', 'Hunts'],
      sort: 3,
      rows: parsed.map((r) => [
        r.location,
        r.stage,
        r.cheese,
        r.rate / 100,
        margin(r.rate / 100, r.total_hunts),
        r.total_hunts,
      ]),
    };
  }
  if (kind === 'map' || kind === 'mousemaps') {
    const parsed = rows(data).map((row) => ({
      name: str(kind === 'map' ? row.mouse : row.map),
      rate: num(row.rate),
      seen_maps: num(row.seen_maps),
      total_maps: num(row.total_maps),
    }));
    // A map's clues all come from the same sample of maps, so its size goes in the note, not on every row.
    const sampled =
      kind === 'map' && parsed.length && parsed.every((r) => r.total_maps === parsed[0].total_maps)
        ? parsed[0].total_maps
        : null;
    return {
      title: kind === 'map' ? 'Clues on this map' : 'Maps with this clue',
      note: sampled === null ? undefined : `Based on ${sampled.toLocaleString('en-US')} maps.`,
      columns: [
        kind === 'map' ? 'Mouse or item' : 'Map',
        'Frequency %',
        'Maps with clue',
        ...(sampled === null ? ['Maps sampled'] : []),
      ],
      sort: 1,
      rows: parsed.map((r) => [r.name, r.rate / 100, r.seen_maps, ...(sampled === null ? [r.total_maps] : [])]),
    };
  }
  const forward = kind === 'convertible';
  let gold = 0,
    sb = 0;
  const parsed = rows(data)
    .map((row) => ({
      item: str(row.item),
      total: num(row.total),
      total_items: num(row.total_items),
      single_opens: num(row.single_opens),
      times_with_any: orNull(row.times_with_any),
      min_item_quantity: orNull(row.min_item_quantity),
      max_item_quantity: orNull(row.max_item_quantity),
      item_gold_value: orNull(row.item_gold_value),
      item_sb_value: orNull(row.item_sb_value),
    }))
    // An average per open needs at least one open.
    .filter((r) => r.total > 0);
  // A convertible's rows all come from the same opens, so its sample size goes in the note, not on every row.
  const opens =
    forward &&
    parsed.length &&
    parsed.every((r) => r.total === parsed[0].total && r.single_opens === parsed[0].single_opens)
      ? parsed[0]
      : null;
  const table = parsed.map((r) => {
    const avg = r.total_items / r.total;
    const range = r.single_opens ? quantity(r.min_item_quantity, r.max_item_quantity) : null;
    const chance = range !== null && r.times_with_any !== null ? (100 * r.times_with_any) / r.single_opens : null;
    const value = r.item_gold_value ? avg * r.item_gold_value : null;
    const brie = r.item_sb_value ? avg * r.item_sb_value : null;
    gold += value ?? 0;
    sb += brie ?? 0;
    return [r.item, avg, chance, range, ...(opens ? [] : [r.total, r.single_opens]), ...(forward ? [value, brie] : [])];
  });
  const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  const cheese = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const count = (n: number) => n.toLocaleString('en-US');
  return {
    title: forward ? 'Contents per open' : 'Sources of this item',
    summary: gold ? `Average value per open: ${whole.format(gold)} gold (${cheese.format(sb)} SUPER|brie+)` : undefined,
    note:
      (opens
        ? `Based on ${count(opens.total)} ${opens.total === 1 ? 'open' : 'opens'}, ${count(opens.single_opens)} of them one at a time. `
        : '') +
      (gold ? 'The value counts tradeable items only. ' : '') +
      'Chance and quantity range use single opens. The average includes bulk opens.',
    columns: [
      forward ? 'Item' : 'Convertible',
      'Average per open',
      'Chance %',
      'Quantity',
      ...(opens ? [] : ['Total opens', 'Single opens']),
      ...(forward ? ['Gold per open', 'SUPER|brie+ per open'] : []),
    ],
    rows: table,
    sort: 1,
  };
}
