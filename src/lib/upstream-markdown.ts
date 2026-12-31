import mapIds from '@/data/generated/map-ids.json';

import { getAllMice, mouseSlug } from './game-data';
import { itemPath } from './crafting';
import { huntTools } from './hunt-tools';
import { mapName } from './map-names';
import { isRetiredMap } from './mouse-maps';
import { POWER_TYPES, powerTypeLabel } from './power-types';
import {
  LIBRARY_ENVELOPES,
  libraryAssignments,
  libraryTasksForMouse,
  m400Locations,
  mapGroupLabel,
  mapGroupsForLocation,
  mapGroupsForMouse,
  masteryForMouse,
  mouseNotes,
  pastMap,
  pastMapSummary,
  pastMapsForChest,
  powerTypeMastery,
  type LibraryTaskItem,
  type PastMap,
} from './upstream-data';
import type { MouseMapRow } from '@/types';
import { formatCount } from '@/utils';

// The Markdown versions of the sections in src/components/upstream-facts.tsx, for the mouse, location, item, and
// power type documents. Each returns '' when its section doesn't apply, so a caller can join them and drop blanks.

const and = new Intl.ListFormat('en', { type: 'conjunction' });
const link = (name: string, href?: string) => (href ? `[${name}](${href})` : name);
const list = (lines: string[]) => lines.map((line) => '- ' + line).join('\n');

function mapLink(name: string) {
  const id = (mapIds as Record<string, number>)[name];
  return link(mapName(name), id ? `/${huntTools.map.slug}?id=${id}` : undefined);
}

let miceById: Map<number, { type: string; name: string }> | undefined;
function mouseLink(id: number) {
  miceById ??= new Map(getAllMice().map((mouse) => [mouse.id, mouse]));
  const mouse = miceById.get(id);
  return mouse ? link(mouse.name, '/mice/' + mouseSlug(mouse.type)) : '';
}

function pastMapLine(entry: PastMap) {
  const summary = pastMapSummary(entry);
  return [
    mapLink(entry.map) + (summary ? ` (${summary})` : '') + '.',
    entry.replacedBy && 'Replaced by the ' + and.format(entry.replacedBy.map(mapLink)) + '.',
    entry.chests.length > 0 &&
      (entry.chests.length > 1 ? 'Chests: ' : 'Chest: ') +
        entry.chests.map((chest) => link(chest.name, itemPath(chest.type))).join(', ') +
        '.',
  ]
    .filter(Boolean)
    .join(' ');
}

/** The line for a mouse with no hunting records, with its source. */
export function mouseNoteMarkdown(type: string): string {
  const note = mouseNotes[type];
  return note ? `${note.where} Source: ${link('MHWiki', note.source)}.` : '';
}

/** Map groups, past maps, M400 locations, and what a mouse's catches count toward. */
export function mouseUpstreamMarkdown(mouse: { id: number; type: string }, maps: MouseMapRow[]): string {
  const groups = mapGroupsForMouse(mouse.id);
  const past = maps
    .flatMap((row) => (isRetiredMap(row.map) && pastMap(row.map)) || [])
    .filter((entry) => entry.chests.length > 0 || pastMapSummary(entry) || entry.replacedBy);
  const library = libraryTasksForMouse(mouse.id);
  const mastery = masteryForMouse(mouse.id);
  const sections = [
    groups.length > 0 &&
      '## Map groups\n\n' +
        list(
          groups.map(
            (group) =>
              mapGroupLabel({ name: group.category, subtitle: group.subtitle }) +
              (group.note ? ` (${group.note})` : '') +
              ' on the ' +
              mapLink(group.map),
          ),
        ),
    past.length > 0 && '## About its past maps\n\n' + list(past.map(pastMapLine)),
    mouse.type === 'm400' &&
      '## Where an M400 assignment can send you\n\n' +
        list(
          m400Locations().map(
            (entry) =>
              link(entry.name, entry.location && '/locations/' + entry.location) +
              (entry.mice.length ? ': ' + entry.mice.map(mouseLink).filter(Boolean).join(', ') : ''),
          ),
        ),
    (library.length > 0 || mastery.length > 0) &&
      '## Counts toward\n\n' +
        list([
          ...library.map((entry) => link(entry.name, itemPath(entry.type)) + ` (${and.format(entry.assignments)})`),
          ...mastery.map(
            (power) =>
              ((POWER_TYPES as readonly string[]).includes(power)
                ? link(powerTypeLabel(power) + ' mastery', `/reference/power-types/${power}#mastery`)
                : (power === 'multi' ? 'Multiple power type' : 'Event') + ' mastery') + ' on King’s Crowns',
          ),
        ]),
  ];
  return sections.filter(Boolean).join('\n\n');
}

function taskLine(item: LibraryTaskItem) {
  if (item.mouse === undefined) return item.text;
  return [
    mouseLink(item.mouse) + (item.count !== undefined ? ', ' + formatCount(item.count, 'catch', 'catches') : ''),
    item.power ? `with a ${powerTypeLabel(item.power)} trap` : '',
    item.using ? `using ${item.using}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** The map groups for a location's own map, and on the Crystal Library, the mice its assignments ask for. */
export function locationUpstreamMarkdown(locationId: string): string {
  const groups = mapGroupsForLocation(locationId).map(
    ({ map, categories }) =>
      `## Map groups\n\nHow map solvers sort the mice on the ${mapLink(map)}.\n\n` +
      list(
        categories.map(
          (category) =>
            mapGroupLabel(category) +
            ': ' +
            category.mice.map((mouse) => mouseLink(mouse.id) + (mouse.note ? ` (${mouse.note})` : '')).join(', '),
        ),
      ),
  );
  const library =
    locationId === 'crystal-library'
      ? '## Mice the research assignments ask for\n\n' +
        LIBRARY_ENVELOPES.flatMap((type) => {
          const envelope = libraryAssignments[type];
          if (!envelope) return [];
          return [
            `### ${link(envelope.name, itemPath(type))}\n\n` +
              envelope.assignments
                .map(
                  (assignment) =>
                    (envelope.assignments.length > 1 ? `${assignment.name}:\n\n` : '') +
                    assignment.tasks
                      .map((task) => (task.title ? task.title + '\n\n' : '') + list(task.items.map(taskLine)))
                      .join('\n\n'),
                )
                .join('\n\n'),
          ];
        }).join('\n\n')
      : '';
  return [...groups, library].filter(Boolean).join('\n\n');
}

/** The maps that award a chest MHCT has no scroll case relation for. */
export function chestPastMapsMarkdown(type: string): string {
  const entries = pastMapsForChest(type);
  if (!entries.length) return '';
  return (
    '## Maps that award it\n\n' +
    list(
      entries.map((entry) => {
        const summary = pastMapSummary(entry);
        return (
          mapLink(entry.map) +
          (summary ? ` (${summary})` : '') +
          (entry.source ? ', source: ' + link('MHWiki', entry.source) : '')
        );
      }),
    )
  );
}

/** The mice that count toward a power type's mastery on King's Crowns. */
export function powerTypeMasteryMarkdown(type: string): string {
  const ids = new Set(powerTypeMastery[type] ?? []);
  const mice = getAllMice()
    .filter((mouse) => ids.has(mouse.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!mice.length) return '';
  return (
    `## King’s Crowns mastery\n\n${mice.length} mice count toward ${powerTypeLabel(type)} mastery on King’s Crowns.\n\n` +
    mice.map((mouse) => link(mouse.name, '/mice/' + mouseSlug(mouse.type))).join(', ')
  );
}
