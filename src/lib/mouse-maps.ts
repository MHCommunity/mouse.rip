import type { MouseMapRow } from '@/types';

/** MHCT marks a map it no longer sees as "(Old)" or with the date it ended, like "Elite Map (-09.2022)". */
const RETIRED_MARKER = /\((?:old|retired|-[\d.]+)\)/i;
const YEAR = /\b(20\d\d)\b/;

/** The year in a map's name ("Nice 2022 List"), if it has one. */
function mapYear(name: string): number | null {
  const match = YEAR.exec(name);
  return match ? Number(match[1]) : null;
}

/** "Nice 2020 List" and "Nice 2022 List" are the same map in different years. */
function mapSeries(name: string): string {
  return name.replace(YEAR, '').replace(RETIRED_MARKER, '').replace(/\s+/g, ' ').trim();
}

/**
 * A map MHCT marks as gone, or one named for a year before last. Last year's maps count as current, since a
 * yearly event's map is still the one to expect until the next one comes out.
 */
export function isRetiredMap(name: string, year = new Date().getFullYear()): boolean {
  if (RETIRED_MARKER.test(name)) return true;
  const mapped = mapYear(name);
  return mapped !== null && mapped < year - 1;
}

/** Fewer records than this and a map's rate is too rough to rank with the rest. */
const FEW_MAPS = 25;

/** Each series' latest map: the newest year, and an undated or unmarked map over a retired one. */
function newestOfEachSeries(rows: MouseMapRow[]): MouseMapRow[] {
  const newest = new Map<string, MouseMapRow>();
  const rank = (row: MouseMapRow) => (RETIRED_MARKER.test(row.map) ? -1 : (mapYear(row.map) ?? Infinity));
  for (const row of rows) {
    const series = mapSeries(row.map);
    const kept = newest.get(series);
    if (!kept || rank(row) > rank(kept)) newest.set(series, row);
  }
  return rows.filter((row) => newest.get(mapSeries(row.map)) === row);
}

/**
 * The maps worth showing for a mouse.
 *
 * MHCT's counts cover every map ever recorded, so a mouse's list also has maps that were retired years ago. Those
 * are left out when the mouse turns up on current maps. A mouse found only on old maps, like the winter mice on
 * the 2019 to 2022 Naughty and Nice Lists, keeps the latest of each, so its page still says where it was mapped.
 * Older years of a map are dropped either way when a newer year is there. Maps with few records go last, since
 * their rates are rough, but they stay: a current map can be rare.
 */
export function currentMapRows(rows: MouseMapRow[], year = new Date().getFullYear()): MouseMapRow[] {
  const current = rows.filter((row) => !isRetiredMap(row.map, year));
  const shown = newestOfEachSeries(current.length > 0 ? current : rows);
  return [...shown.filter((row) => row.total_maps >= FEW_MAPS), ...shown.filter((row) => row.total_maps < FEW_MAPS)];
}
