import React from 'react';

import { ArrowUpRightIcon } from '@heroicons/react/20/solid';
import { SectionHeading } from '@/components/section-heading';

function wikiName(name: string): string {
  return encodeURIComponent(name.trim().replaceAll(' ', '_'));
}

/**
 * Outbound "more info" links to community references. Pass `id` to add an MHCT
 * deep link (via the api.mouse.rip redirect, which maps our ids to MHCT's),
 * `tradable` to add a Markethunt link, and the game's `type` to link to the mouse or item in the game.
 */
export function ExternalRefs({
  name,
  kind,
  id,
  tradable,
  type,
}: {
  name: string;
  /** Locations get the MHWiki link only: MHCT and Markethunt have no location pages to link to. */
  kind: 'mice' | 'items' | 'locations';
  id?: number;
  tradable?: boolean;
  /** The game's id for the mouse or item, like "glazed" or "brie_cheese". */
  type?: string;
}) {
  const refs = [
    ...(type && kind !== 'locations'
      ? [
          {
            label: 'In MouseHunt',
            // The adversaries page opens the mouse's popup; an item has a page of its own.
            href:
              kind === 'mice'
                ? `https://www.mousehuntgame.com/adversaries.php?mouse=${encodeURIComponent(type)}`
                : `https://www.mousehuntgame.com/item.php?item_type=${encodeURIComponent(type)}`,
          },
        ]
      : []),
    {
      label: 'MHWiki',
      href: `https://mhwiki.hitgrab.com/wiki/index.php/${wikiName(name)}`,
    },
    ...(id != null && kind !== 'locations'
      ? [
          {
            label: 'MHCT',
            href:
              kind === 'mice'
                ? `https://api.mouse.rip/mhct-redirect/${id}`
                : `https://api.mouse.rip/mhct-redirect-item/${id}`,
          },
        ]
      : []),
    ...(id != null && tradable ? [{ label: 'Markethunt', href: `https://markethunt.win/?item_id=${id}` }] : []),
  ];

  return (
    <div className="mt-10 border-t border-zinc-100 pt-6 dark:border-zinc-800">
      <SectionHeading>More references</SectionHeading>
      <div className="mt-3 flex flex-wrap gap-2">
        {refs.map((ref) => (
          <a
            key={ref.label}
            href={ref.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full ring-1 ring-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-600 shadow-xs transition hover:ring-zinc-300 hover:text-zinc-900 dark:ring-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
          >
            {ref.label}
            <span className="sr-only"> (opens in a new tab)</span>
            <ArrowUpRightIcon className="size-3.5 text-zinc-400" aria-hidden="true" />
          </a>
        ))}
      </div>
    </div>
  );
}
