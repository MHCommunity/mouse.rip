import React from 'react';

import { Link } from '@/components/site-link';
import {
  articleFor,
  eventPath,
  eventsForItem,
  eventsForMouse,
  isEventRunning,
  type GameEvent,
} from '@/lib/event-records';

/**
 * "Part of the Great Winter Hunt (running now)" under a mouse or item's name, linking to the event's page. Nothing
 * for a mouse or item that belongs to no event. Reads only the small events list, so it's cheap on pages the Worker
 * renders on demand.
 */
export function PartOfEvent({
  mouse,
  item,
}: {
  mouse?: { type: string; subgroup_id?: string };
  item?: { tags?: string[]; environment?: string[]; classification?: string };
}) {
  const events: GameEvent[] = mouse ? eventsForMouse(mouse) : item ? eventsForItem(item) : [];
  if (!events.length) return null;
  return (
    <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
      Part of{' '}
      {events.map((event, index) => (
        <React.Fragment key={event.id}>
          {index > 0 && (index === events.length - 1 ? (events.length > 2 ? ', and ' : ' and ') : ', ')}
          {articleFor(event)}
          <Link href={eventPath(event)} className="source-link">
            {event.name}
          </Link>
          {isEventRunning(event) && ' (running now)'}
        </React.Fragment>
      ))}
    </p>
  );
}
