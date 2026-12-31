import { HEADLINE_PANEL } from '@/components/panel';
import { notFound } from 'next/navigation';
import React from 'react';

import { AdventureLinks } from '@/components/adventure-book';
import { adventures } from '@/lib/adventures';
import { LibraryResearch } from '@/components/research-assignments';
import { LibraryTasks, LocationMapGroups } from '@/components/upstream-facts';
import { mapGroupsForLocation } from '@/lib/upstream-data';
import { SectionLinks } from '@/components/field-guide/section-links';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { CollectionJsonLd } from '@/components/json-ld';
import { ExternalRefs } from '@/components/external-refs';
import { Heading } from '@/components/heading';
import { ItemList } from '@/components/item-list';
import { Link } from '@/components/site-link';
import { MapPinIcon } from '@heroicons/react/20/solid';

import { getLocation, getLocations, getTrapEffects } from '@/lib/site-data';
import { localResourcesFor } from '@/lib/location-details';
import { essentialsGuideResource, locationRank, travelItems } from '@/lib/location-access';
import { getAllGameItems, getCatchRateData, getItemsForEnvironment, getLocationLoot, itemSlug } from '@/lib/game-data';
import { ogCard, pageMetadata, notFoundMetadata } from '@/seo';
import { cleanDescription, formatCount } from '@/utils';
import {
  itemImageUrl,
  locationHeaderImageUrl,
  locationImageUrl,
  locationMapImageUrl,
  mouseImageUrl,
} from '@/lib/image-urls';
import { SectionHeading } from '@/components/section-heading';
import { ClampedText } from '@/components/clamped-text';
import { GameImage } from '@/components/game-image';

import { HuntOverview, LocationShop, shopCount } from './hunt-overview';
import { LocationArt, LocationMapArt } from './location-art';
import { LocationMice, getLocationMiceByCheese } from './location-mice';
import { LocationLoot } from './location-loot';
import { CheeseSources } from './cheese-sources';
import { cheeseWays } from '@/lib/cheese-sources';
import { LocationTimerPanel, TimersProvider } from '@/components/timers';
import { TIMER_LOCATION_NAMES } from '@/lib/timer-locations';
import { toolArt } from '@/components/field-guide/tools';
import { ToolCard } from '@/components/tool-card';
import { TrapEffectName } from '@/components/trap-effect-name';
import { GettingHere } from './getting-here';
import { GuideMentions } from '@/app/mice/[slug]/mouse-extras';
import { guideMentions } from '@/lib/guide-mentions';
import { EVENT_AREAS, eventAreaImageUrl, getEventArea } from '@/lib/event-locations';
import { eventForArea, eventPath } from '@/lib/event-records';
import { eventAreaMice } from '@/lib/events';
import { EventAreaNote } from '@/app/events/event-area-note';
import type { Environment } from '@/types';

export const dynamicParams = false;

/**
 * A location in the regions list, or an event area (which isn't in that list), as the template reads it. An event
 * area's mice come from the game's list under its own name, which differs for Ronza's.
 */
function loadLocation(id: string) {
  const area = getEventArea(id);
  if (!area) {
    const location = getLocation(id);
    return location && { location, area, miceByCheese: getLocationMiceByCheese };
  }
  const location: Environment = {
    id: area.id,
    environmentId: area.environmentId,
    name: area.name,
    description: area.description,
    title: area.title,
  };
  return { location, area, miceByCheese: () => eventAreaMice(area) };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const loaded = loadLocation(resolvedParams.id);

  if (!loaded) {
    return notFoundMetadata();
  }

  const { location, area, miceByCheese } = loaded;
  const name = location.name ?? 'Location';
  const mice = miceByCheese(name).total;
  const drops = getLocationLoot(name).length;
  const description = mice
    ? [
        `Compare cheese and minlucks for ${formatCount(mice, 'mouse', 'mice')} in ${name}.`,
        drops
          ? `Check ${formatCount(drops, 'recorded drop')} and estimate catch rates for your trap.`
          : 'Estimate catch rates for your trap.',
      ].join(' ')
    : `Find hunting tools and guides for ${name} in MouseHunt.`;
  return pageMetadata({
    title: mice ? `${name}: mice, cheese, and minlucks` : `${name}: MouseHunt location`,
    description: area ? `${name} is an event area. ${description}` : description,
    path: `/locations/${resolvedParams.id}`,
    image: location.name
      ? ogCard({
          title: location.name,
          // The header art is the biggest picture the game has of a location; its square one is 54px.
          ...(location.headerImage
            ? { banner: locationHeaderImageUrl(location.environmentId ?? location.id) }
            : { image: area ? eventAreaImageUrl(area.environmentId) : locationImageUrl(location.id) }),
          accent: 'emerald',
        })
      : undefined,
  });
}

export function generateStaticParams() {
  const locations = getLocations();
  if (!locations) {
    return [];
  }

  type Environment = { id: string };

  const paths = locations.map((region: { locations: Environment[] }) => {
    return region.locations.map((environment: Environment) => {
      return {
        id: environment.id,
      };
    });
  });

  return [...paths.flat(), ...EVENT_AREAS.map((area) => ({ id: area.id }))];
}

const linkClass =
  'underline decoration-zinc-300 underline-offset-2 hover:text-zinc-900 dark:decoration-zinc-600 dark:hover:text-zinc-200';

/** The sidebar region (Gnawnia, Rift Plane…) a location is listed under. */
function regionFor(locationId: string) {
  return getLocations().find((region) => region.locations.some((location) => location.id === locationId));
}

/** Shares one timer fetch between the timer panel and the mice list's live stage. */
function WithTimers({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  return enabled ? <TimersProvider>{children}</TimersProvider> : <>{children}</>;
}

export default async function Location({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const loaded = loadLocation(resolvedParams.id);

  if (!loaded) {
    notFound();
  }

  const { location, area: eventArea, miceByCheese } = loaded;
  const name = location.name ?? 'Location';
  const icon = eventArea ? eventAreaImageUrl(eventArea.environmentId) : locationImageUrl(location.id);
  const areaEvent = eventArea && eventForArea(eventArea.environmentId);
  const regionEntry = regionFor(resolvedParams.id);
  const region = regionEntry?.name;
  const description = location.description ? cleanDescription(location.description) : undefined;
  // Only rotating locations have a timer; the rest never fetch one.
  const rotating = Boolean(location.name && TIMER_LOCATION_NAMES.includes(location.name));

  const { groups: cheeseGroups, total: miceTotal } = location.name
    ? miceByCheese(location.name)
    : { groups: [], total: 0 };
  const trapEffects = location.name
    ? (getTrapEffects().find((entry) => entry.location === location.name)?.effects ?? [])
    : [];
  const environmentKey = location.environmentId ?? location.id;
  const mapImage = locationMapImageUrl(resolvedParams.id);
  // The catch rate tools know locations by the game's id; match this page to one by name.
  const catchRateLocation = getCatchRateData().locations.find((entry) => entry.name === location.name)?.id;
  const localAdventures = adventures(getAllGameItems()).filter(
    (entry) => !entry.archived && entry.places.some((area) => area.slug === resolvedParams.id),
  );
  const locationItems = getItemsForEnvironment(environmentKey).filter(
    (item) => !localAdventures.some((entry) => entry.item.type === item.type),
  );

  const { localTool, localResources: writtenHere } = localResourcesFor(resolvedParams.id, Boolean(catchRateLocation));
  const guideSection = essentialsGuideResource(resolvedParams.id);
  const localResources = guideSection ? [guideSection, ...writtenHere] : writtenHere;
  const rank = eventArea ? { id: eventArea.title, name: eventArea.titleName } : locationRank(resolvedParams.id);
  const travel = travelItems(environmentKey, getAllGameItems());
  const loot = location.name ? getLocationLoot(location.name) : [];
  // A guide already under "Local guides and tools" isn't listed again.
  const mentions = guideMentions('locations', resolvedParams.id).filter(
    ({ guide }) => !localResources.some((resource) => resource.url === guide.href),
  );

  return (
    <WithTimers enabled={rotating}>
      <CollectionJsonLd
        name={`${name} mice`}
        description={description}
        path={`/locations/${resolvedParams.id}`}
        image={icon}
        entries={cheeseGroups.flatMap((group) =>
          group.mice.map(({ mouse, slug }) => ({
            name: mouse.name,
            path: `/mice/${slug}`,
            image: mouse.images ? mouseImageUrl(slug) : undefined,
          })),
        )}
      />
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          ...(areaEvent
            ? [
                { name: 'Events', href: '/events' },
                { name: areaEvent.name, href: eventPath(areaEvent) },
              ]
            : [{ name: 'Locations', href: '/locations' }]),
          ...(regionEntry && region !== name ? [{ name: regionEntry.name, href: `/regions/${regionEntry.id}` }] : []),
          { name },
        ]}
      />

      <header className={mapImage ? 'grid items-center gap-5 lg:grid-cols-2 lg:gap-10' : ''}>
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <GameImage
            src={icon}
            alt=""
            width={54}
            height={54}
            loading="eager"
            className="size-11 shrink-0 rounded-lg ring-1 ring-(--brass) sm:size-[54px]"
          />
          <Heading>{name}</Heading>
        </div>
        {mapImage ? (
          <LocationMapArt
            src={mapImage}
            alt={`${name} on the MouseHunt travel map`}
            className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
          />
        ) : (
          location.headerImage && (
            <LocationArt src={locationHeaderImageUrl(environmentKey)} className="mt-5 max-w-2xl" />
          )
        )}
        {description && (
          <ClampedText className={mapImage ? 'max-w-prose' : 'mt-4 max-w-prose'}>{description}</ClampedText>
        )}
      </header>

      {/* The rest of the region, a click away: what the old sidebar's region list was for. */}
      {regionEntry && regionEntry.locations.length > 1 && (
        <nav aria-label={`Other locations in ${regionEntry.name}`} className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm text-(--muted)">
            Also in{' '}
            <Link href={`/regions/${regionEntry.id}`} className="source-link">
              {regionEntry.name}
            </Link>
          </span>
          {regionEntry.locations
            .filter((other) => other.id !== resolvedParams.id)
            .map((other) => (
              <Link key={other.id} href={`/locations/${other.id}`} className="pill-link">
                <GameImage
                  src={locationImageUrl(other.id)}
                  width={20}
                  height={20}
                  className="size-5 shrink-0 rounded-sm object-cover"
                  fallback={<MapPinIcon className="size-5 shrink-0 text-(--muted)" aria-hidden="true" />}
                />
                {other.name}
              </Link>
            ))}
        </nav>
      )}

      {eventArea && <EventAreaNote area={eventArea} />}

      {rotating && location.name && <LocationTimerPanel locationName={location.name} />}

      <GettingHere rank={rank} items={travel} />
      <HuntOverview mice={cheeseGroups.flatMap((group) => group.mice.map((row) => row.mouse))} />
      <SectionLinks
        sections={[
          Boolean(catchRateLocation) && ['plan-heading', 'Plan your hunt'],
          miceTotal > 0 && ['local-mice', formatCount(miceTotal, 'mouse', 'mice')],
          cheeseWays(
            cheeseGroups.map((group) => group.cheese),
            environmentKey,
          ).length > 0 && ['cheese-sources', 'Cheese'],
          mapGroupsForLocation(location.id).length > 0 && ['map-groups', 'Map groups'],
          loot.length > 0 && ['local-loot', formatCount(loot.length, 'drop')],
          location.id === 'crystal-library' && ['research', 'Research assignments'],
          localAdventures.length > 0 && ['adventures', 'Adventures'],
          localResources.length > 0 && ['local-guides', 'Local guides and tools'],
          shopCount(environmentKey) > 0 && ['shop', 'Shop'],
          locationItems.length > 0 && ['local-items', 'Items'],
          trapEffects.length > 0 && ['local-effects', 'Trap effects'],
          mentions.length > 0 && ['guides', 'Mentioned in guides'],
        ]}
      />
      {catchRateLocation && (
        <section className="mt-10" aria-labelledby="plan-heading">
          <SectionHeading id="plan-heading">Plan your hunt</SectionHeading>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <li>
              <ToolCard
                href={`/catch-rate-estimator?location=${catchRateLocation}`}
                title="Catch rates here"
                description={`Check your trap’s catch rate for each mouse in ${name}.`}
                image={toolArt['catch-rates']}
              />
            </li>
            <li>
              <ToolCard
                href={`/best-setup?location=${catchRateLocation}`}
                title="Best setup here"
                description={`Compare weapons and bases by expected catches in ${name}.`}
                image={toolArt['best-setup']}
              />
            </li>
            {localTool && (
              <li>
                <ToolCard
                  href={localTool.url}
                  title={localTool.name}
                  description={localTool.description}
                  image={toolArt[localTool.url.slice(1) as keyof typeof toolArt]}
                />
              </li>
            )}
          </ul>
        </section>
      )}

      {miceTotal > 0 && location.name && (
        <div id="local-mice">
          <LocationMice
            locationName={location.name}
            locationId={resolvedParams.id}
            groups={cheeseGroups}
            total={miceTotal}
          />
        </div>
      )}
      <CheeseSources cheeses={cheeseGroups.map((group) => group.cheese)} shopId={environmentKey} />
      <LocationMapGroups locationId={location.id} />

      {loot.length > 0 && (
        <div id="local-loot">
          <LocationLoot rows={loot} />
        </div>
      )}

      {location.id === 'crystal-library' && <LibraryResearch />}
      {location.id === 'crystal-library' && <LibraryTasks />}
      {localAdventures.length > 0 && (
        <section className="mt-10">
          <SectionHeading id="adventures">Adventures</SectionHeading>
          <AdventureLinks entries={localAdventures} showRank />
        </section>
      )}
      {localResources.length > 0 && (
        <section className="mt-10">
          <SectionHeading id="local-guides">Local guides and tools</SectionHeading>
          <ItemList items={localResources} headingLevel={3} compact />
        </section>
      )}

      <LocationShop id={environmentKey} />

      {locationItems.length > 0 && (
        <section className="mt-10">
          <SectionHeading id="local-items">Items for this location</SectionHeading>
          <ul className="mt-4 flex flex-wrap gap-2">
            {locationItems.map((item) => {
              const slug = itemSlug(item.type);
              return (
                <li key={item.id}>
                  <Link href={`/items/${slug}`} className="pill-link">
                    <GameImage src={itemImageUrl(slug)} width={24} height={24} className="size-6 shrink-0 rounded" />
                    {item.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {trapEffects.length > 0 && (
        <section id="local-effects" className="mt-10">
          <SectionHeading>Trap effects</SectionHeading>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            <Link href="/trap-special-effects" className={linkClass}>
              Compare effects across locations
            </Link>
          </p>
          <div className={`mt-4 overflow-hidden ${HEADLINE_PANEL}`}>
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                    Trap
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                    Effect
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {trapEffects.map((effect) => (
                  <tr key={effect.name} className="align-top">
                    <td className="px-3 py-2 sm:px-4 sm:whitespace-nowrap">
                      <TrapEffectName
                        name={effect.name}
                        items={effect.items.map((item) => ({
                          name: item.name,
                          href: `/items/${itemSlug(item.type)}`,
                          image: itemImageUrl(item.type),
                        }))}
                      />
                    </td>
                    <td className="px-3 py-2 text-zinc-600 sm:px-4 dark:text-zinc-300">{effect.effect}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {mentions.length > 0 && (
        <div className="mt-10">
          <GuideMentions mentions={mentions} />
        </div>
      )}

      {location.name && <ExternalRefs name={location.name} kind="locations" />}
    </WithTimers>
  );
}
