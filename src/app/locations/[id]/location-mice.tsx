import { HEADLINE_PANEL } from '@/components/panel';
import { PowerTypeSet } from '@/components/power-type';
import 'server-only';

import React from 'react';

import { Link } from '@/components/site-link';

import { ColorScaleBadge } from '@/components/color-scale-badge';
import { GameImage } from '@/components/game-image';
import { SectionHeading } from '@/components/section-heading';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { formatAttractionRate } from '@/lib/attraction';
import { cheeseSlug, getLocationMiceByCheese, type CheeseGroup, type LocationMouse } from '@/lib/location-details';
import { LiveStageLabel, LiveStageList, LiveStageNote, LiveStageProvider, LiveStageRow } from './live-stage';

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

function MouseRow({ entry }: { entry: LocationMouse }) {
  const { mouse, slug, best, minluck } = entry;
  return (
    <LiveStageRow stage={best?.stage} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mouseImageUrl(slug)} alt="" width={40} height={40} loading="lazy" className="stage-picture" />
      <div className="min-w-0 flex-1">
        <Link href={`/mice/${slug}`} className="font-medium row-link">
          {mouse.name}
        </Link>
        {best && (
          <div className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
            <span className="tabular-nums">{formatAttractionRate(best.rate)}</span> attraction
            {best.stage && <LiveStageLabel stage={best.stage} />}
          </div>
        )}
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

export function LocationMice({
  locationName,
  groups,
  total,
}: {
  locationName: string;
  groups: CheeseGroup[];
  total: number;
}) {
  return (
    <LiveStageProvider locationName={locationName}>
      <section className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <SectionHeading>
            <span className="tabular-nums">{total}</span> {total === 1 ? 'mouse' : 'mice'} found here
          </SectionHeading>
          <Link href="/minlucks" className="text-sm source-link">
            Full minluck table
          </Link>
        </div>
        <LiveStageNote
          stages={[...new Set(groups.flatMap((group) => group.mice.flatMap((entry) => entry.best?.stage ?? [])))]}
        />

        <div className="mt-4 space-y-4">
          {groups.map((group) => (
            <div key={group.cheese ?? 'none'} className={`overflow-hidden ${HEADLINE_PANEL}`}>
              <div className="flex items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50 px-3 py-2 text-sm sm:px-4 dark:border-zinc-800 dark:bg-zinc-900/60">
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
      </section>
    </LiveStageProvider>
  );
}
