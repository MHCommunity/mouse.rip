'use client';

import React from 'react';
import { useRelicHunter } from '@/lib/use-relic-hunter';

import { GameImage } from '@/components/game-image';
import { Link } from '@/components/link';
import { locationImageUrl } from '@/lib/image-urls';
import { HEADLINE_PANEL } from '@/components/panel';

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className={`relative overflow-hidden ${HEADLINE_PANEL}`} role="status" aria-live="polite">
      <div className="flex items-stretch">
        <div className="relative w-16 shrink-0 self-stretch overflow-hidden border-r border-pink-100 bg-white/60 sm:w-24 md:w-32 dark:border-zinc-800 dark:from-zinc-100 dark:to-zinc-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/relic-hunter.jpg"
            alt="The Relic Hunter"
            className="absolute inset-0 size-full object-cover object-top"
          />
        </div>
        <div className="min-w-0 flex-1 p-3 sm:p-5">{children}</div>
      </div>
    </div>
  );
}

export function RelicHunterLive({ locationIds }: { locationIds: string[] }) {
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
    const slug = sighting.id.replaceAll('_', '-');
    return (
      <Card>
        <div className="flex items-center gap-4">
          {sighting.hasImage && (
            <GameImage
              src={locationImageUrl(sighting.id)}
              alt=""
              className="size-14 shrink-0 rounded-lg object-cover ring-1 ring-zinc-950/5 dark:ring-white/10"
            />
          )}
          <div className="min-w-0">
            <div className="mt-0.5 text-xl font-semibold tracking-tight wrap-anywhere text-zinc-900 sm:text-2xl dark:text-white">
              {locationIds.includes(slug) ? (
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
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Couldn't load her current location.{' '}
          <button
            type="button"
            onClick={retry}
            className="font-medium text-pink-700 underline underline-offset-2 hover:text-pink-900 dark:text-pink-300 dark:hover:text-pink-200"
          >
            Try again
          </button>
        </p>
      )}
    </Card>
  );
}
