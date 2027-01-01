import React from 'react';

import { Link } from '@/components/site-link';

import lookup from '@/data/generated/name-lookup.json';
import { LOCATION_ALIASES } from '@/lib/map-plan';
import { eventAreaPath } from '@/lib/event-locations';
import { formatQuantity } from '@/lib/reward-values';
import { formatCount } from '@/utils';
import type { DropSample } from '@/types';

const cheeseLookup = lookup.cheese as Record<string, string>;
const locationLookup = lookup.location as Record<string, string>;

// Defined in styles.css: these links are on every row of a mouse's attraction table.
const linkClass = 'link-dotted';

/** A cheese name, linked to its item page when we can resolve it. */
export function CheeseCell({ cheese }: { cheese: string }) {
  const key = cheese.trim().toLowerCase();
  const slug = cheeseLookup[key] ?? cheeseLookup[`${key} cheese`];
  if (!slug) return <span className="text-zinc-600 dark:text-zinc-300">{cheese}</span>;
  return (
    <Link href={`/items/${slug}`} className={linkClass}>
      {cheese}
    </Link>
  );
}

/** A location name (with optional stage), linked to its location page when known. */
export function LocationCell({ location, stage }: { location: string; stage?: string | null }) {
  // MHCT logs a few areas under their own names; those link to the location page they're part of.
  const name = location.trim();
  const slug = locationLookup[name.toLowerCase()] ?? locationLookup[(LOCATION_ALIASES[name] ?? '').toLowerCase()];
  // Event areas aren't in the regions list, but have pages of their own.
  const href = slug ? `/locations/${slug}` : eventAreaPath(name);
  return (
    <span className="text-zinc-800 dark:text-zinc-200">
      {href ? (
        <Link href={href} className={linkClass}>
          {location}
        </Link>
      ) : (
        location
      )}
      {stage && <span className="text-zinc-600 dark:text-zinc-400"> ({stage})</span>}
    </span>
  );
}

/**
 * The cells the item and mouse pages' drops tables share. Each table keeps its own first column and its own frame.
 */

/** Keep a pair of locations visible. Longer lists expand below the most sampled location. */
export function DropLocations({ locations }: { locations: string[] }) {
  return (
    <td className="px-3 py-2 align-top sm:px-4">
      <LocationCell location={locations[0]} />
      {locations.length === 2 && (
        <div className="mt-1">
          <LocationCell location={locations[1]} />
        </div>
      )}
      {locations.length > 2 && (
        <details className="group">
          <summary className="mt-1 cursor-pointer py-1 text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200">
            <span className="group-open:hidden">+{locations.length - 1} more</span>
            <span className="hidden group-open:inline">Fewer</span>
          </summary>
          <ul className="mt-1 space-y-0.5">
            {locations.slice(1).map((location) => (
              <li key={location}>
                <LocationCell location={location} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </td>
  );
}

export function DropCaption({ rows }: { rows: DropSample[] }) {
  if (!rows.some((row) => row.pooled)) return null;
  return (
    <caption className="caption-top px-3 py-2 text-left text-xs text-(--muted) sm:px-4">
      Rates combine catches across locations
      {rows.some((row) => row.pooled && row.locations.length === 1) && ', including closed event areas'}.
    </caption>
  );
}

/** The headings for the cells DropFigures adds to a row. */
export function DropFigureHeadings({ showSample = true }: { showSample?: boolean }) {
  return (
    <>
      <th scope="col" className="hidden px-3 py-2 text-right font-medium sm:table-cell sm:px-4">
        Qty
      </th>
      <th scope="col" className="py-2 pr-3 pl-1 text-right font-medium sm:px-4">
        <span className="sm:hidden">Rate</span>
        <span className="hidden sm:inline">Drop rate</span>
      </th>
      {showSample && (
        <th scope="col" className="hidden px-3 py-2 text-right font-medium sm:table-cell sm:px-4">
          Sample
        </th>
      )}
    </>
  );
}

/** The cells that end a row of a drops table: the quantity, the drop rate, and the number of catches it is from. */
export function DropFigures({
  row,
  showSample = true,
}: {
  row: Pick<DropSample, 'min' | 'max' | 'drop_likelihood' | 'catches'>;
  showSample?: boolean;
}) {
  const quantity = formatQuantity(row.min, row.max);
  const sample = formatCount(row.catches, 'catch', 'catches');
  return (
    <>
      <td className="cell-extra">{quantity || '—'}</td>
      <td className="py-2 pr-3 pl-1 cell-figure sm:px-4">
        {row.drop_likelihood}%{quantity && quantity !== '1' && <span className="cell-note">Qty {quantity}</span>}
        {showSample && <span className="cell-note">{sample}</span>}
      </td>
      {showSample && <td className="cell-extra">{sample}</td>}
    </>
  );
}
