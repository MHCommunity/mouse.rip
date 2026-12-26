'use client';

import { HEADLINE_PANEL } from '@/components/panel';
import React, { useState } from 'react';

import { SearchField } from '@/components/field-guide/search-field';
import { Link } from '@/components/site-link';
import { compactSearchText, hasSearchWords, searchWords } from '@/lib/normalize-search-text';
import { locationImageUrl } from '@/lib/image-urls';

export interface RiddleLocation {
  envId: string;
  locationId?: string;
  name: string;
  /** The on-site location page, when there is one. */
  href: string | null;
  hints: string[];
}

/** Every location's riddles, with a box to narrow them to the ones that share words with today's. */
export function RiddleFinder({ locations }: { locations: RiddleLocation[] }) {
  const [query, setQuery] = useState('');
  const terms = searchWords(query);
  const shown = terms.length
    ? locations
        .map((location) => {
          // A search can name the place and part of a riddle, e.g. "Balacks lich".
          const name = compactSearchText(location.name);
          const remaining = terms.filter((term) => !name.includes(term));
          const hints = remaining.length
            ? location.hints.filter((hint) => hasSearchWords(compactSearchText(hint), remaining))
            : location.hints;
          return { ...location, hints };
        })
        .filter((location) => location.hints.length > 0)
    : locations;

  return (
    <>
      <label className="mt-4 block max-w-md text-sm font-medium text-zinc-950 dark:text-white">
        Find a riddle
        <SearchField
          type="search"
          className="mt-1.5"
          placeholder="Location or words from a riddle"
          value={query}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)}
          autoComplete="off"
        />
      </label>
      <p className="sr-only" aria-live="polite">
        {terms.length ? `${shown.length} ${shown.length === 1 ? 'location matches' : 'locations match'}` : ''}
      </p>

      {shown.length === 0 ? (
        <p className="mt-5 text-sm text-zinc-600 dark:text-zinc-400">
          No matches. Try a location or a single word from the riddle.
        </p>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {shown.map((location) => (
            <div
              key={location.envId}
              className={`group flex flex-col p-5 transition-shadow hover:shadow-md ${HEADLINE_PANEL}`}
            >
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={locationImageUrl(location.locationId ?? location.envId)}
                  alt=""
                  className="size-10 shrink-0 rounded-lg object-cover ring-1 ring-zinc-950/5 dark:ring-white/10"
                />
                <h3 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight text-zinc-900 dark:text-white">
                  {location.href ? (
                    <Link
                      href={location.href}
                      className="inline-block py-0.5 transition-colors hover:text-pink-700 dark:hover:text-pink-300"
                    >
                      {location.name}
                    </Link>
                  ) : (
                    location.name
                  )}
                </h3>
              </div>
              <ul className="mt-4 space-y-2">
                {location.hints.map((hint) => (
                  <li
                    key={hint}
                    className="rounded-lg bg-zinc-50 px-3 py-2 text-sm text-pretty text-zinc-600 italic ring-1 ring-zinc-950/5 dark:bg-zinc-800/50 dark:text-zinc-300 dark:ring-white/5"
                  >
                    "{hint}"
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
