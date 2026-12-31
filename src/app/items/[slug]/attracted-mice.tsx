import React from 'react';

import { Link } from '@/components/site-link';
import { CheeseCell, LocationCell } from '@/components/mhct-cells';
import { ScrollTable } from '@/components/scroll-table';
import { SectionHeading } from '@/components/section-heading';
import { Table, TableBody, TableHeader } from '@/components/ui/table';
import { formatAttractionRate } from '@/lib/attraction';
import { isOpenNow } from '@/lib/event-locations';
import { mouseSlug } from '@/lib/game-data';
import type { AttractedMouse, AttractionSpot } from '@/lib/item-attraction';
import { formatCount, formatNumber } from '@/utils';

/** Rows in the table. Past this, the list says how many it left out. */
export const ATTRACTED_LIMIT = 30;

/** A sample's hunt count, or a dash when the source doesn't give one. */
const sampleText = (spot: AttractionSpot) => (spot.sample ? formatCount(spot.sample, 'attraction') : 'No count');

/** The rate without the charm: the same setup sampled without it, where it was. */
function withoutText(spot: AttractionSpot) {
  if (spot.withoutCharm === undefined) return 'No sample';
  return spot.withoutCharm ? formatAttractionRate(spot.withoutCharm) : 'Not seen';
}

/** Where one spot is: the location and stage, and the cheese for a charm, or the charm for a cheese. */
function SpotPlace({ spot, showCheese }: { spot: AttractionSpot; showCheese: boolean }) {
  return (
    <>
      <LocationCell location={spot.locationName} stage={spot.stage} />
      {!isOpenNow(spot.locationName) && <span className="cell-sub">Event area closed at last update</span>}
      {showCheese ? (
        <span className="cell-sub">
          with <CheeseCell cheese={spot.cheeseName} />
        </span>
      ) : (
        spot.charmName && <span className="cell-sub">with {spot.charmName}</span>
      )}
    </>
  );
}

/** Other spots listed under a mouse's best one. The mouse page lists every one. */
const OTHER_SPOTS = 5;

/** The mouse's other spots, best rate first, behind "+N more" as on the drops tables. */
function OtherSpots({ mouse, spots, showCheese }: { mouse: string; spots: AttractionSpot[]; showCheese: boolean }) {
  if (!spots.length) return null;
  const shown = spots.slice(0, OTHER_SPOTS);
  return (
    <details className="group">
      <summary className="mt-1 cursor-pointer py-1 text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200">
        <span className="group-open:hidden">+{formatNumber(spots.length)} more</span>
        <span className="hidden group-open:inline">Fewer</span>
      </summary>
      <ul className="mt-1 space-y-1">
        {shown.map((spot) => (
          <li key={`${spot.location}|${spot.stage}|${spot.cheese}`}>
            <SpotPlace spot={spot} showCheese={showCheese} />
            <span className="text-zinc-600 tabular-nums dark:text-zinc-400"> {formatAttractionRate(spot.rate)}</span>
          </li>
        ))}
        {spots.length > shown.length && (
          <li>
            <Link href={`/mice/${mouseSlug(mouse)}#attraction`} className="text-xs link-dotted">
              More hunting spots
            </Link>
          </li>
        )}
      </ul>
    </details>
  );
}

/**
 * The mice a cheese or charm attracts, one row per mouse at its best spot, as the mouse page's attraction table
 * lists them. A charm's table adds the rate without it.
 */
export function AttractedMice({
  itemName,
  mice,
  total,
  charm,
}: {
  itemName: string;
  /** The rows to show, each with an estimator link for its best spot when the estimator has that sample. */
  mice: (AttractedMouse & { href?: string })[];
  /** Mice in the full list. */
  total: number;
  charm: boolean;
}) {
  return (
    <section className="mt-10">
      <SectionHeading id="attracted">Mice it attracts</SectionHeading>
      <div className="mt-4">
        <ScrollTable
          label="Mice it attracts"
          rows={mice.length}
          className="bg-white shadow-xs ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
        >
          <Table>
            <TableHeader className="text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                  Mouse
                </th>
                <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                  Location
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium sm:px-4">
                  Share of attractions
                </th>
                {charm && (
                  <th scope="col" className="hidden px-3 py-2 text-right font-medium sm:table-cell sm:px-4">
                    Without the charm
                  </th>
                )}
                <th scope="col" className="hidden px-3 py-2 text-right font-medium sm:table-cell sm:px-4">
                  Sample
                </th>
                <th scope="col" className="px-3 py-2 font-medium sm:px-4">
                  Catch rate
                </th>
              </tr>
            </TableHeader>
            <TableBody className="divide-y divide-border">
              {mice.map(({ type, name, spots: [best, ...others], href }) => (
                <tr key={type}>
                  <td className="px-3 py-2 align-top sm:px-4">
                    <Link href={'/mice/' + mouseSlug(type)} className="row-link">
                      {name}
                    </Link>
                  </td>
                  <td className="px-3 py-2 align-top sm:px-4">
                    <SpotPlace spot={best} showCheese={charm} />
                    <OtherSpots mouse={type} spots={others} showCheese={charm} />
                  </td>
                  <td className="px-3 py-2 cell-figure sm:px-4">
                    {formatAttractionRate(best.rate)}
                    {best.sampleCharmName && !best.charm && (
                      <small className="block text-(--muted)">Inferred from charm hunts</small>
                    )}
                    {/* On phones the Without and Sample columns are hidden, so they ride under the rate. */}
                    {charm && best.withoutCharm !== undefined && (
                      <span className="cell-note whitespace-nowrap">Without it: {withoutText(best).toLowerCase()}</span>
                    )}
                    <span className="cell-note whitespace-nowrap">{sampleText(best)}</span>
                  </td>
                  {charm && <td className="cell-extra">{withoutText(best)}</td>}
                  <td className="cell-extra">
                    {best.sample ? formatNumber(best.sample) : <span title="Hunt count unavailable">—</span>}
                  </td>
                  <td className="px-3 py-2 align-top sm:px-4">
                    {href && (
                      <Link href={href} className="whitespace-nowrap link-dotted">
                        Check
                        <span className="sr-only">
                          {' '}
                          your catch rate for {name} with {itemName}
                        </span>
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </TableBody>
          </Table>
        </ScrollTable>
      </div>
      {total > mice.length && (
        <p className="mt-2 px-1 text-sm text-zinc-600 dark:text-zinc-400">
          Top {formatNumber(mice.length)} of {formatNumber(total)} mice
        </p>
      )}
    </section>
  );
}
