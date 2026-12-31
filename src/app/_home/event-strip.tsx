import { ArrowRightIcon } from '@heroicons/react/20/solid';
import Image from 'next/image';
import React from 'react';

import { Link } from '@/components/site-link';
import { eventAreaImageUrl } from '@/lib/event-locations';
import { EVENTS, currentYear, eventPath, eventStatus, isEventRunning } from '@/lib/event-records';
import { eventAreas } from '@/lib/events';

import styles from './home.module.css';

/** The events on now, with their areas. Nothing when none is: the page is built ahead of time, so as of the build. */
export function EventStrip() {
  const events = EVENTS.filter((event) => currentYear(event) || isEventRunning(event));
  if (!events.length) return null;
  return (
    <section aria-labelledby="event-heading" className={styles.event}>
      <div className={styles.sectionHead}>
        <h2 id="event-heading">Current events</h2>
        <Link href="/events">
          All events <ArrowRightIcon width={16} />
        </Link>
      </div>
      <ul className={styles.events}>
        {events.map((event) => {
          const areas = eventAreas(event);
          return (
            <li key={event.id}>
              <Link href={eventPath(event)} className={styles.eventName}>
                <strong>{event.name}</strong>
                <span>{eventStatus(event)}</span>
              </Link>
              {areas.length > 0 && (
                <ul className={styles.eventAreas} aria-label={`${event.name} areas`}>
                  {areas.map((area) => (
                    <li key={area.id}>
                      <Link href={`/locations/${area.id}`}>
                        <Image alt="" src={eventAreaImageUrl(area.environmentId)} width={32} height={32} />
                        {area.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
