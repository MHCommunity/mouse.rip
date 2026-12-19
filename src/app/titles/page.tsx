import React from 'react';

import { adventures } from '@/lib/adventures';
import { getAllGameItems } from '@/lib/game-data';
import { Link } from '@/components/site-link';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';

import { getLocations, getTitles } from '@/lib/site-data';
import { ogCard, pageMetadata } from '@/seo';
import { titleImageUrl } from '@/lib/image-urls';
import { WISDOM_BY_TITLE, WISDOM_ITEM_URL } from '@/lib/titles';

export const metadata = pageMetadata({
  title: 'MouseHunt Titles & Ranks',
  description: 'Check how much wisdom each MouseHunt rank requires and what it unlocks, from Novice to Fabled.',
  path: '/titles',
  image: ogCard({ title: 'Titles and ranks', icon: 'trophy', accent: 'amber' }),
});

/** Every location on the site, so the counts below follow the data when a location is added. */
const LOCATION_COUNT = getLocations().reduce((sum, region) => sum + region.locations.length, 0);

/** "12 of 70 locations", or "All 70 locations" with no number. */
const locations = (open?: number) =>
  open === undefined ? `All ${LOCATION_COUNT} locations` : `${open} of ${LOCATION_COUNT} locations`;

// What each title unlocks, keyed by title id.
const PERKS_BY_TITLE: Record<string, string[]> = {
  novice: [locations(1), 'Your starting title', 'Hunt in the Meadow'],
  recruit: [locations(2), 'Hunt in the Town of Gnawnia'],
  apprentice: [locations(5), "Hunt at the Windmill, the King's Arms, and the Tournament Hall"],
  initiate: [locations(6), 'Hunt at the Harbour', 'Combine 2 items while crafting'],
  journeyman: [
    locations(8),
    'Hunt in the Mountain and the Calm Clearing',
    'Combine 3 items while crafting',
    'Use Charms by visiting the Charm Shoppe in the Mountain',
  ],
  master: [
    locations(12),
    'Hunt in the Laboratory, Town of Digby, Mousoleum, and the Great Gnarled Tree',
    'Combine 4 items while crafting',
  ],
  grandmaster: [
    locations(18),
    'Hunt in the Bazaar, Training Grounds, Dojo, Meditation Room, Pinnacle Chamber, and the Lagoon',
    'Combine 5 items while crafting',
  ],
  legendary: [
    locations(26),
    'Hunt in the Catacombs, Forbidden Grove, Acolyte Realm, S.S. Huntington IV, Cape Clawed, Elub Shore, Nerg Plains, and the Derr Dunes',
    'Open Scavenger Hunt Scrolls',
    'Combine 6 items while crafting',
  ],
  hero: [
    locations(29),
    "Hunt in the Jungle of Dread, the King's Gauntlet, and the Toxic Spill",
    'Hunt in the Toxic Spill at its Hero level',
    'Combine 7 items while crafting',
  ],
  knight: [
    locations(31),
    "Hunt in Dracano and Balack's Cove",
    'Hunt in the Toxic Spill at its Knight level',
    'Combine 8 items while crafting',
  ],
  lord_lady: [
    locations(38),
    "Hunt in the Seasonal Garden, Zugzwang's Tower, Crystal Library, Slushy Shoreline, the Iceberg, Claw Shot City, and Gnawnian Express Station",
    'Hunt in the Toxic Spill at its Lord/Lady level',
    'Combine 9 items while crafting',
  ],
  baron_baroness: [
    locations(44),
    'Hunt at Fort Rox, Fiery Warpath, Muridae Market, Living Garden, Lost City, and Sand Dunes',
    'Hunt in the Toxic Spill at its Baron/Baroness level',
    'Combine 10 items while crafting',
    'Charge your Tower Amplifier to 160% when hunting in the Seasonal Garden',
  ],
  count_countess: [
    locations(50),
    'Hunt at the Gnawnian Rift, Queso River, Prickly Plains, Cantera Quarry, Queso Geyser, and the Sunken City',
    'Hunt in the Toxic Spill at its Count/Countess level',
    'Combine 11 items while crafting',
    'Charge your Tower Amplifier to 175% when hunting in the Seasonal Garden',
  ],
  duke_dutchess: [
    locations(55),
    'Hunt at the Burroughs Rift, Whisker Woods Rift, Fungal Cavern, Labyrinth, and Zokor',
    'Hunt in the Toxic Spill at its Duke/Duchess level',
    'Combine 12 items while crafting',
  ],
  grand_duke: [
    locations(58),
    'Hunt at the Furoma Rift, Bristle Woods Rift, and Moussu Picchu',
    'Hunt in the Toxic Spill at its Grand Duke/Grand Duchess level',
  ],
  archduke_archduchess: [
    locations(64),
    'Hunt at the Valour Rift, Floating Islands, Cerulean Skyport, Foreword Farm, Prologue Pond, and Table of Contents',
    'Hunt in the Toxic Spill at its Archduke/Archduchess level',
  ],
  viceroy: [
    locations(),
    'Hunt at the Bountiful Beanstalk, School of Sorcery, Draconic Depths, Afterword Acres, Epilogue Falls, and Conclusion Cliffs',
  ],
  elder: [locations(), 'Combine 13 items while crafting'],
  sage: [locations(), 'Combine 14 items while crafting'],
  fabled: [locations(), 'Combine 15 items while crafting'],
};

export default function TitlesPage() {
  const titles = getTitles();
  const adventureRanks = new Set(
    adventures(getAllGameItems())
      .filter((entry) => !entry.archived)
      .map((entry) => entry.rank.id),
  );

  return (
    <div>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Titles and ranks' }]}
      />
      <PageHeader
        title="Titles and ranks"
        description={
          <>
            Catch mice to earn{' '}
            <a
              href={WISDOM_ITEM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-pink-700 underline decoration-pink-300 underline-offset-2 transition-colors hover:text-pink-800 hover:decoration-pink-500 dark:text-pink-300 dark:decoration-pink-700 dark:hover:text-pink-200"
            >
              wisdom
            </a>{' '}
            and rank up. The{' '}
            <Link
              href="/rank-up-calculator"
              className="font-medium text-pink-700 underline decoration-pink-300 underline-offset-2 transition-colors hover:text-pink-800 hover:decoration-pink-500 dark:text-pink-300 dark:decoration-pink-700 dark:hover:text-pink-200"
            >
              rank-up calculator
            </Link>{' '}
            shows how much more you need.
          </>
        }
        count={titles.length}
        countLabel="ranks"
        {...pageIcons['/titles']}
      />

      <ol className="space-y-4">
        {titles.map((title) => {
          const wisdom = WISDOM_BY_TITLE[title.id];
          const perks = PERKS_BY_TITLE[title.id] ?? [];

          return (
            <li
              key={title.id}
              id={title.id}
              className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
            >
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={titleImageUrl(title.id)}
                  alt=""
                  width={40}
                  height={40}
                  loading="lazy"
                  className="size-10 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{title.name}</h2>
                  {wisdom !== undefined && (
                    <div className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                      {wisdom.toLocaleString('en-US')} wisdom
                    </div>
                  )}
                </div>
              </div>

              {adventureRanks.has(title.id) && (
                <div className="mt-3 text-sm">
                  <Link className="source-link" href={'/items/type/adventure#' + title.id}>
                    {title.name} adventures
                  </Link>
                </div>
              )}
              {perks.length > 0 && (
                <ul className="mt-4 list-disc space-y-2 pl-4 text-sm text-zinc-600 dark:text-zinc-300">
                  {perks.map((perk) => (
                    <li key={perk}>{perk}</li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
