import { z } from 'zod';
import { stageIds, type LootSelection, type MouseSetup } from './archive-trend';
import { archiveSnapshot, type HuntArchive } from './hunt-archive';

export type Period = { start: number; end: number };
export type TrendSelection = { query: LootSelection; period: Period; compare?: Period; compareSetup?: MouseSetup };

const id = z
  .string()
  .regex(/^(0|[1-9]\d*)$/)
  .transform(Number)
  .pipe(z.int().nonnegative());
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const tags = z.union([
  z.literal('-').transform(() => []),
  z
    .string()
    .max(271)
    .transform((value) => value.split(','))
    .pipe(z.array(id).pipe(stageIds)),
]);
const filters = z.strictObject({
  mouse: id,
  location: id,
  item: id,
  cheese: id.optional(),
  stages: tags.optional(),
  compareCheese: id.optional(),
  compareStages: tags.optional(),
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
  const { from, through, compareFrom, compareThrough, cheese, stages, compareCheese, compareStages } = parsed.data;
  if (
    (cheese === undefined) !== (stages === undefined) ||
    (compareCheese === undefined) !== (compareStages === undefined) ||
    (compareStages && (!stages || !compareFrom)) ||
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
  const { cheese, stages, compareCheese, compareStages } = trend;
  const query: LootSelection = { mouse, location, item };
  if (cheese !== undefined && stages) query.setup = { cheese, stages, charm: 'any' };
  const selection: TrendSelection = { query, period, compare };
  if (compareCheese !== undefined && compareStages)
    selection.compareSetup = { cheese: compareCheese, stages: compareStages, charm: 'any' };
  return selection;
}

export function trendHash(archive: HuntArchive, { query, period, compare, compareSetup }: TrendSelection) {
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
  if (query.setup) {
    params.set('cheese', String(query.setup.cheese));
    params.set('stages', query.setup.stages.join(',') || '-');
  }
  if (compareSetup) {
    params.set('compareCheese', String(compareSetup.cheese));
    params.set('compareStages', compareSetup.stages.join(',') || '-');
  }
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
