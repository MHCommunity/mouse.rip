import type { AttractionRow } from '@/types';

/** Rows from fewer hunts than this are noise; only fall back to them when nothing better exists. */
export const MIN_SAMPLE = 100;

/**
 * The most useful single place to hunt a mouse, for its page, metadata and structured data.
 *
 * The highest rate without a charm, avoiding known small samples.
 * A missing hunt count is treated as unknown. Keep in step with
 * bestSpot() in scripts/update-data.js, which bakes the same answer into the
 * search index from the same stored rows.
 */
export function bestAttractionRow(rows: AttractionRow[]): AttractionRow | undefined {
  const plain = rows.filter((row) => !row.charm);
  const pool = plain.length > 0 ? plain : rows;
  const trusted = pool.filter((row) => row.total_hunts === null || row.total_hunts >= MIN_SAMPLE);
  // A charm-only sample can stand in for a missing row in the table, but the
  // estimator can't reproduce it without the charm. Prefer a measured setup.
  const measured = trusted.filter((row) => !row.inferredFromCharm);
  const candidates = measured.length ? measured : trusted.length ? trusted : pool;
  return candidates.reduce<AttractionRow | undefined>(
    (best, row) => (!best || row.rate > best.rate ? row : best),
    undefined,
  );
}

/** An attraction rate in hundredths of a percent, as MHCT reports it: "29.8%", or "0.45%" below one percent. */
export function formatAttractionRate(rate: number): string {
  const percent = rate / 100;
  return `${percent.toFixed(percent < 1 ? 2 : 1)}%`;
}

/** Charms that change which mice a trap attracts. Power, luck, loot and event charms don't. */
const ATTRACTION_CHARMS = new Set([
  'Antiskele Charm',
  'Artisan Charm',
  'Black Powder Charm',
  'Cherry Charm',
  'Door Guard Charm',
  'Dusty Coal Charm',
  'Factory Repair Charm',
  'Gargantua Charm',
  'Gnarled Charm',
  'Greasy Glob Charm',
  'Grub Scent Charm',
  'Grubling Chow Charm',
  'Magmatic Crystal Charm',
  'Mining Charm',
  "Prospector's Charm",
  'Realm Ripper Charm',
  'Rift Antiskele Charm',
  'Roof Rack Charm',
  'Rotten Charm',
  'Scholar Charm',
  'Shattering Charm',
  "Sheriff's Badge Charm",
  'Softserve Charm',
  'Stagnant Charm',
  'Super Rotten Charm',
  'Super Warpath Archer Charm',
  'Super Warpath Cavalry Charm',
  "Super Warpath Commander's Charm",
  'Super Warpath Mage Charm',
  'Super Warpath Scout Charm',
  'Super Warpath Warrior Charm',
  'Supply Schedule Charm',
  'Warpath Archer Charm',
  'Warpath Cavalry Charm',
  "Warpath Commander's Charm",
  'Warpath Mage Charm',
  'Warpath Scout Charm',
  'Warpath Warrior Charm',
]);

/** Whether arming this charm changes which mice show up. */
export function charmAffectsAttraction(charm: string | null): boolean {
  return charm !== null && ATTRACTION_CHARMS.has(charm);
}

/** How much a charm row has to beat the same setup without a charm for the charm to be shown. */
const CHARM_GAIN = 1.2;

/**
 * Leaves a charm on a row only where it attracts this mouse more often.
 *
 * Most charms don't change attraction, so a row that names one is the no-charm rate
 * measured by hunters who had it armed. Keeps one row per location, stage and cheese
 * without a charm (the no-charm row when there is one, otherwise the charm row with
 * the most hunts), plus a row for each charm that attracts this mouse more often.
 */
export function withoutIrrelevantCharms(rows: AttractionRow[]): AttractionRow[] {
  const setup = (row: AttractionRow) => `${row.location}|${row.stage}|${row.cheese}`;
  const hunts = (row: AttractionRow) => row.total_hunts ?? 0;

  const plain = new Map<string, AttractionRow>();
  for (const row of rows) {
    if (charmAffectsAttraction(row.charm)) continue;
    const current = plain.get(setup(row));
    if (!current || (current.charm && (!row.charm || hunts(row) > hunts(current)))) plain.set(setup(row), row);
  }

  const kept = [...plain.values()].map((row) => (row.charm ? { ...row, charm: null, inferredFromCharm: true } : row));
  for (const row of rows) {
    if (!charmAffectsAttraction(row.charm)) continue;
    const base = plain.get(setup(row));
    if (!base || row.rate > base.rate * CHARM_GAIN) kept.push(row);
  }
  return kept.sort((a, b) => b.rate - a.rate);
}
