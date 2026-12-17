import lookup from '@/data/generated/name-lookup.json';
import { eggsByMouse } from '@/lib/spring-eggs';
import { itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import { GameImage } from '@/components/game-image';
import clsx from 'clsx';
import React from 'react';

import { Link } from '@/components/site-link';

import { CheeseCell, LocationCell } from '@/components/mhct-cells';
import type { AttractionRow, MouseDrop, MouseMapRow } from '@/types';
import { formatCompactNumber, formatCount, formatNumber } from '@/utils';
import { SectionHeading } from '@/components/section-heading';
import { ScrollTable } from '@/components/scroll-table';
import { SourceLink } from '@/components/source-link';
import { formatAttractionRate } from '@/lib/attraction';
import { isRetiredMap } from '@/lib/mouse-maps';

// The attraction and drop tables scroll inside themselves past 60% of the screen, so they list every row (up to
// the limit). Map chips aren't a table: they show this many before "Show all", so they don't bury what's below.
const ATTRACTION_LIMIT = 50;
const MAPS_PREVIEW = 10;
const MAPS_LIMIT = 40;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Elite Map (-09.2022)" is the version retired in September 2022: say so in words. */
export function mapName(name: string): string {
  return name
    .replace(
      /\(-(\d{2})\.(\d{4})\)$/,
      (_, month: string, year: string) => `(until ${MONTHS[Number(month) - 1] ?? month} ${year})`,
    )
    .replace(/\(-(\d{4})\)$/, '(until $1)');
}

/**
 * Reveals the rows past the preview. "Show all" when that's everything; when the list is capped,
 * "Show N more", with the cap spelled out once it's open.
 */
function ShowAll({
  more,
  shown,
  total,
  children,
}: {
  /** Rows the disclosure adds. */
  more: number;
  /** Rows on the page once it's open. */
  shown: number;
  total: number;
  children: React.ReactNode;
}) {
  return (
    <details className="group mt-2">
      <summary className="inline-flex min-h-9 cursor-pointer items-center rounded-md px-1 text-sm font-medium text-pink-700 hover:text-pink-900 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:text-pink-300 dark:hover:text-pink-200">
        <span className="group-open:hidden">
          {shown === total ? `Show all ${formatNumber(total)}` : `Show ${formatNumber(more)} more`}
        </span>
        <span className="hidden group-open:inline">Show fewer</span>
      </summary>
      <div className="mt-2">{children}</div>
      <TopOf shown={shown} total={total} />
    </details>
  );
}

/** Says a list was cut short, when it was. */
function TopOf({ shown, total }: { shown: number; total: number }) {
  if (shown >= total) return null;
  return (
    <p className="mt-2 px-1 text-sm text-zinc-600 dark:text-zinc-400">
      Showing the top {formatNumber(shown)} of {formatNumber(total)}.
    </p>
  );
}

function AttractionTable({
  rows,
  showLocation,
  showCheese,
}: {
  rows: AttractionRow[];
  showLocation: boolean;
  showCheese: boolean;
}) {
  // Most mice are only attracted in one place, often only with a charm; columns
  // that would repeat on every row, or stay empty on every row, are left out.
  const showCharm = rows.some((row) => row.charm);
  return (
    <ScrollTable
      label="Where to find it"
      rows={rows.length}
      className="bg-white shadow-xs ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
    >
      <table className="w-full text-sm">
        <thead className="bg-zinc-50 text-left text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          <tr>
            {showLocation && <th className="px-3 py-2 font-medium sm:px-4">Location</th>}
            {showCheese && <th className="px-3 py-2 font-medium sm:px-4">Cheese</th>}
            {showCharm && (
              <th className={clsx('px-3 py-2 font-medium sm:px-4', showCheese && 'hidden sm:table-cell')}>Charm</th>
            )}
            <th className="px-3 py-2 text-right font-medium sm:px-4">Rate</th>
            <th className="hidden px-3 py-2 text-right font-medium sm:table-cell sm:px-4">Sample</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.map((row, index) => (
            <tr key={`${row.location}-${row.stage}-${row.cheese}-${row.charm}-${index}`}>
              {showLocation && (
                <td className="px-3 py-2 align-top sm:px-4">
                  <LocationCell location={row.location} stage={row.stage} />
                </td>
              )}
              {showCheese && (
                <td className="px-3 py-2 align-top sm:px-4">
                  <CheeseCell cheese={row.cheese} />
                  {!showLocation && row.stage && (
                    <span className="text-zinc-600 dark:text-zinc-400"> ({row.stage})</span>
                  )}
                  {/* On phones the Charm column is hidden, so the charm rides under the cheese. */}
                  {row.charm && (
                    <span className="block text-xs text-zinc-600 sm:hidden dark:text-zinc-400">with {row.charm}</span>
                  )}
                </td>
              )}
              {showCharm && (
                <td
                  className={clsx(
                    'px-3 py-2 align-top text-zinc-700 sm:px-4 dark:text-zinc-300',
                    showCheese && 'hidden sm:table-cell',
                  )}
                >
                  {row.charm ?? <span className="text-zinc-500 dark:text-zinc-400">None</span>}
                </td>
              )}
              <td className="px-3 py-2 cell-figure sm:px-4">
                {formatAttractionRate(row.rate)}
                {/* On phones the Sample column is hidden, so the sample rides under the rate. */}
                <span className="cell-note whitespace-nowrap">
                  {row.total_hunts
                    ? `${formatCompactNumber(row.total_hunts)} ${row.total_hunts === 1 ? 'hunt' : 'hunts'}`
                    : 'No count'}
                </span>
              </td>
              <td className="cell-extra">
                {row.total_hunts ? formatNumber(row.total_hunts) : <span title="Hunt count unavailable">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollTable>
  );
}

function MapChips({ rows }: { rows: MouseMapRow[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {rows.map((row) => (
        <li
          key={row.map}
          className="pill text-zinc-700 dark:text-zinc-300"
          title={`On ${formatNumber(row.seen_maps)} of ${formatNumber(row.total_maps)} maps`}
        >
          {mapName(row.map)}
          <span className="text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
            {formatAttractionRate(row.rate)}
            <span className="sr-only">
              , on {formatNumber(row.seen_maps)} of {formatNumber(row.total_maps)} maps
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function formatQuantity(min: number, max: number): string {
  if (!min && !max) return '';
  if (min === max) return `${min}`;
  return `${min}–${max}`;
}

function DropsTable({ rows, showLocation }: { rows: MouseDrop[]; showLocation: boolean }) {
  return (
    <ScrollTable
      label="What it drops"
      rows={rows.length}
      className="bg-white shadow-xs ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
    >
      <table className="w-full text-sm">
        <thead className="bg-zinc-50 text-left text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          <tr>
            <th className="px-3 py-2 font-medium sm:px-4">Item</th>
            {showLocation && <th className="px-3 py-2 font-medium sm:px-4">Location</th>}
            <th className="hidden px-3 py-2 text-right font-medium sm:table-cell sm:px-4">Qty</th>
            <th className="py-2 pr-3 pl-1 text-right font-medium sm:px-4">
              <span className="sm:hidden">Rate</span>
              <span className="hidden sm:inline">Drop rate</span>
            </th>
            <th className="hidden px-3 py-2 text-right font-medium sm:table-cell sm:px-4">Sample</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="px-3 py-2 align-top sm:px-4">
                {row.slug ? (
                  <Link href={`/items/${row.slug}`} className="row-link">
                    {row.name}
                  </Link>
                ) : (
                  <span className="text-zinc-900 dark:text-white">{row.name}</span>
                )}
              </td>
              {showLocation && (
                <td className="px-3 py-2 align-top sm:px-4">
                  <LocationCell location={row.locations[0]} />
                  {row.locations.length > 1 && (
                    <details className="group">
                      <summary className="mt-1 cursor-pointer py-1 text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200">
                        <span className="group-open:hidden">+{row.locations.length - 1} more</span>
                        <span className="hidden group-open:inline">Fewer</span>
                      </summary>
                      <ul className="mt-1 space-y-0.5">
                        {row.locations.slice(1).map((location) => (
                          <li key={location}>
                            <LocationCell location={location} />
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </td>
              )}
              <td className="cell-extra">{formatQuantity(row.min, row.max) || '—'}</td>
              <td className="py-2 pr-3 pl-1 cell-figure sm:px-4">
                {row.drop_likelihood}%{/* On phones Qty and Sample are hidden, so the sample rides under the rate. */}
                <span className="cell-note">
                  {formatCompactNumber(row.catches)} {row.catches === 1 ? 'catch' : 'catches'}
                </span>
              </td>
              <td className="cell-extra">{formatCount(row.catches, 'catch', 'catches')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollTable>
  );
}

/**
 * Attraction, drop and map tables. Both datasets are baked in at build time (see
 * scripts/update-data.js), so this renders on the server — no fetch, no
 * skeleton, and the tables are in the HTML for crawlers.
 */
// Bonus hunts do not share a denominator with ordinary attraction. The Shiny Seekers
// below all had uncharmed sightings with Gilded Cheese in the 2026 MHCT archive.
function SpecialHunt({ type, subgroup }: { type: string; subgroup?: string }) {
  if (type === 'relic_hunter')
    return (
      <Link className="source-link" href="/relic-hunter">
        Check the latest Relic Hunter sighting
      </Link>
    );
  if (type === 'm400')
    return (
      <>
        Start the{' '}
        <Link className="source-link" href="/items/library-m400-assignment-convertible">
          M400 Hunting Research Assignment
        </Link>{' '}
        at the <LocationCell location="Crystal Library" />. Collect nine pieces of intel, then travel to the location on
        your assignment and arm <CheeseCell cheese="Fusion Fondue" />.
      </>
    );
  if (subgroup === 'Spring Egg Hunt')
    return (
      <>
        During the{' '}
        <Link className="source-link" href="/reference/spring-egg-hunt">
          Spring Egg Hunt
        </Link>
        , this mouse can appear on a bonus hunt while you hunt elsewhere in the Kingdom.{' '}
        <a className="source-link" href="https://www.mousehuntgame.com/newspost.php?news_post_id=828">
          How bonus hunts work
        </a>
      </>
    );
  if (subgroup === 'Prize')
    return (
      <>
        During the{' '}
        <a className="source-link" href="https://www.mousehuntgame.com/newspost.php?news_post_id=1037">
          King’s Giveaway
        </a>
        , attracting a mouse can trigger a bonus hunt for a prize mouse. You can keep hunting in your usual location.
      </>
    );
  if (['romeno', 'romeo', 'juliyes'].includes(type))
    return (
      <>
        Try <CheeseCell cheese="Gilded Cheese" /> in the <LocationCell location="Town of Gnawnia" />.{' '}
        <SourceLink source="mhct" /> recorded sightings there in 2026 with no charm armed.
      </>
    );
  return (
    <>
      No attraction sample for this mouse.{' '}
      <Link className="source-link" href="/mouse-attraction">
        Check recent hunting records
      </Link>
    </>
  );
}

export function MouseData({
  mouseType,
  subgroup,
  attraction,
  drops,
  maps,
}: {
  mouseType: string;
  subgroup?: string;
  attraction: AttractionRow[];
  drops: MouseDrop[];
  maps: MouseMapRow[];
}) {
  const egg = eggsByMouse.get(mouseType);
  const attractionRows = attraction.slice(0, ATTRACTION_LIMIT);
  const locations = new Set(attractionRows.map((row) => row.location));
  const onlyLocation = locations.size === 1 ? attractionRows[0].location : null;
  const lootArea = onlyLocation && (lookup.location as Record<string, string>)[onlyLocation.toLowerCase()];
  // A stage rides beside the cheese, so the cheese column only folds away without one.
  const cheeses = new Set(attractionRows.map((row) => row.cheese));
  const onlyCheese = cheeses.size === 1 && attractionRows.every((row) => !row.stage) ? attractionRows[0].cheese : null;
  // A mouse caught in one place drops everything there, so the column would repeat on every row.
  const dropLocations = new Set(drops.flatMap((row) => row.locations));
  const onlyDropLocation = dropLocations.size === 1 ? drops[0].locations[0] : null;
  const mapRows = maps.slice(0, MAPS_LIMIT);
  // A mouse that's on no current map still lists the retired ones it was on.
  const pastMapsOnly = maps.every((row) => isRetiredMap(row.map));

  return (
    <div className="mt-10 space-y-10">
      {/* A single attraction record already appears in full under How to catch it. */}
      {attraction.length !== 1 && (
        <section>
          <SectionHeading id="attraction">Where to find it</SectionHeading>
          {attraction.length > 0 && (
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {onlyLocation && (
                <>
                  Recorded in <LocationCell location={onlyLocation} />
                  {onlyCheese && (
                    <>
                      {' '}
                      with <CheeseCell cheese={onlyCheese} />
                    </>
                  )}
                  .{' '}
                </>
              )}
              {!onlyLocation && onlyCheese && (
                <>
                  Recorded with <CheeseCell cheese={onlyCheese} />.{' '}
                </>
              )}
              {attractionRows.length === ATTRACTION_LIMIT && 'Showing the 50 highest attraction rates. '}
              From <SourceLink source="mhct" /> and <SourceLink source="mh-tools" />.
              {attractionRows.some((row) => row.charm) && attractionRows.some((row) => !row.charm) && (
                <> If a charm is listed, the attraction rate assumes you have it armed.</>
              )}
            </p>
          )}

          {attraction.length === 0 ? (
            <p className="mt-2 text-sm text-(--muted)">
              <SpecialHunt type={mouseType} subgroup={subgroup} />
            </p>
          ) : (
            <>
              <div className="mt-4">
                <AttractionTable rows={attractionRows} showLocation={!onlyLocation} showCheese={!onlyCheese} />
              </div>
              <TopOf shown={attractionRows.length} total={attraction.length} />
            </>
          )}
        </section>
      )}

      {drops.length === 0 ? (
        <section>
          <SectionHeading id="drops">What it drops</SectionHeading>
          <div className="mt-2 text-sm text-(--muted)">
            {mouseType === 'm400' ? (
              <>
                <p>
                  Hunters reported 368 M400 catches to <SourceLink source="mhct" /> from January 1 to December 15, 2026.
                </p>
                <ul className="mt-2 max-w-lg divide-y divide-(--line)">
                  {[
                    { type: 'm400_monstrobot_skin', name: 'M400 Sandstorm MonstroBot Skin', count: 72 },
                    { type: 'm400_upgraded_monstrobot_skin', name: 'M400 Chrome MonstroBot Skin', count: 19 },
                  ].map(({ type, name, count }) => (
                    <li key={type} className="flex items-center justify-between gap-3 py-2">
                      <Link
                        className="flex items-center gap-2 font-bold text-(--plum) hover:underline"
                        href={itemPath(type)}
                      >
                        <GameImage className="shrink-0" width={36} height={36} src={itemImageUrl(type)} />
                        {name}
                      </Link>
                      <span className="shrink-0 text-(--ink) tabular-nums">{count} catches</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : ['high_roller', 'snooty', 'treasurer'].includes(mouseType) ? (
              <>
                Catching this prize mouse earns you{' '}
                <Link className="source-link" href="/items/prize-credit-stat-item">
                  King’s Credits
                </Link>
                .
              </>
            ) : mouseType === 'mobster' ? (
              <>
                Catching the Mobster earns you a{' '}
                <Link className="source-link" href="/items/super-brie-cheese">
                  SUPER|brie+
                </Link>{' '}
                prize.
              </>
            ) : (
              <>
                No mouse-specific loot recorded in the current sample.
                {lootArea && (
                  <>
                    {' '}
                    <Link className="source-link" href={'/locations/' + lootArea + '#local-loot'}>
                      See loot in {onlyLocation}
                    </Link>
                  </>
                )}
              </>
            )}
          </div>
        </section>
      ) : (
        <section>
          <SectionHeading id="drops">What it drops</SectionHeading>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {onlyDropLocation && (
              <>
                In <LocationCell location={onlyDropLocation} />.{' '}
              </>
            )}
            From <SourceLink source="mhct" />, leaving out charm and aura loot any mouse can drop.
          </p>
          <div className="mt-4">
            <DropsTable rows={drops} showLocation={!onlyDropLocation} />
          </div>
        </section>
      )}

      {egg && (
        <section>
          <SectionHeading id="spring-hunt">Spring Egg Hunt</SectionHeading>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <Link className="inline-flex items-center gap-2 source-link" href={itemPath(egg.type)}>
              <GameImage src={itemImageUrl(egg.type)} className="size-8" />
              {egg.name}
            </Link>
            {egg.year && <span className="text-(--muted)">Recorded in {egg.year}</span>}
          </p>
        </section>
      )}
      {maps.length > 0 && (
        <section>
          <SectionHeading id="maps">{pastMapsOnly ? 'Found on past maps' : 'Found on maps'}</SectionHeading>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            The share of each map type that included this mouse, from <SourceLink source="mhct" />.
          </p>
          <div className="mt-4">
            <MapChips rows={mapRows.slice(0, MAPS_PREVIEW)} />
          </div>
          {mapRows.length > MAPS_PREVIEW && (
            <ShowAll more={mapRows.length - MAPS_PREVIEW} shown={mapRows.length} total={maps.length}>
              <MapChips rows={mapRows.slice(MAPS_PREVIEW)} />
            </ShowAll>
          )}
        </section>
      )}
    </div>
  );
}
