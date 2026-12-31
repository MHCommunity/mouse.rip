import 'server-only';

import { MapPinIcon } from '@heroicons/react/20/solid';
import React from 'react';

import { ColorScaleBadge } from '@/components/color-scale-badge';
import { GameImage } from '@/components/game-image';
import { HEADLINE_PANEL } from '@/components/panel';
import { PowerTypeSet } from '@/components/power-type';
import { Link } from '@/components/site-link';
import { formatAttractionRate } from '@/lib/attraction';
import type { EventPlace } from '@/lib/events';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { cheeseSlug } from '@/lib/location-details';

function CheeseName({ cheese }: { cheese: string | null }) {
  if (cheese === null) return <span>No attraction data</span>;
  const slug = cheeseSlug(cheese);
  const content = (
    <>
      {slug && <GameImage src={itemImageUrl(slug)} width={24} height={24} className="size-6 shrink-0 rounded" />}
      <span>{cheese}</span>
    </>
  );
  return slug ? (
    <Link href={`/items/${slug}`} className="inline-flex min-w-0 items-center gap-2 row-link">
      {content}
    </Link>
  ) : (
    <span className="inline-flex min-w-0 items-center gap-2">{content}</span>
  );
}

/** One place's event mice, by the cheese that attracts each best there, with its minluck. */
export function PlaceMice({ place, headingLevel = 3 }: { place: EventPlace; headingLevel?: 2 | 3 }) {
  const Title = `h${headingLevel}` as const;
  return (
    <section className={`overflow-hidden ${HEADLINE_PANEL}`}>
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-3 py-2.5 sm:px-4 dark:border-zinc-800">
        <Title className="flex min-w-0 flex-wrap items-center gap-x-2 font-semibold">
          {place.href ? (
            <Link href={place.href} className="row-link">
              {place.name}
            </Link>
          ) : (
            place.name
          )}
          <span className="text-xs font-normal text-zinc-600 tabular-nums dark:text-zinc-400">
            {place.total} {place.total === 1 ? 'mouse' : 'mice'}
          </span>
        </Title>
        <span aria-hidden="true" className="shrink-0 text-xs text-zinc-600 dark:text-zinc-400">
          Minluck
        </span>
      </div>
      {place.groups.map((group) => (
        <div key={group.cheese ?? 'none'}>
          <div className="border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm font-medium text-zinc-700 sm:px-4 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300">
            <CheeseName cheese={group.cheese} />
          </div>
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {group.mice.map(({ mouse, slug, best, minluck }) => (
              <li key={mouse.id} className="flex items-center gap-3 px-3 py-2 sm:px-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={mouseImageUrl(slug)}
                  alt=""
                  width={36}
                  height={36}
                  loading="lazy"
                  className="size-9 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <Link href={`/mice/${slug}`} className="font-medium row-link">
                    {mouse.name}
                  </Link>
                  {best && (
                    <div className="text-sm text-zinc-600 dark:text-zinc-400">
                      <span className="tabular-nums">{formatAttractionRate(best.rate)}</span> of attractions
                      {best.charm && ` with ${best.charm}`}
                      {best.stage && ` (${best.stage})`}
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
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** A linked location or event area, as a pill with its picture. */
export function PlacePill({ href, name, image }: { href: string; name: string; image: string }) {
  return (
    <Link href={href} className="pill-link">
      <GameImage
        src={image}
        width={20}
        height={20}
        className="size-5 shrink-0 rounded-sm object-cover"
        fallback={<MapPinIcon className="size-5 shrink-0 text-(--muted)" aria-hidden="true" />}
      />
      {name}
    </Link>
  );
}
