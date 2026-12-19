import { z } from 'zod';
import { margin, quantity, type DataSet, type Deadline, type Lookup } from './hunt-data';

// MHCT serves JSON for its lookups and HTML for the trackers and countdown.
// Extract just the public data fields. Never forward upstream markup to the page.
function plain(value: string) {
  return value
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replaceAll('&quot;', '"')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&lt3', '<3')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
    .trim();
}

export function periods(html: string) {
  const select = html.match(/<select[^>]*id="timefilter"[^>]*>([\s\S]*?)<\/select>/i)?.[1] ?? '';
  const options = Array.from(select.matchAll(/<option value="(\w+)">([^<]+)<\/option>/g), ([, value, label]) => ({
    value,
    // "All Time" and "Last 3 Days" read as "All time" and "Last 3 days", like the rest of the site.
    name: plain(label).replace(
      /^(All|Last(?: \d+)?) (\w+)$/,
      (_, lead: string, unit: string) => lead + ' ' + unit.toLowerCase(),
    ),
  }));
  if (!options.some((o) => o.value === 'all_time')) throw new Error('Missing MHCT time filters');
  return options;
}

export function deadline(html: string): Deadline | null {
  const date = html.match(/id="countdownDate"[^>]*value="([^"]*)"/)?.[1];
  const name = html.match(/id="eventname"[^>]*>([^<]*)</)?.[1];
  if (!date && !name && /no (?:upcoming |active )?events?/i.test(html)) return null;
  const timestamp = Date.parse(date + ' UTC');
  if (!name || !Number.isFinite(timestamp)) throw new Error('Invalid MHCT countdown');
  return { name: plain(name), timestamp };
}

export function tracker(html: string, kind: 'history' | 'stats'): DataSet[] {
  const tables = Array.from(html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi), ([, table]) =>
    Array.from(table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), ([, row]) =>
      Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), ([, cell]) => plain(cell)),
    ).filter((cells) => cells[0]),
  );
  const [a, b, c] = tables;
  if (kind === 'history' && a?.[0]?.length === 4 && b?.[0]?.length === 2) {
    return [
      { title: 'Daily sightings', columns: ['Date', 'Location'], rows: b },
      {
        title: 'Sightings by location',
        columns: ['Location', 'Sightings', 'Share %', 'Last seen'],
        rows: a.map(([location, n, p, date]) => [location, Number(n), parseFloat(p), date]),
        sort: 1,
      },
    ];
  }
  if (kind === 'stats' && a?.[0]?.length === 2 && b?.[0]?.length === 2 && c) {
    // MHCT hides most hunters' names, and a table of ten "(private)" rows says nothing.
    const named = b.filter(([name]) => !/^\(?private\)?$/i.test(name));
    return [
      {
        title: 'Submission totals',
        columns: ['Record', 'Count'],
        rows: a.map(([label, n]) => [label, parseInt(n, 10)]),
      },
      ...(named.length
        ? [{ title: 'Top contributors', columns: ['Hunter', 'Hunts'], rows: b.map(([name, n]) => [name, Number(n)]) }]
        : []),
      {
        title: 'Untracked mice',
        note: 'MHCT doesn’t record attraction rates for these mice.',
        columns: ['Mouse'],
        rows: c.map(([, name]) => [name]),
      },
    ];
  }
  throw new Error('Unexpected MHCT tracker format');
}

const name = z.string().transform(plain);
const number = z.number();
const hunt = z.object({
  location: name,
  stage: name.nullish().transform((s) => s ?? ''),
  cheese: name,
  total_hunts: number,
});
export const drops = hunt
  .extend({
    total_catches: number,
    total_drops: number,
    drop_pct: z.coerce.number(),
    min_amt: number.nullable(),
    max_amt: number.nullable(),
  })
  .array();
export const choices = z
  .object({ id: number, value: name })
  .array()
  .transform((items) => items.map((item) => ({ value: String(item.id), name: item.value })));
const contents = z
  .object({
    item: name,
    total: number.positive(),
    total_items: number,
    single_opens: number,
    times_with_any: number.nullable(),
    min_item_quantity: number.nullable(),
    max_item_quantity: number.nullable(),
    item_gold_value: number.nullish(),
    item_sb_value: number.nullish(),
  })
  .array();

export function results(kind: Exclude<Lookup, 'loot'>, data: unknown): DataSet {
  if (kind === 'mouse') {
    const rows = hunt.extend({ rate: number }).array().parse(data);
    return {
      title: 'Attraction by location',
      note: 'Each result covers at least 100 hunts. The margin of error uses a 95% confidence level.',
      columns: ['Location', 'Stage', 'Cheese', 'Attraction %', 'Margin of error %', 'Hunts'],
      sort: 3,
      rows: rows.map((r) => [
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
    const counts = { rate: number, seen_maps: number, total_maps: number };
    const rows = z
      .object({ ...counts, ...(kind === 'map' ? { mouse: name } : { map: name }) })
      .array()
      .parse(data);
    // A map's clues all come from the same sample of maps, so its size goes in the note, not on every row.
    const sampled =
      kind === 'map' && rows.length && rows.every((r) => r.total_maps === rows[0].total_maps)
        ? rows[0].total_maps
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
      rows: rows.map((r) => [
        'mouse' in r ? r.mouse : r.map,
        r.rate / 100,
        r.seen_maps,
        ...(sampled === null ? [r.total_maps] : []),
      ]),
    };
  }
  const forward = kind === 'convertible';
  let gold = 0,
    sb = 0;
  const parsed = contents.parse(data);
  // A convertible's rows all come from the same opens, so its sample size goes in the note, not on every row.
  const opens =
    forward &&
    parsed.length &&
    parsed.every((r) => r.total === parsed[0].total && r.single_opens === parsed[0].single_opens)
      ? parsed[0]
      : null;
  const rows = parsed.map((r) => {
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
    rows,
    sort: 1,
  };
}
