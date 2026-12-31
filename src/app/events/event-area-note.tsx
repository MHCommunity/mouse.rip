import { MapPinIcon } from '@heroicons/react/20/solid';
import React from 'react';

import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { EVENT_AREAS, eventAreaImageUrl, type EventArea } from '@/lib/event-locations';
import { articleFor, eventForArea, eventPath } from '@/lib/event-records';

/** On an event area's location page: which event it opens for, whether it's open, and the event's other areas. */
export function EventAreaNote({ area }: { area: EventArea }) {
  const event = eventForArea(area.environmentId);
  const others = EVENT_AREAS.filter((other) => other.id !== area.id && event?.areas.includes(other.environmentId));
  return (
    <nav aria-label="Event" className="mt-5 flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm text-(--muted)">
        {event ? (
          <>
            Event area, part of {articleFor(event)}
            <Link href={eventPath(event)} className="source-link">
              {event.name}
            </Link>
          </>
        ) : (
          'Event area'
        )}
        . {area.open ? 'Open now.' : 'Closed at the last game data update.'}
      </span>
      {others.map((other) => (
        <Link key={other.id} href={`/locations/${other.id}`} className="pill-link">
          <GameImage
            src={eventAreaImageUrl(other.environmentId)}
            width={20}
            height={20}
            className="size-5 shrink-0 rounded-sm object-cover"
            fallback={<MapPinIcon className="size-5 shrink-0 text-(--muted)" aria-hidden="true" />}
          />
          {other.name}
        </Link>
      ))}
    </nav>
  );
}
