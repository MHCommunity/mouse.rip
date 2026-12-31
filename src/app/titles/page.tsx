import { HEADLINE_PANEL } from '@/components/panel';
import React from 'react';

import { adventures } from '@/lib/adventures';
import { getAllGameItems } from '@/lib/game-data';
import { Link } from '@/components/site-link';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';

import { getTitles } from '@/lib/site-data';
import { ogCard, pageMetadata } from '@/seo';
import { titleImageUrl } from '@/lib/image-urls';
import { WISDOM_BY_TITLE, WISDOM_ITEM_URL } from '@/lib/titles';
import { LOCATION_COUNT, rankUnlocks, type RankLocation } from '@/lib/location-access';

export const metadata = pageMetadata({
  title: 'MouseHunt titles and ranks',
  description: 'Check how much wisdom each MouseHunt rank requires and what it unlocks, from Novice to Fabled.',
  path: '/titles',
  image: ogCard({ title: 'Titles and ranks', icon: 'trophy', accent: 'amber' }),
});

const rankSections = new Map([
  ['baron_baroness', 'baron'],
  ['count_countess', 'count'],
  ['duke_dutchess', 'duke'],
  ['grand_duke', 'grand-duke'],
  ['archduke_archduchess', 'archduke'],
  ['viceroy', 'bountiful-beanstalk-viceroy'],
]);

const linkClass =
  'underline decoration-zinc-300 underline-offset-2 hover:text-zinc-900 dark:decoration-zinc-600 dark:hover:text-zinc-200';

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' });

/** "the Windmill, the King's Arms, and the Tournament Hall", each name a link to its location page. */
function LocationList({ locations }: { locations: RankLocation[] }) {
  let index = 0;
  return listFormat.formatToParts(locations.map((location) => location.name)).map((part, i) => {
    if (part.type === 'literal') return <React.Fragment key={i}>{part.value}</React.Fragment>;
    const location = locations[index++];
    // The game's article, such as "the" in "the Meadow", stays outside the link.
    const lead = location.article.endsWith(location.name) ? location.article.slice(0, -location.name.length) : '';
    return (
      <React.Fragment key={i}>
        {lead}
        <Link href={`/locations/${location.id}`} className={linkClass}>
          {location.name}
        </Link>
      </React.Fragment>
    );
  });
}

export default function TitlesPage() {
  const titles = getTitles();
  const unlocks = new Map(rankUnlocks().map((entry) => [entry.rank.id, entry]));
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
            to rank up.{' '}
            <Link
              href="/rank-up-calculator"
              className="font-medium text-pink-700 underline decoration-pink-300 underline-offset-2 transition-colors hover:text-pink-800 hover:decoration-pink-500 dark:text-pink-300 dark:decoration-pink-700 dark:hover:text-pink-200"
            >
              Rank-up calculator
            </Link>
          </>
        }
        {...pageIcons['/titles']}
      />

      <ol className="space-y-4">
        {titles.map((title) => {
          const wisdom = WISDOM_BY_TITLE[title.id];
          const unlock = unlocks.get(title.id);
          const section = rankSections.get(title.id);

          return (
            <li key={title.id} id={title.id} className={`p-5 ${HEADLINE_PANEL}`}>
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

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {adventureRanks.has(title.id) && (
                  <Link className="source-link" href={'/items/type/adventure#' + title.id}>
                    {title.name} adventures
                  </Link>
                )}
                {section && (
                  <Link className="source-link" href={'/guides/rank-progression#' + section}>
                    Progression guide<span className="sr-only"> for {title.name}</span>
                  </Link>
                )}
              </div>
              {unlock && (
                <ul className="mt-4 list-disc space-y-2 pl-4 text-sm text-zinc-600 dark:text-zinc-300">
                  <li>
                    {unlock.open === LOCATION_COUNT
                      ? `All ${LOCATION_COUNT} locations`
                      : `${unlock.open} of ${LOCATION_COUNT} locations`}
                  </li>
                  {unlock.locations.length > 0 && (
                    <li>
                      Hunt in <LocationList locations={unlock.locations} />
                    </li>
                  )}
                  {unlock.perks.map((perk) => (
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
