import { wellSampled, bestAttractionRow } from './attraction';
import { getMiceForRegionName, getMouseAttraction, mouseSlug } from './game-data';
import type { LocationMouse } from './location-details';
import { minlucksByValue } from './power-types';
import { NO_STAGE, compareStages, hasStageData, stageInfo } from './location-stages';
import type { AttractionRow } from '@/types';

export type StageGroupKind = 'every' | 'stage' | 'unrecorded' | 'none';

export interface StageGroup<T> {
  kind: StageGroupKind;
  /** The heading: a stage or group of stages, "Every stage", "Stage not recorded", or "No attraction data". */
  name: string;
  note?: string;
  /** The stages this group's rows come from, for the live timer tag. */
  stages: string[];
  entries: (T & { best?: AttractionRow })[];
}

const trusted = (row: AttractionRow) => wellSampled(row.total_hunts);

const HEADINGS: Record<Exclude<StageGroupKind, 'stage'>, { name: string; note?: string }> = {
  every: { name: 'Every stage', note: 'Recorded in every stage here. Each row names the stage with the best rate.' },
  unrecorded: { name: 'Stage not recorded', note: 'MHCT has hunts for these mice here without a stage.' },
  none: { name: 'No attraction data' },
};

/**
 * Every mouse at a staged location, each listed once under its best recorded stage group,
 * in game order. A mouse recorded in every group goes under "Every stage" instead, so it doesn't make one stage
 * look like the place for it. Returns undefined for a location without stage records.
 *
 * `rows` are the mouse's attraction rows; use charm-only records when no plain sample exists.
 */
export function groupMiceByStage<T extends { name: string; rows: AttractionRow[] }>(
  location: string,
  mice: T[],
): StageGroup<Omit<T, 'rows'>>[] | undefined {
  if (!hasStageData(location)) return;

  const placed = mice.map(({ rows, ...entry }) => {
    const local = rows.filter((row) => row.location === location);
    const plain = local.filter((row) => !row.charm);
    const here = plain.length ? plain : local;
    const staged = here.filter((row) => stageInfo(location, row.stage));
    const groups = new Set(
      staged.filter((row) => !row.charm && trusted(row)).map((row) => stageInfo(location, row.stage)!.group),
    );
    return { entry, here, staged, groups };
  });
  const allGroups = new Set(placed.flatMap(({ staged }) => staged.map((row) => stageInfo(location, row.stage)!.group)));

  type Entry = Omit<T, 'rows'> & { best?: AttractionRow };
  const byKey = new Map<string, { kind: StageGroupKind; entries: Entry[] }>();
  const add = (key: string, kind: StageGroupKind, entry: Entry) => {
    const group = byKey.get(key) ?? byKey.set(key, { kind, entries: [] }).get(key)!;
    group.entries.push(entry);
  };

  for (const { entry, here, staged, groups } of placed) {
    if (allGroups.size > 1 && [...allGroups].every((group) => groups.has(group))) {
      add('every', 'every', { ...entry, best: bestAttractionRow(staged) });
      continue;
    }
    const best = bestAttractionRow(staged.length ? staged : here);
    const info = best && stageInfo(location, best.stage);
    if (info) add('stage:' + info.group, 'stage', { ...entry, best });
    else add(best ? 'unrecorded' : 'none', best ? 'unrecorded' : 'none', { ...entry, best });
  }

  const order: StageGroupKind[] = ['every', 'stage', 'unrecorded', 'none'];
  const groups = [...byKey.values()].map(({ kind, entries }) => {
    entries.sort((a, b) => (b.best?.rate ?? 0) - (a.best?.rate ?? 0) || a.name.localeCompare(b.name));
    const stages = [...new Set(entries.flatMap((entry) => (entry.best ? (entry.best.stage ?? NO_STAGE) : [])))].sort(
      (a, b) => compareStages(location, a, b),
    );
    if (kind !== 'stage') return { kind, ...HEADINGS[kind], stages, entries };
    const info = stageInfo(location, stages[0])!;
    return { kind, name: info.group, note: info.groupNote, stages, entries };
  });
  return groups.sort(
    (a, b) =>
      order.indexOf(a.kind) - order.indexOf(b.kind) ||
      (a.kind === 'stage' ? compareStages(location, a.stages[0], b.stages[0]) : 0),
  );
}

/** A location page's mice by stage in game order, or undefined where MHCT doesn't split hunts into stages. */
export function getLocationMiceByStage(locationName: string): StageGroup<LocationMouse>[] | undefined {
  return groupMiceByStage(
    locationName,
    getMiceForRegionName(locationName).map((mouse) => ({
      name: mouse.name,
      mouse,
      slug: mouseSlug(mouse.type),
      minluck: minlucksByValue(mouse.minlucks)[0],
      rows: getMouseAttraction(mouse.id, locationName),
    })),
  );
}
