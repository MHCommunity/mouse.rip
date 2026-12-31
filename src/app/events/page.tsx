import { CalendarDaysIcon } from '@heroicons/react/20/solid';
import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { CollectionJsonLd } from '@/components/json-ld';
import { PageHeader } from '@/components/page-header';
import { pageIcons } from '@/components/page-icons';
import { SectionHeading } from '@/components/section-heading';
import { ToolCard } from '@/components/tool-card';
import styles from '@/components/field-guide/directory.module.css';
import { eventAreaImageUrl } from '@/lib/event-locations';
import { EVENTS, eventPath, eventStatus, isEventRunning, sortEvents, type GameEvent } from '@/lib/event-records';
import { eventAreas, eventItems, eventMice } from '@/lib/events';
import { mouseImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';
import { formatCount } from '@/utils';

import { PlacePill } from './event-parts';

const description = 'MouseHunt events by the month they usually run, with their areas, mice, items, and past years.';

export const metadata = pageMetadata({
  title: 'MouseHunt events',
  path: '/events',
  description,
  image: ogCard({ title: 'Events', accent: 'green' }),
});

/** The picture on an event's card: its first area, else its first mouse. */
function eventImage(event: GameEvent): string | undefined {
  const area = event.areas[0];
  if (area) return eventAreaImageUrl(area);
  const mouse = eventMice(event)[0];
  return mouse && mouseImageUrl(mouse.type);
}

/** "Usually in March. 31 mice and 71 items." */
function eventSummary(event: GameEvent): string {
  const mice = eventMice(event).length;
  const items = eventItems(event).reduce((sum, group) => sum + group.items.length, 0);
  const counts = [mice > 0 && formatCount(mice, 'mouse', 'mice'), items > 0 && formatCount(items, 'item')].filter(
    (part): part is string => Boolean(part),
  );
  return [eventStatus(event), counts.length > 0 && counts.join(' and ')].filter(Boolean).join('. ') + '.';
}

function EventCards({ events }: { events: GameEvent[] }) {
  return (
    <ul className={styles.grid}>
      {events.map((event) => (
        <li key={event.id}>
          <ToolCard
            href={eventPath(event)}
            title={event.name}
            image={eventImage(event)}
            icon={
              eventImage(event) ? undefined : (
                <CalendarDaysIcon className="size-13 shrink-0 p-2.5 text-(--muted)" aria-hidden="true" />
              )
            }
            description={eventSummary(event)}
          />
        </li>
      ))}
    </ul>
  );
}

export default function EventsPage() {
  const sorted = sortEvents(EVENTS);
  const running = sorted.filter((event) => isEventRunning(event));
  const later = sorted.filter((event) => !running.includes(event) && !event.retired);
  const retired = sorted.filter((event) => event.retired);
  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Events' }]} />
      <CollectionJsonLd
        name="MouseHunt events"
        path="/events"
        description={description}
        entries={sorted.map((event) => ({ name: event.name, path: eventPath(event), image: eventImage(event) }))}
      />
      <PageHeader title="Events" {...pageIcons['/events']} />

      {running.length > 0 && (
        <section aria-labelledby="running-heading">
          <SectionHeading id="running-heading">Running now</SectionHeading>
          <EventCards events={running} />
          {running.some((event) => event.areas.length) && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Event areas open now">
              {running.flatMap((event) =>
                eventAreas(event).map((area) => (
                  <li key={area.id}>
                    <PlacePill
                      href={`/locations/${area.id}`}
                      name={area.name}
                      image={eventAreaImageUrl(area.environmentId)}
                    />
                  </li>
                )),
              )}
            </ul>
          )}
        </section>
      )}

      {later.length > 0 && (
        <section aria-labelledby="later-heading" className={running.length ? 'mt-10' : undefined}>
          <SectionHeading id="later-heading">Seasonal events</SectionHeading>
          <EventCards events={later} />
        </section>
      )}

      {retired.length > 0 && (
        <section aria-labelledby="retired-heading" className="mt-10">
          <SectionHeading id="retired-heading">Retired</SectionHeading>
          <EventCards events={retired} />
        </section>
      )}

      <p className="mt-10 text-sm text-(--muted)">
        Dates are from the{' '}
        <a
          href="https://mhwiki.hitgrab.com/wiki/index.php/Events"
          target="_blank"
          rel="noopener noreferrer"
          className="link-quiet"
        >
          MHWiki Events list
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        . Whether an event area is open comes from the game data, which updates weekly.
      </p>
    </>
  );
}
