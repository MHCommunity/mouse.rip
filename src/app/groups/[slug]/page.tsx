import { notFound } from 'next/navigation';
import React from 'react';

import { MapPinIcon } from '@heroicons/react/20/solid';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { GameImage } from '@/components/game-image';
import { CollectionJsonLd } from '@/components/json-ld';
import { Heading } from '@/components/heading';
import { MouseGrid } from '@/components/mouse-grid';
import { PowerTypeName } from '@/components/power-type';
import { Link } from '@/components/site-link';

import { getAllMiceGroups, getMiceForGroup, getMiceGroupBySlug, mouseSlug } from '@/lib/game-data';
import { ogCard, pageMetadata, notFoundMetadata } from '@/seo';
import { cleanDescription, formatCount, truncateAtWord } from '@/utils';
import { locationWithAvailability, eventAreaImageUrl } from '@/lib/event-locations';
import { eventPath, eventsForMouse, type GameEvent } from '@/lib/event-records';
import { locationImageUrl, mouseGroupImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { POWER_TYPE_CHIP, powerTypeLabel } from '@/lib/power-types';
import { SectionHeading } from '@/components/section-heading';
import { evenlyHitMice, groupLocations, groupWeaknesses } from './where-to-hunt';

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllMiceGroups().map((group) => ({ slug: group.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const group = getMiceGroupBySlug(slug);
  if (!group) return notFoundMetadata();

  return pageMetadata({
    title: `${group.name}: MouseHunt Mouse Group`,
    description:
      truncateAtWord(cleanDescription(group.description), 158) ||
      `Every mouse in the ${group.name} group in MouseHunt.`,
    path: `/groups/${slug}`,
    image: ogCard({
      title: group.name,
      subtitle: formatCount(group.mouse_ids.length, 'mouse', 'mice'),
      banner: mouseGroupImageUrl(group.id, 'jpg'),
      accent: 'emerald',
    }),
  });
}

export default async function GroupPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const group = getMiceGroupBySlug(slug);
  if (!group) notFound();

  const mice = getMiceForGroup(group);
  // Groups like the Gauntlet or the seasons split into subgroups; show each under its own heading, in game order.
  const sections: { name: string; mice: typeof mice; event?: GameEvent }[] = [];
  for (const mouse of mice) {
    const name = mouse.subgroup || group.name;
    const section = sections.find((entry) => entry.name === name);
    if (section) section.mice.push(mouse);
    // The Event Mice subgroups each have an event page.
    else
      sections.push({
        name,
        mice: [mouse],
        event: eventsForMouse(mouse)[0],
      });
  }
  const { locations, unlisted } = groupLocations(mice);
  const weaknesses = groupWeaknesses(mice);
  const even = evenlyHitMice(mice);
  // The minlucks list finds a group's mice by its name, and Mouse rankings filters to it by name.
  const minlucksFor = (power?: string) =>
    `/minlucks?${new URLSearchParams({ group: group.name, ...(power && { power }) }).toString()}`;

  return (
    <div>
      <CollectionJsonLd
        name={group.name}
        description={group.description ? cleanDescription(group.description) : undefined}
        path={`/groups/${slug}`}
        image={group.banner ? mouseGroupImageUrl(group.id, 'jpg') : undefined}
        entries={mice.map((mouse) => {
          const mouseUrlSlug = mouseSlug(mouse.type);
          return {
            name: mouse.name,
            path: `/mice/${mouseUrlSlug}`,
            image: mouse.images ? mouseImageUrl(mouseUrlSlug) : undefined,
          };
        })}
      />
      {/* The group index lives on /mice ("Browse by group") — /groups only redirects there. */}
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Mice', href: '/mice' }, { name: group.name }]} />

      {group.banner && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={mouseGroupImageUrl(group.id)}
          alt=""
          className="mb-6 h-40 w-full rounded-2xl object-cover ring-1 ring-zinc-950/5 dark:ring-white/10"
        />
      )}

      <Heading>{group.name}</Heading>
      {group.description && (
        <p className="mt-4 max-w-2xl text-base/7 text-pretty text-zinc-600 dark:text-zinc-300">
          {cleanDescription(group.description)}
        </p>
      )}

      {(locations.length > 0 || weaknesses.length > 0 || even > 0) && (
        <section aria-labelledby="where-heading" className="mt-10">
          <SectionHeading id="where-heading">Where to hunt</SectionHeading>
          <div className="mt-3 space-y-5 rounded-2xl border border-(--line) bg-(--panel) p-4 sm:px-5">
            {locations.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-(--muted)">Locations</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {locations.map((location) => {
                    const count = (
                      <span className="text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                        {formatCount(location.mice, 'mouse', 'mice')}
                      </span>
                    );
                    return (
                      <li key={location.name}>
                        {location.id ? (
                          <Link href={`/locations/${location.id}`} className="pill-link">
                            <GameImage
                              src={locationImageUrl(location.id)}
                              width={20}
                              height={20}
                              className="size-5 shrink-0 rounded-sm object-cover"
                              fallback={<MapPinIcon className="size-5 shrink-0 text-(--muted)" aria-hidden="true" />}
                            />
                            {location.name}
                            {count}
                          </Link>
                        ) : location.eventArea ? (
                          <Link href={`/locations/${location.eventArea.id}`} className="pill-link">
                            <GameImage
                              src={eventAreaImageUrl(location.eventArea.environmentId)}
                              width={20}
                              height={20}
                              className="size-5 shrink-0 rounded-sm object-cover"
                              fallback={<MapPinIcon className="size-5 shrink-0 text-(--muted)" aria-hidden="true" />}
                            />
                            {locationWithAvailability(location.name)}
                            {count}
                          </Link>
                        ) : (
                          <span className="pill text-zinc-700 dark:text-zinc-300">
                            {locationWithAvailability(location.name)}
                            {count}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {unlisted > 0 && (
                  <p className="mt-2 text-sm text-(--muted)">
                    {unlisted === 1
                      ? '1 other mouse isn’t'
                      : `${formatCount(unlisted, 'other mouse', 'other mice')} aren’t`}{' '}
                    listed at any location.
                  </p>
                )}
              </div>
            )}
            {(weaknesses.length > 0 || even > 0) && (
              <div>
                <h3 className="text-sm font-semibold text-(--muted)">Weak to</h3>
                {weaknesses.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {weaknesses.map(({ type, mice: count }) => (
                      <li key={type}>
                        <Link
                          href={minlucksFor(type)}
                          title={`Minlucks with ${powerTypeLabel(type)} for ${group.name}`}
                          className={`inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium transition hover:ring-2 hover:ring-pink-400 ${POWER_TYPE_CHIP[type] ?? ''}`}
                        >
                          <PowerTypeName type={type} size={20} />
                          <span className="tabular-nums">{formatCount(count, 'mouse', 'mice')}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {even > 0 && (
                  <p className="mt-2 text-sm text-(--muted)">
                    Every power type works the same on {formatCount(even, 'mouse', 'mice')}.
                  </p>
                )}
              </div>
            )}
            <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link href={minlucksFor()} className="source-link">
                Minlucks for these mice
              </Link>
              <Link
                href={`/mice/rankings?${new URLSearchParams({ group: group.name }).toString()}`}
                className="source-link"
              >
                Rank them by points, gold, or wisdom
              </Link>
            </p>
          </div>
        </section>
      )}

      <SectionHeading className="mt-10">
        {mice.length} {mice.length === 1 ? 'mouse' : 'mice'}
      </SectionHeading>
      {sections.length > 1 ? (
        sections.map((section) => (
          <section key={section.name} className="mt-6">
            <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              {section.event ? (
                <Link href={eventPath(section.event)} className="source-link">
                  {section.name}
                </Link>
              ) : (
                section.name
              )}{' '}
              <span className="font-normal text-zinc-500 dark:text-zinc-400">{section.mice.length}</span>
            </h3>
            <div className="mt-3">
              <MouseGrid mice={section.mice} showSubgroup={false} />
            </div>
          </section>
        ))
      ) : (
        <div className="mt-4">
          <MouseGrid mice={mice} />
        </div>
      )}
    </div>
  );
}
