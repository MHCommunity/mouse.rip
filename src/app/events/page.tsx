import { CalendarDaysIcon } from '@heroicons/react/20/solid';
import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { CollectionJsonLd } from '@/components/json-ld';
import { PageHeader } from '@/components/page-header';
import { pageIcons } from '@/components/page-icons';
import { ToolCard } from '@/components/tool-card';
import styles from '@/components/field-guide/directory.module.css';
import { eventAreaImageUrl } from '@/lib/event-locations';
import { directoryEvents, eventPath, eventStatus, type GameEvent } from '@/lib/event-records';
import { eventMice } from '@/lib/events';
import { mouseImageUrl } from '@/lib/image-urls';
import { ogCard, pageMetadata } from '@/seo';

const description = 'Current and seasonal MouseHunt events, dates, areas, mice, and items.';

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

export default function EventsPage() {
  const events = directoryEvents().map((event) => ({
    name: event.name,
    path: eventPath(event),
    image: eventImage(event),
    status: eventStatus(event),
  }));
  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Events' }]} />
      <CollectionJsonLd name="MouseHunt events" path="/events" description={description} entries={events} />
      <PageHeader title="Events" {...pageIcons['/events']} />
      <ul className={styles.grid}>
        {events.map(({ name, path, image, status }) => (
          <li key={path}>
            <ToolCard
              href={path}
              title={name}
              headingLevel={2}
              image={image}
              icon={
                image ? undefined : (
                  <CalendarDaysIcon className="size-13 shrink-0 p-2.5 text-(--muted)" aria-hidden="true" />
                )
              }
              description={status}
            />
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-(--muted)">
        Dates from the{' '}
        <a
          href="https://mhwiki.hitgrab.com/wiki/index.php/Events"
          target="_blank"
          rel="noopener noreferrer"
          className="link-quiet"
        >
          MHWiki Events list
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        . Area status updates weekly.
      </p>
    </>
  );
}
