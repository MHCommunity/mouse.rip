import { z } from 'zod';
import type { LootSelection } from './archive-trend';
import { archiveSnapshot, type HuntArchive } from './hunt-archive';

export type Period = { start: number; end: number };
export type TrendSelection = { query: LootSelection; period: Period; compare?: Period };

const id = z
  .string()
  .regex(/^(0|[1-9]\d*)$/)
  .transform(Number)
  .pipe(z.int().nonnegative());
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const filters = z.strictObject({
  mouse: id,
  location: id,
  item: id,
  from: month,
  through: month,
  compareFrom: month.optional(),
  compareThrough: month.optional(),
});

const viewVersion = '1';
const methodVersion = '1';
type Link = { snapshot?: string; trend?: z.infer<typeof filters> };
export type LinkError = 'invalid' | 'invalidTrend' | 'incompatible';

export function readArchiveLink(hash: string): Link | LinkError {
  const snapshot = archiveSnapshot(hash);
  if (snapshot === null) return 'invalid';
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  params.delete('snapshot');
  if (!params.size || (!hash.includes('=') && !params.has('view'))) return { snapshot };
  if (!snapshot || new Set(params.keys()).size !== params.size) return 'invalidTrend';
  const { view, v, method, ...rest } = Object.fromEntries(params);
  if (!view || !v || !method) return 'invalidTrend';
  if (view !== 'drops' || v !== viewVersion || method !== methodVersion) return 'incompatible';
  const parsed = filters.safeParse(rest);
  if (!parsed.success) return 'invalidTrend';
  const { from, through, compareFrom, compareThrough } = parsed.data;
  if (
    through < from ||
    (compareFrom === undefined) !== (compareThrough === undefined) ||
    (compareFrom && compareThrough && compareThrough < compareFrom)
  )
    return 'invalidTrend';
  return { snapshot, trend: parsed.data };
}

export function restoreTrend(archive: HuntArchive, trend: NonNullable<Link['trend']>): TrendSelection | null {
  const { mouse, location, item, from, through, compareFrom, compareThrough } = trend;
  const index = (month: string) => archive.coverage.months.findIndex((row) => row.month === month);
  const period = { start: index(from), end: index(through) };
  const compare = compareFrom && compareThrough ? { start: index(compareFrom), end: index(compareThrough) } : undefined;
  if (period.start < 0 || period.end < 0 || (compare && (compare.start < 0 || compare.end < 0))) return null;
  return { query: { mouse, location, item }, period, compare };
}

export function trendHash(archive: HuntArchive, { query, period, compare }: TrendSelection) {
  const { months } = archive.coverage;
  const params = new URLSearchParams({
    snapshot: archive.snapshot_id,
    view: 'drops',
    v: viewVersion,
    method: String(archive.method_version),
    mouse: String(query.mouse),
    location: String(query.location),
    item: String(query.item),
    from: months[period.start].month,
    through: months[period.end].month,
  });
  if (compare) {
    params.set('compareFrom', months[compare.start].month);
    params.set('compareThrough', months[compare.end].month);
  }
  return '#' + params.toString();
}

export function clearTrendLink() {
  const link = readArchiveLink(window.location.hash);
  if (typeof link !== 'string' && link.trend) window.history.replaceState(null, '', '#snapshot=' + link.snapshot);
}
