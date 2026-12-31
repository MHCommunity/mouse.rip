'use client';

import React, { useMemo } from 'react';

import { HEADLINE_PANEL } from '@/components/panel';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { SectionHeading } from '@/components/section-heading';
import type { IndexedMouse } from '@/lib/client-index';
import { mouseImageUrl } from '@/lib/image-urls';
import { matchMapGroups, type PlannerMapGroups } from '@/lib/upstream-map-match';

const or = new Intl.ListFormat('en', { type: 'disjunction' });

function MouseChip({ mouse }: { mouse: IndexedMouse }) {
  return (
    <Link
      href={`/mice/${mouse.type.replaceAll('_', '-')}`}
      className="inline-flex items-center gap-1.5 rounded-full bg-zinc-50 py-0.5 pr-2.5 pl-1 text-sm text-zinc-800 ring-1 ring-zinc-200 hover:text-pink-700 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700 dark:hover:text-pink-300"
    >
      <GameImage src={mouseImageUrl(mouse.type)} width={20} height={20} className="size-5 shrink-0" />
      {mouse.name}
    </Link>
  );
}

/** The plan's mice sorted into the map groups map solvers use, when they look like one known map. */
export function PlanMapGroups({ mice, groups }: { mice: IndexedMouse[]; groups: PlannerMapGroups }) {
  const match = useMemo(
    () =>
      matchMapGroups(
        mice.map((mouse) => mouse.id),
        groups,
      ),
    [mice, groups],
  );
  if (!match) return null;
  const byId = new Map(mice.map((mouse) => [mouse.id, mouse]));
  const rows = [
    ...match.categories,
    ...(match.other.length ? [{ name: 'Not in these groups', mice: match.other }] : []),
  ];
  return (
    <section aria-labelledby="map-groups-heading">
      <SectionHeading id="map-groups-heading">By map group</SectionHeading>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        Your mice as map solvers group them for the {or.format(match.maps)}.
      </p>
      <ul className={`mt-3 divide-y divide-zinc-100 dark:divide-zinc-800 ${HEADLINE_PANEL}`}>
        {rows.map((row) => (
          <li key={row.name} className="px-4 py-3">
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">{row.name}</h3>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {row.mice.map((id) => {
                const mouse = byId.get(id);
                return mouse ? (
                  <li key={id}>
                    <MouseChip mouse={mouse} />
                  </li>
                ) : null;
              })}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
