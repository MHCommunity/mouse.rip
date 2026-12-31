import { notFound } from 'next/navigation';
import React from 'react';

import { AdventureLinks } from '@/components/adventure-book';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { SectionLinks } from '@/components/field-guide/section-links';
import styles from '@/components/field-guide/directory.module.css';
import { GameImage } from '@/components/game-image';
import { CollectionJsonLd } from '@/components/json-ld';
import { MouseGrid } from '@/components/mouse-grid';
import { PageHeader } from '@/components/page-header';
import { pageIcons } from '@/components/page-icons';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import { ToolCard } from '@/components/tool-card';
import { wikiUrl } from '@/components/external-refs';
import { GuideMentions } from '@/app/mice/[slug]/mouse-extras';
import { eventAreaImageUrl } from '@/lib/event-locations';
import {
  EVENTS,
  articleFor,
  eventPath,
  eventSlug,
  eventStatus,
  getEvent,
  getEventBySlug,
  isEventRunning,
  yearDates,
} from '@/lib/event-records';
import {
  eventAdventures,
  eventAreas,
  eventGuides,
  eventItems,
  eventLocations,
  eventMaps,
  eventMice,
  eventMiceByPlace,
  eventPastItems,
  eventShops,
} from '@/lib/events';
import { itemSlug, mouseSlug } from '@/lib/game-data';
import { itemImageUrl, locationImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { pastSourceLabel } from '@/lib/past-sources';
import { notFoundMetadata, ogCard, pageMetadata } from '@/seo';
import { formatCount, truncateAtWord } from '@/utils';

import { PlaceMice, PlacePill } from '../event-parts';

export const dynamicParams = false;

export function generateStaticParams() {
  return EVENTS.map((event) => ({ id: eventSlug(event.id) }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = getEventBySlug(id);
  if (!event) return notFoundMetadata();
  const mice = eventMice(event).length;
  return pageMetadata({
    title: `${event.name}: MouseHunt event`,
    description: truncateAtWord(event.description, 158),
    path: eventPath(event),
    image: ogCard({
      title: event.name,
      subtitle: mice ? formatCount(mice, 'mouse', 'mice') : undefined,
      ...(event.areas[0] && { image: eventAreaImageUrl(event.areas[0]) }),
      accent: 'green',
    }),
  });
}

/** Item types with more than this many items start folded, so the Spring Egg Hunt's eggs don't bury the rest. */
const FOLD_AT = 40;

const externalLink = { target: '_blank', rel: 'noopener noreferrer' } as const;

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = getEventBySlug(id);
  if (!event) notFound();

  const mice = eventMice(event);
  const areas = eventAreas(event);
  const locations = eventLocations(event);
  const { places, unlisted } = eventMiceByPlace(event);
  const items = eventItems(event);
  const itemTotal = items.reduce((sum, group) => sum + group.items.length, 0);
  const pastItems = eventPastItems(event);
  const shops = eventShops(event);
  const maps = eventMaps(event);
  const adventures = eventAdventures(event);
  const guides = eventGuides(event);
  const parents = (event.partOf ?? []).flatMap((other) => getEvent(other) ?? []);
  const running = isEventRunning(event);

  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Events', href: '/events' }, { name: event.name }]} />
      <CollectionJsonLd
        name={`${event.name} mice`}
        description={event.description}
        path={eventPath(event)}
        entries={mice.map((mouse) => ({
          name: mouse.name,
          path: `/mice/${mouseSlug(mouse.type)}`,
          image: mouseImageUrl(mouse.type),
        }))}
      />
      <PageHeader title={event.name} {...pageIcons['/events']} description={event.description} />

      <p className="text-sm font-medium">
        <span className={running ? 'text-emerald-700 dark:text-emerald-300' : 'text-(--muted)'}>
          {eventStatus(event)}.
        </span>
        {parents.length > 0 && (
          <span className="text-(--muted)">
            {' '}
            Runs during{' '}
            {parents.map((parent, index) => (
              <React.Fragment key={parent.id}>
                {index > 0 && ' and '}
                {articleFor(parent)}
                <Link href={eventPath(parent)} className="source-link">
                  {parent.name}
                </Link>
              </React.Fragment>
            ))}
            .
          </span>
        )}
      </p>

      {event.links && event.links.length > 0 && (
        <ul className="mt-10 space-y-1 text-sm/6">
          {event.links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="source-link">
                {link.name}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <SectionLinks
        sections={[
          areas.length > 0 && ['areas', 'Areas'],
          mice.length > 0 && ['mice', formatCount(mice.length, 'mouse', 'mice')],
          itemTotal > 0 && ['items', formatCount(itemTotal, 'item')],
          pastItems.length > 0 && ['past-items', 'Limited edition items by year'],
          shops.length > 0 && ['shops', shops.length === 1 ? 'Shop' : 'Shops'],
          adventures.length > 0 && ['adventures', 'Adventures'],
          maps.length > 0 && ['maps', 'Treasure maps'],
          event.years.length > 0 && ['years', 'Past years'],
          guides.length > 0 && ['guides', 'Mentioned in guides'],
        ]}
      />

      {areas.length > 0 && (
        <section className="mt-10" aria-labelledby="areas">
          <SectionHeading id="areas">Areas</SectionHeading>
          <ul className={styles.grid}>
            {areas.map((area) => (
              <li key={area.id}>
                <ToolCard
                  href={`/locations/${area.id}`}
                  title={area.name}
                  image={eventAreaImageUrl(area.environmentId)}
                  description={`${area.titleName} rank. ${area.open ? 'Open now.' : 'Closed at the last game data update.'}`}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {locations.length > 0 && (
        <section className="mt-10" aria-labelledby="locations">
          <SectionHeading id="locations">Where it runs</SectionHeading>
          <ul className="mt-4 flex flex-wrap gap-2">
            {locations.map((location) => (
              <li key={location.id}>
                <PlacePill
                  href={`/locations/${location.id}`}
                  name={location.name}
                  image={locationImageUrl(location.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {mice.length > 0 && (
        <section className="mt-10" aria-labelledby="mice">
          <SectionHeading id="mice">{formatCount(mice.length, 'mouse', 'mice')}</SectionHeading>
          {places.length > 0 && (
            <div className="mt-4 space-y-4">
              {places.map((place) => (
                <PlaceMice key={place.name} place={place} />
              ))}
            </div>
          )}
          {unlisted.length > 0 && (
            <div className="mt-6">
              {places.length > 0 && (
                <h3 className="mb-3 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                  Not listed at any location
                </h3>
              )}
              <MouseGrid mice={unlisted} showSubgroup={false} />
            </div>
          )}
        </section>
      )}

      {itemTotal > 0 && (
        <section className="mt-10" aria-labelledby="items">
          <SectionHeading id="items">{formatCount(itemTotal, 'item')}</SectionHeading>
          <div className="mt-4 space-y-5">
            {items.map((group) => {
              const pills = (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {group.items.map((item) => {
                    const slug = itemSlug(item.type);
                    return (
                      <li key={item.id}>
                        <Link href={`/items/${slug}`} className="pill-link">
                          <GameImage
                            src={itemImageUrl(slug)}
                            width={24}
                            height={24}
                            className="size-6 shrink-0 rounded"
                          />
                          {item.name}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              );
              const title = (
                <>
                  {group.label}{' '}
                  <span className="font-normal text-zinc-500 tabular-nums dark:text-zinc-400">
                    {group.items.length}
                  </span>
                </>
              );
              return group.items.length > FOLD_AT ? (
                <details key={group.classification}>
                  <summary className="cursor-pointer text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                    {title}
                  </summary>
                  {pills}
                </details>
              ) : (
                <div key={group.classification}>
                  <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{title}</h3>
                  {pills}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {pastItems.length > 0 && (
        <section className="mt-10" aria-labelledby="past-items">
          <SectionHeading id="past-items">Limited edition items by year</SectionHeading>
          <div className="mt-4 space-y-5">
            {pastItems.map((entry) => (
              <details key={entry.year ?? 'unknown'}>
                <summary className="cursor-pointer text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                  {entry.year ?? 'Year not recorded'}
                </summary>
                <ul className="mt-2 space-y-2 text-sm/6">
                  {entry.sources.map((record) => (
                    <li key={record.items[0].type}>
                      {record.items.map((item, index) => (
                        <React.Fragment key={item.type}>
                          {index > 0 && ', '}
                          <Link href={`/items/${itemSlug(item.type)}`} className="source-link">
                            {item.name}
                          </Link>
                        </React.Fragment>
                      ))}
                      <span className="text-(--muted)">
                        : {record.hint}
                        {record.source && (
                          <>
                            {' '}
                            <a href={record.source} {...externalLink} className="link-quiet">
                              {pastSourceLabel(record.source)}
                              <span className="sr-only"> (opens in a new tab)</span>
                            </a>
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </section>
      )}

      {shops.length > 0 && (
        <section className="mt-10" aria-labelledby="shops">
          <SectionHeading id="shops">{shops.length === 1 ? 'Shop' : 'Shops'}</SectionHeading>
          <details open={shops.length <= 8}>
            <summary className="mt-3 cursor-pointer text-sm font-medium">View {shops.length} shops</summary>
            <ul className="mt-3 space-y-1 text-sm/6">
              {shops.map((shop) => (
                <li key={shop.id}>
                  {shop.href ? (
                    <Link href={shop.href} className="source-link">
                      {shop.name}
                    </Link>
                  ) : (
                    shop.name
                  )}{' '}
                  <span className="text-(--muted)">({formatCount(shop.items, 'item')} for sale)</span>
                </li>
              ))}
            </ul>
          </details>{' '}
        </section>
      )}

      {adventures.length > 0 && (
        <section className="mt-10">
          <SectionHeading id="adventures">Adventures</SectionHeading>
          <AdventureLinks entries={adventures} showRank />
        </section>
      )}

      {maps.length > 0 && (
        <section className="mt-10" aria-labelledby="maps">
          <SectionHeading id="maps">Treasure maps</SectionHeading>
          <details open={maps.length <= 8}>
            <summary className="mt-3 cursor-pointer text-sm font-medium">View {maps.length} maps</summary>
            <ul className="mt-3 space-y-1 text-sm/6">
              {maps.map((map) => (
                <li key={map.name}>
                  {map.name}{' '}
                  <span className="text-(--muted)">
                    ({formatCount(map.mice, 'event mouse', 'event mice')}
                    {map.retired && ', retired'})
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-(--muted)">
              From MHCT’s map records. A mouse counts when MHCT has seen it on the map.
            </p>
          </details>{' '}
        </section>
      )}

      {event.years.length > 0 && (
        <section className="mt-10" aria-labelledby="years">
          <SectionHeading id="years">Past years</SectionHeading>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-(--line) bg-(--panel)">
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                    Year
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                    Name
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                    Dates
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {event.years.map((year, index) => (
                  <tr key={`${year.year}-${index}`} className="align-top">
                    <td className="px-3 py-2 tabular-nums sm:px-4">{year.year}</td>
                    <td className="px-3 py-2 sm:px-4">
                      {year.wiki ? (
                        <a href={wikiUrl(year.wiki)} {...externalLink} className="link-quiet">
                          {year.name}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        year.name
                      )}
                    </td>
                    <td className="px-3 py-2 text-zinc-600 sm:px-4 dark:text-zinc-300">
                      {yearDates(year) ?? 'Unknown'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm text-(--muted)">
            From the{' '}
            <a href={wikiUrl('Events')} {...externalLink} className="link-quiet">
              MHWiki Events list
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            .
          </p>
        </section>
      )}

      {guides.length > 0 && (
        <div className="mt-10">
          <GuideMentions mentions={guides} />
        </div>
      )}

      <p className="mt-10 text-sm">
        <a href={wikiUrl(event.wiki)} {...externalLink} className="pill-external">
          MHWiki
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </>
  );
}
