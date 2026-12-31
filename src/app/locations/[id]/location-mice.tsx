import { HEADLINE_PANEL } from '@/components/panel';
import { PowerTypeSet } from '@/components/power-type';
import 'server-only';

import React from 'react';

import { Link } from '@/components/site-link';

import { ColorScaleBadge } from '@/components/color-scale-badge';
import { GameImage } from '@/components/game-image';
import { SectionHeading } from '@/components/section-heading';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { encounterRequirement } from '@/lib/encounter';
import { attractionEvidence, formatAttractionRate, wellSampled } from '@/lib/attraction';
import { cheeseSlug, getLocationMiceByCheese, type CheeseGroup, type LocationMouse } from '@/lib/location-details';
import { getLocationMiceByStage, type StageGroup } from '@/lib/location-stage-mice';
import {
  LiveStageLabel,
  LiveStageList,
  LiveStageNote,
  LiveStageProvider,
  LiveStageRow,
  LiveStageTag,
} from './live-stage';

export { getLocationMiceByCheese };

function CheeseTitle({ cheese }: { cheese: string | null }) {
  if (cheese === null) {
    return <span className="text-zinc-700 dark:text-zinc-300">No attraction data</span>;
  }
  const slug = cheeseSlug(cheese);
  const content = (
    <>
      {slug && <GameImage src={itemImageUrl(slug)} width={28} height={28} className="size-7 shrink-0 rounded" />}
      <span>{cheese}</span>
    </>
  );
  return slug ? (
    <Link href={`/items/${slug}`} className="inline-flex min-w-0 items-center gap-2 row-link">
      {content}
    </Link>
  ) : (
    <span className="inline-flex min-w-0 items-center gap-2 text-zinc-900 dark:text-white">{content}</span>
  );
}

/** A stage group's row names the cheese, and the stage when the heading covers more than one. */
function StageDetail({ entry, group }: { entry: LocationMouse; group: StageGroup<LocationMouse> }) {
  const { best } = entry;
  if (!best) return null;
  const slug = cheeseSlug(best.cheese);
  return (
    <div className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
      <span className="tabular-nums">{formatAttractionRate(best.rate)}</span> of attractions with{' '}
      {slug ? (
        <Link href={`/items/${slug}`} className="link-dotted">
          {best.cheese}
        </Link>
      ) : (
        best.cheese
      )}
      {best.charm && ` and ${best.charm}`}
      {best.stage && best.stage !== group.name && <LiveStageLabel stage={best.stage} />}
    </div>
  );
}

function MouseRow({ entry, detail }: { entry: LocationMouse; detail?: React.ReactNode }) {
  const { mouse, slug, best, minluck } = entry;
  const requirement = encounterRequirement(mouse.type);
  return (
    <LiveStageRow stage={best?.stage} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mouseImageUrl(slug)} alt="" width={40} height={40} loading="lazy" className="stage-picture" />
      <div className="min-w-0 flex-1">
        <Link href={`/mice/${slug}`} className="font-medium row-link">
          {mouse.name}
        </Link>
        {detail ??
          (best && (
            <div className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
              <span className="tabular-nums">{formatAttractionRate(best.rate)}</span> of attractions
              {best.charm && ` with ${best.charm}`}
              {best.stage && <LiveStageLabel stage={best.stage} />}
            </div>
          ))}
        {best && (!wellSampled(best.total_hunts) || best.inferredFromCharm) && (
          <p className="text-xs text-(--muted)">{attractionEvidence(best)}</p>
        )}
        {requirement && <p className="mt-1 text-sm">{requirement}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">
        {minluck ? (
          <>
            <span className="sr-only">Minluck</span>
            <ColorScaleBadge value={minluck.value} />
            <span className="max-w-32 text-right text-xs text-zinc-600 sm:max-w-48 dark:text-zinc-400">
              <PowerTypeSet types={minluck.types} />
            </span>
          </>
        ) : (
          <span className="text-sm text-zinc-600 dark:text-zinc-400">Minluck unknown</span>
        )}
      </div>
    </LiveStageRow>
  );
}

const GROUP_HEADER =
  'flex items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50 px-3 py-2 text-sm sm:px-4 dark:border-zinc-800 dark:bg-zinc-900/60';

function StageGroups({ groups }: { groups: StageGroup<LocationMouse>[] }) {
  return (
    <div className="mt-4 space-y-4">
      {groups.map((group) => (
        <div key={group.kind + group.name} className={`overflow-hidden ${HEADLINE_PANEL}`}>
          <div className={GROUP_HEADER}>
            <div className="min-w-0">
              <h3 className="flex min-w-0 flex-wrap items-center gap-x-2 font-semibold text-zinc-900 dark:text-white">
                <span>{group.name}</span>
                <span className="text-xs font-normal text-zinc-600 tabular-nums dark:text-zinc-400">
                  {group.entries.length} {group.entries.length === 1 ? 'mouse' : 'mice'}
                </span>
                {group.kind === 'stage' && <LiveStageTag stages={group.stages} />}
              </h3>
              {group.note && <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">{group.note}</p>}
            </div>
            <span aria-hidden="true" className="shrink-0 self-start text-xs text-zinc-600 dark:text-zinc-400">
              Minluck
            </span>
          </div>
          <LiveStageList
            className="divide-y divide-zinc-100 dark:divide-zinc-800"
            rows={group.entries.map((entry) => ({
              key: entry.mouse.id,
              stage: entry.best?.stage,
              row: <MouseRow entry={entry} detail={entry.best && <StageDetail entry={entry} group={group} />} />,
            }))}
          />
        </div>
      ))}
    </div>
  );
}

export function LocationMice({
  locationName,
  locationId,
  groups,
  total,
}: {
  locationName: string;
  /** The page's id, which the minluck table filters by. */
  locationId: string;
  groups: CheeseGroup[];
  total: number;
}) {
  const stageGroups = getLocationMiceByStage(locationName);
  return (
    <LiveStageProvider locationName={locationName}>
      <section className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <SectionHeading>
            <span className="tabular-nums">{total}</span> {total === 1 ? 'mouse' : 'mice'} found here
          </SectionHeading>
          <Link href={`/minlucks?location=${locationId}`} className="text-sm source-link">
            Minlucks for these mice
          </Link>
        </div>
        <LiveStageNote
          stages={[...new Set(groups.flatMap((group) => group.mice.flatMap((entry) => entry.best?.stage ?? [])))]}
        />

        {stageGroups ? (
          <>
            <p className="mb-3 text-sm text-(--muted)">Each mouse appears once, even if it visits several stages.</p>
            <StageGroups groups={stageGroups} />
          </>
        ) : (
          <div className="mt-4 space-y-4">
            {groups.map((group) => (
              <div key={group.cheese ?? 'none'} className={`overflow-hidden ${HEADLINE_PANEL}`}>
                <div className={GROUP_HEADER}>
                  <h3 className="flex min-w-0 flex-wrap items-center gap-x-2 font-semibold">
                    <CheeseTitle cheese={group.cheese} />
                    <span className="text-xs font-normal text-zinc-600 tabular-nums dark:text-zinc-400">
                      {group.mice.length} {group.mice.length === 1 ? 'mouse' : 'mice'}
                    </span>
                  </h3>
                  {/* Each row reads its own "Minluck" to a screen reader. */}
                  <span aria-hidden="true" className="shrink-0 text-xs text-zinc-600 dark:text-zinc-400">
                    Minluck
                  </span>
                </div>
                <LiveStageList
                  className="divide-y divide-zinc-100 dark:divide-zinc-800"
                  rows={group.mice.map((entry) => ({
                    key: entry.mouse.id,
                    stage: entry.best?.stage,
                    row: <MouseRow entry={entry} />,
                  }))}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </LiveStageProvider>
  );
}
