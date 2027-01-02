import { z } from './archive-zod';
import type { LookupRow } from './archive-lookup';
import type { EquipmentIndex } from './archive-equipment';
import { sqlLimit } from './archive-sql';
import { charmToken, stageIds, type LootSelection, type MouseSetup } from './archive-trend';
import { archiveSnapshot, type HuntArchive } from './hunt-archive';

export type Period = { start: number; end: number };
export type TrendSelection = {
  query: LootSelection;
  period: Period;
  compare?: Period;
  compareSetup?: MouseSetup;
  chart?: 'compare';
};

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
const charm = z.union([
  z.literal('any'),
  z.literal('none').transform(() => 0),
  z.literal('unknown').transform(() => null),
  id.pipe(z.int().positive()),
]);
const filters = z.strictObject({
  mouse: z.union([id, z.literal('all')]),
  charm: charm.optional(),
  compareCharm: charm.optional(),
  chart: z.literal('compare').optional(),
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

const draftFields = z.strictObject({
  side: z.enum(['selected', 'comparison']),
  sql: z.string().max(sqlLimit).optional(),
});
export type TrendDraft = z.infer<typeof draftFields> & { trend: TrendSelection };

const gear = z.union([id, z.enum(['any', 'unknown'])]);
const base = z.union([gear, z.literal('except-gift')]);
const equipmentFilters = z
  .strictObject({
    mouse: id,
    location: id,
    item: id.optional(),
    from: month,
    through: month,
    trap: gear,
    base,
    compareTrap: gear,
    compareBase: base,
  })
  .refine((q) => q.from <= q.through && (q.trap !== q.compareTrap || q.base !== q.compareBase));
export type EquipmentSelection = z.infer<typeof equipmentFilters>;

const eventFilters = z.strictObject({
  event: z.string().regex(/^[a-z_]+$/),
  dates: z
    .string()
    .max(1024)
    .regex(/^\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}(,\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2})*$/),
  location: id,
  item: id,
});
export type EventSelection = z.infer<typeof eventFilters>;
export function eventHash(archive: HuntArchive, query: EventSelection) {
  return (
    '#' +
    new URLSearchParams({
      snapshot: archive.snapshot_id,
      view: 'events',
      v: viewVersion,
      method: String(archive.method_version),
      event: query.event,
      location: String(query.location),
      item: String(query.item),
      dates: query.dates,
    }).toString()
  );
}

const locationFilters = z.strictObject({
  mouse: id,
  location: id.optional(),
  item: id.optional(),
  page: id.pipe(z.int().positive()).optional(),
});
export type PlaceSelection = z.infer<typeof locationFilters>;
export type PlaceDraft = { places: PlaceSelection; sql?: string };
export type EquipmentDraft = { equipment: EquipmentSelection; index: EquipmentIndex; sql?: string };
export type EventDraft = { event: EventSelection; sql?: string };
export type LookupDraft = { lookup: LookupSelection; rows: LookupRow[]; sql?: string };
export type ArchiveDraft = LookupDraft | TrendDraft | PlaceDraft | EquipmentDraft | EventDraft;
const eventDraft = eventFilters.extend({ sql: draftFields.shape.sql });
const equipmentDraft = equipmentFilters.safeExtend({ sql: draftFields.shape.sql });
const locationDraft = locationFilters.extend({ sql: draftFields.shape.sql });

const lookupFilters = z.strictObject({
  view: z.enum(['looter', 'attraction']),
  target: id,
  location: id.optional(),
  cheese: id.optional(),
  per: z.enum(['hunt', 'catch']).optional(),
  page: id.pipe(z.int().positive()).optional(),
});
const lookupDraft = lookupFilters.extend({ sql: draftFields.shape.sql });
export type LookupSelection = z.infer<typeof lookupFilters>;
export function equipmentHash(archive: HuntArchive, selection: EquipmentSelection) {
  return lookupHash(archive, { view: 'equipment', ...selection });
}
export function lookupHash(
  archive: HuntArchive,
  selection: LookupSelection | ({ view: 'equipment' } & EquipmentSelection),
) {
  const params = new URLSearchParams({
    snapshot: archive.snapshot_id,
    v: viewVersion,
    method: String(archive.method_version),
  });
  for (const [key, value] of Object.entries(selection)) if (value !== undefined) params.set(key, String(value));
  return '#' + params.toString();
}

const viewVersion = '1';
const methodVersion = '1';
type Link = {
  equipment?: EquipmentSelection;
  event?: EventSelection;
  snapshot?: string;
  trend?: z.infer<typeof filters>;
  draft?: Partial<z.infer<typeof draftFields>>;
  places?: PlaceSelection;
  lookup?: LookupSelection;
};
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
  if (v !== viewVersion || method !== methodVersion) return 'incompatible';
  if (view === 'looter-sql' || view === 'attraction-sql') {
    const result = lookupDraft.safeParse({ view: view.slice(0, -4), ...rest });
    if (!result.success || (result.data.view === 'attraction' && result.data.per)) return 'invalidTrend';
    const { sql, ...lookup } = result.data;
    return { snapshot, lookup, draft: { sql } };
  }
  if (view === 'looter' || view === 'attraction') {
    const parsed = lookupFilters.safeParse({ view, ...rest });
    return parsed.success && !(view === 'attraction' && parsed.data.per)
      ? { snapshot, lookup: parsed.data }
      : 'invalidTrend';
  }
  if (view === 'equipment-sql') {
    const result = equipmentDraft.safeParse(rest);
    if (!result.success) return 'invalidTrend';
    const { sql, ...equipment } = result.data;
    return { snapshot, equipment, draft: { sql } };
  }
  if (view === 'equipment') {
    const result = equipmentFilters.safeParse(rest);
    return result.success ? { snapshot, equipment: result.data } : 'invalidTrend';
  }
  if (view === 'events-sql') {
    const result = eventDraft.safeParse(rest);
    if (!result.success) return 'invalidTrend';
    const { sql, ...event } = result.data;
    return { snapshot, event, draft: { sql } };
  }
  if (view === 'events') {
    const result = eventFilters.safeParse(rest);
    return result.success ? { snapshot, event: result.data } : 'invalidTrend';
  }
  if (view === 'locations-sql') {
    const result = locationDraft.safeParse(rest);
    if (!result.success) return 'invalidTrend';
    const { sql, ...places } = result.data;
    return { snapshot, places, draft: { sql } };
  }
  if (view === 'locations') {
    const result = locationFilters.safeParse(rest);
    return result.success ? { snapshot, places: result.data } : 'invalidTrend';
  }
  if (view !== 'drops' && view !== 'trend-sql') return 'incompatible';
  const { side, sql, ...trend } = rest;
  const draft = view === 'trend-sql' ? draftFields.safeParse({ side, sql }) : undefined;
  if (draft && !draft.success) return 'invalidTrend';
  const parsed = filters.safeParse(draft ? trend : rest);
  if (!parsed.success) return 'invalidTrend';
  const { from, through, compareFrom, compareThrough, cheese, stages, compareCheese, compareStages } = parsed.data;
  const { mouse, charm, compareCharm } = parsed.data;
  if (mouse === 'all') {
    if (!stages || charm === undefined || (compareStages === undefined) !== (compareCharm === undefined))
      return 'invalidTrend';
  } else if (charm !== undefined || compareCharm !== undefined) return 'invalidTrend';
  if (
    (cheese === undefined) !== (stages === undefined) ||
    (compareCheese === undefined) !== (compareStages === undefined) ||
    (compareStages && (!stages || !compareFrom)) ||
    ((parsed.data.chart || draft?.data.side === 'comparison') && !compareFrom) ||
    through < from ||
    (compareFrom === undefined) !== (compareThrough === undefined) ||
    (compareFrom && compareThrough && compareThrough < compareFrom)
  )
    return 'invalidTrend';
  return { snapshot, trend: parsed.data, draft: draft?.data };
}

export function restoreTrend(archive: HuntArchive, trend: NonNullable<Link['trend']>): TrendSelection | null {
  const { mouse, location, item, from, through, compareFrom, compareThrough } = trend;
  const index = (month: string) => archive.coverage.months.findIndex((row) => row.month === month);
  const period = { start: index(from), end: index(through) };
  const compare = compareFrom && compareThrough ? { start: index(compareFrom), end: index(compareThrough) } : undefined;
  if (period.start < 0 || period.end < 0 || (compare && (compare.start < 0 || compare.end < 0))) return null;
  const { cheese, stages, compareCheese, compareStages, charm = 'any', compareCharm = 'any' } = trend;
  const query: LootSelection = { mouse, location, item };
  if (cheese !== undefined && stages) query.setup = { cheese, stages, charm };
  const selection: TrendSelection = { query, period, compare };
  if (compareCheese !== undefined && compareStages)
    selection.compareSetup = { cheese: compareCheese, stages: compareStages, charm: compareCharm };
  if (trend.chart) selection.chart = trend.chart;
  return selection;
}

export function trendHash(archive: HuntArchive, { query, period, compare, compareSetup, chart }: TrendSelection) {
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
    if (query.mouse === 'all') params.set('charm', charmToken(query.setup.charm));
    params.set('cheese', String(query.setup.cheese));
    params.set('stages', query.setup.stages.join(',') || '-');
  }
  if (compareSetup) {
    if (query.mouse === 'all') params.set('compareCharm', charmToken(compareSetup.charm));
    params.set('compareCheese', String(compareSetup.cheese));
    params.set('compareStages', compareSetup.stages.join(',') || '-');
  }
  if (compare) {
    if (chart) params.set('chart', chart);
    params.set('compareFrom', months[compare.start].month);
    params.set('compareThrough', months[compare.end].month);
  }
  return '#' + params.toString();
}

function draftPath(archive: HuntArchive, draft: ArchiveDraft): [string, string] {
  if ('lookup' in draft) return [draft.lookup.view + '-sql', lookupHash(archive, draft.lookup)];
  if ('equipment' in draft) return ['equipment-sql', equipmentHash(archive, draft.equipment)];
  if ('event' in draft) return ['events-sql', eventHash(archive, draft.event)];
  if ('places' in draft) return ['locations-sql', locationsHash(archive, draft.places)];
  return ['trend-sql', trendHash(archive, draft.trend)];
}

export function archiveDraftHash(archive: HuntArchive, draft: ArchiveDraft) {
  const [view, hash] = draftPath(archive, draft);
  const params = new URLSearchParams(hash.slice(1));
  params.set('view', view);
  if ('side' in draft) params.set('side', draft.side);
  if (draft.sql !== undefined) params.set('sql', draft.sql);
  return '#' + params.toString();
}

export function locationsHash(archive: HuntArchive, { mouse, location, item, page }: PlaceSelection) {
  const params = new URLSearchParams({
    snapshot: archive.snapshot_id,
    view: 'locations',
    v: viewVersion,
    method: String(archive.method_version),
    mouse: String(mouse),
  });
  if (location !== undefined) params.set('location', String(location));
  if (item !== undefined) params.set('item', String(item));
  if (page && page > 1) params.set('page', String(page));
  return '#' + params.toString();
}

export function clearExploreLink() {
  const link = readArchiveLink(window.location.hash);
  if (typeof link !== 'string' && (link.trend || link.places || link.event || link.equipment || link.lookup))
    window.history.replaceState(window.history.state, '', '#snapshot=' + link.snapshot);
}
