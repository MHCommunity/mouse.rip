import React from 'react';

import { Icon } from '@/components/icon';
import { SectionHeading } from '@/components/section-heading';

function wikiName(name: string): string {
  return encodeURIComponent(name.trim().replaceAll(' ', '_'));
}

/** The MHWiki page for a mouse, item or location, by its name. */
export function wikiUrl(name: string): string {
  return `https://mhwiki.hitgrab.com/wiki/index.php/${wikiName(name)}`;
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
      href: wikiUrl(name),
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
          <a key={ref.label} href={ref.href} target="_blank" rel="noopener noreferrer" className="pill-external">
            {ref.label}
            <span className="sr-only"> (opens in a new tab)</span>
            <Icon name="arrow-up-right" className="size-3.5 text-zinc-400" />
          </a>
        ))}
      </div>
    </div>
  );
}
