'use client';

import React from 'react';
import { useRelicHunter } from '@/lib/use-relic-hunter';

import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { locationImageUrl } from '@/lib/image-urls';
import { LoadFailed } from '@/components/load-failed';
import { HEADLINE_PANEL } from '@/components/panel';

/** The card shows only where she is: the location's picture, its name, and when she was last seen. */
function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className={`relative overflow-hidden p-3 sm:p-5 ${HEADLINE_PANEL}`} role="status" aria-live="polite">
      {children}
    </div>
  );
}

export function RelicHunterLive({ locationIds }: { locationIds: Record<string, string> }) {
  const { state, retry } = useRelicHunter();

  if (state.status === 'loading') {
    return (
      <Card>
        <div className="flex items-center gap-4">
          <div className="size-12 shrink-0 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
          <div className="min-w-0 space-y-2">
            <div className="h-3 w-32 max-w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-5 w-44 max-w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
          </div>
        </div>
      </Card>
    );
  }

  if (state.status === 'found') {
    const { sighting } = state;
    const slug = Object.hasOwn(locationIds, sighting.id) ? locationIds[sighting.id] : null;
    return (
      <Card>
        <div className="flex items-center gap-4">
          {sighting.hasImage && (
            <GameImage
              src={locationImageUrl(slug ?? sighting.id)}
              alt=""
              className="size-14 shrink-0 rounded-lg object-cover ring-1 ring-zinc-950/5 dark:ring-white/10"
            />
          )}
          <div className="min-w-0">
            <div className="mt-0.5 text-xl font-semibold tracking-tight wrap-anywhere text-zinc-900 sm:text-2xl dark:text-white">
              {slug ? (
                <Link
                  href={`/locations/${slug}`}
                  className="underline decoration-zinc-300 underline-offset-4 hover:text-pink-700 hover:decoration-pink-700 dark:decoration-zinc-600 dark:hover:text-pink-300 dark:hover:decoration-pink-300"
                >
                  {sighting.name}
                </Link>
              ) : (
                sighting.name
              )}
            </div>
            {state.beforeReset && (
              <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
                This sighting was before the daily reset.
              </p>
            )}
            {state.refreshFailed && (
              <LoadFailed className="mt-1 text-sm text-(--muted)" retry={retry}>
                Couldn’t refresh the sighting.
              </LoadFailed>
            )}
            {sighting.seen && (
              <div className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">Last seen {sighting.seen}</div>
            )}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      {state.status === 'unknown' ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">No sighting reported yet.</p>
      ) : (
        <LoadFailed className="text-sm text-zinc-600 dark:text-zinc-400" retry={retry}>
          Couldn't load her current location.
        </LoadFailed>
      )}
    </Card>
  );
}
