import mapIds from '@/data/generated/map-ids.json';
import React from 'react';

import { GameImage } from '@/components/game-image';
import { PowerTypeName } from '@/components/power-type';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import { itemPath } from '@/lib/crafting';
import { getAllMice, mouseSlug } from '@/lib/game-data';
import { huntTools } from '@/lib/hunt-tools';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { mapName } from '@/lib/map-names';
import { isRetiredMap } from '@/lib/mouse-maps';
import { POWER_TYPES, powerTypeLabel } from '@/lib/power-types';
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
  type LibraryTaskItem,
  type PastMap,
} from '@/lib/upstream-data';
import type { MouseMapRow } from '@/types';
import { formatCount } from '@/utils';

const and = new Intl.ListFormat('en', { type: 'conjunction' });

function MapLink({ name }: { name: string }) {
  const id = (mapIds as Record<string, number>)[name];
  return id ? (
    <Link className="source-link" href={`/${huntTools.map.slug}?id=${id}`}>
      {mapName(name)}
    </Link>
  ) : (
    <>{mapName(name)}</>
  );
}

let miceById: Map<number, { type: string; name: string }> | undefined;
function mouseById(id: number) {
  miceById ??= new Map(getAllMice().map((mouse) => [mouse.id, mouse]));
  return miceById.get(id);
}

function MouseLink({ id }: { id: number }) {
  const mouse = mouseById(id);
  if (!mouse) return null;
  const slug = mouseSlug(mouse.type);
  return (
    <Link className="inline-flex items-center gap-1.5 source-link" href={`/mice/${slug}`}>
      <GameImage src={mouseImageUrl(slug)} width={20} height={20} className="size-5 shrink-0" />
      {mouse.name}
    </Link>
  );
}

/** The game's line for a mouse that has no hunting records, with its MHWiki source. Renders nothing for other mice. */
export function MouseNote({ type }: { type: string }) {
  const note = mouseNotes[type];
  if (!note) return null;
  return (
    <p className="mt-2 max-w-prose text-sm/6 text-(--ink)">
      {note.where}{' '}
      <a className="source-link" href={note.source}>
        MHWiki
      </a>
    </p>
  );
}

/** The past maps among a mouse's maps that have something to say about them. */
function knownPastMaps(maps: MouseMapRow[]): PastMap[] {
  return maps.flatMap((row) => {
    const entry = isRetiredMap(row.map) ? pastMap(row.map) : undefined;
    return entry && (entry.chests.length > 0 || pastMapSummary(entry) || entry.replacedBy) ? [entry] : [];
  });
}

function ChestLinks({ chests }: { chests: PastMap['chests'] }) {
  return (
    <>
      {chests.map((chest, index) => (
        <React.Fragment key={chest.type}>
          {index > 0 && ', '}
          <Link className="source-link" href={itemPath(chest.type)}>
            {chest.name}
          </Link>
        </React.Fragment>
      ))}
    </>
  );
}

function PastMapLine({ entry }: { entry: PastMap }) {
  const summary = pastMapSummary(entry);
  return (
    <>
      <MapLink name={entry.map} />
      {summary && <span className="text-(--muted)"> ({summary})</span>}
      {'. '}
      {entry.replacedBy && (
        <>
          Replaced by the{' '}
          {entry.replacedBy.map((name, index) => (
            <React.Fragment key={name}>
              {index > 0 && (index === entry.replacedBy!.length - 1 ? ' and the ' : ', the ')}
              <MapLink name={name} />
            </React.Fragment>
          ))}
          .{' '}
        </>
      )}
      {entry.chests.length > 0 && (
        <>
          {entry.chests.length > 1 ? 'Chests: ' : 'Chest: '}
          <ChestLinks chests={entry.chests} />.
        </>
      )}
    </>
  );
}

/**
 * The map groups a mouse is in, what is known about the past maps it was on, and the Library research and King's
 * Crowns mastery its catches count toward. Renders nothing when none of them apply.
 */
export function MouseUpstreamFacts({ id, type, maps }: { id: number; type: string; maps: MouseMapRow[] }) {
  const groups = mapGroupsForMouse(id);
  const past = knownPastMaps(maps);
  const library = libraryTasksForMouse(id);
  const mastery = masteryForMouse(id);
  const m400 = type === 'm400' ? m400Locations() : [];
  if (!groups.length && !past.length && !library.length && !mastery.length && !m400.length) return null;

  return (
    <div className="mt-10 space-y-10">
      {groups.length > 0 && (
        <section>
          <SectionHeading id="map-groups">Map groups</SectionHeading>
          <ul className="mt-3 space-y-1 text-sm/6">
            {groups.map((group) => (
              <li key={group.key}>
                <strong className="font-semibold">
                  {mapGroupLabel({ name: group.category, subtitle: group.subtitle })}
                </strong>
                {group.note && <span className="text-(--muted)"> ({group.note})</span>} on the{' '}
                <MapLink name={group.map} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {past.length > 0 && (
        <section>
          <SectionHeading id="past-maps">About its past maps</SectionHeading>
          <ul className="mt-3 max-w-prose space-y-2 text-sm/6">
            {past.map((entry) => (
              <li key={entry.map}>
                <PastMapLine entry={entry} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {m400.length > 0 && <M400Locations entries={m400} />}

      {(library.length > 0 || mastery.length > 0) && (
        <section>
          <SectionHeading id="counts-toward">Counts toward</SectionHeading>
          <ul className="mt-3 space-y-1 text-sm/6">
            {library.map((entry) => (
              <li key={entry.type}>
                <Link className="source-link" href={itemPath(entry.type)}>
                  {entry.name}
                </Link>
                <span className="text-(--muted)"> ({and.format(entry.assignments)})</span>
              </li>
            ))}
            {mastery.map((power) => (
              <li key={power}>
                {(POWER_TYPES as readonly string[]).includes(power) ? (
                  <Link className="source-link" href={`/reference/power-types/${power}#mastery`}>
                    {powerTypeLabel(power)} mastery
                  </Link>
                ) : (
                  <>{power === 'multi' ? 'Multiple power type' : 'Event'} mastery</>
                )}{' '}
                <span className="text-(--muted)">on King’s Crowns</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function M400Locations({ entries }: { entries: ReturnType<typeof m400Locations> }) {
  return (
    <section>
      <SectionHeading id="m400-locations">Where an M400 assignment can send you</SectionHeading>
      <p className="mt-2 max-w-prose text-sm/6 text-(--muted)">Where mice are listed, they carry the intel there.</p>
      <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
        {entries.map((entry) => (
          <li key={entry.environment} className="border-t border-(--line) py-2 text-sm/6">
            {entry.location ? (
              <Link className="source-link font-semibold" href={`/locations/${entry.location}`}>
                {entry.name}
              </Link>
            ) : (
              <strong>{entry.name}</strong>
            )}
            {entry.mice.length > 0 && (
              <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                {entry.mice.map((id) => (
                  <MouseLink key={id} id={id} />
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The groups a map solver sorts this location's mice into, for the locations with a map of their own. */
export function LocationMapGroups({ locationId }: { locationId: string }) {
  const maps = mapGroupsForLocation(locationId);
  if (!maps.length) return null;
  return (
    <section className="mt-10">
      <SectionHeading id="map-groups">Map groups</SectionHeading>
      <details>
        <summary className="mt-3 cursor-pointer text-sm font-semibold">Show map categories and mice</summary>{' '}
        {maps.map(({ key, map, categories }) => (
          <div key={key} className="mt-3">
            <p className="text-sm text-(--muted)">
              How map solvers sort the mice on the <MapLink name={map} />.
            </p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category, index) => (
                <div key={category.name + index} className="rounded-xl border border-(--line) bg-(--panel) p-3">
                  <h3 className="text-sm font-semibold">{mapGroupLabel(category)}</h3>
                  <ul className="mt-2 space-y-1 text-sm">
                    {category.mice.map((mouse) => (
                      <li key={mouse.id}>
                        <MouseLink id={mouse.id} />
                        {mouse.note && <span className="text-(--muted)"> ({mouse.note})</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        ))}
      </details>{' '}
    </section>
  );
}

function TaskItem({ item }: { item: LibraryTaskItem }) {
  if (item.mouse === undefined) return <>{item.text}</>;
  return (
    <>
      <MouseLink id={item.mouse} />
      {item.count !== undefined && (
        <span className="tabular-nums">, {formatCount(item.count, 'catch', 'catches')}</span>
      )}
      {item.power && (
        <>
          {' '}
          with a <PowerTypeName type={item.power} size={16} /> trap
        </>
      )}
      {item.using && <> using {item.using}</>}
    </>
  );
}

/** The mice the Crystal Library's own assignments ask for, task by task. */
export function LibraryTasks() {
  const envelopes = LIBRARY_ENVELOPES.flatMap((type) => {
    const envelope = libraryAssignments[type];
    return envelope ? [{ type, ...envelope }] : [];
  });
  if (!envelopes.length) return null;
  return (
    <section className="mt-10">
      <SectionHeading id="research-tasks">Mice the research assignments ask for</SectionHeading>
      <div className="mt-3 space-y-6">
        {envelopes.map((envelope) => (
          <div key={envelope.type}>
            <h3 className="flex items-center gap-2 text-base font-semibold">
              <GameImage src={itemImageUrl(envelope.type)} className="size-7" />
              <Link className="source-link" href={itemPath(envelope.type)}>
                {envelope.name}
              </Link>
            </h3>
            {envelope.assignments.map((assignment) => (
              <div key={assignment.name} className="mt-3 text-sm/6">
                {envelope.assignments.length > 1 && <h4 className="font-semibold">{assignment.name}</h4>}
                {assignment.tasks.map((task, index) => (
                  <div key={index} className="mt-1">
                    {task.title && <p className="text-(--muted)">{task.title}</p>}
                    <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                      {task.items.map((item) => (
                        <li key={item.text}>
                          <TaskItem item={item} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

/** The maps that award this chest, for the chests MHCT has no scroll case relation for (mostly retired maps). */
export function ChestPastMaps({ type }: { type: string }) {
  const entries = pastMapsForChest(type);
  if (!entries.length) return null;
  return (
    <section className="mt-8">
      <SectionHeading id="past-maps">Maps that award it</SectionHeading>
      <ul className="mt-3 max-w-prose space-y-2 text-sm/6">
        {entries.map((entry) => {
          const summary = pastMapSummary(entry);
          return (
            <li key={entry.map}>
              <MapLink name={entry.map} />
              {summary && <span className="text-(--muted)"> ({summary})</span>}
              {entry.source && (
                <>
                  {' '}
                  <a className="source-link" href={entry.source}>
                    MHWiki
                  </a>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
