'use client';

import React, { useMemo, useState } from 'react';
import clsx from 'clsx';

import { HEADLINE_PANEL } from '@/components/panel';
import { HunterTrapFields, useLazyCatalog } from '@/components/hunter-trap-fields';
import { Toggle } from '@/app/catch-rate-estimator/fields';
import { LoadFailed } from '@/components/load-failed';
import { Link } from '@/components/site-link';
import { SectionHeading } from '@/components/section-heading';
import { GameImage } from '@/components/game-image';
import { percent } from '@/lib/catch-rate/percent';
import { setupToParams } from '@/lib/catch-rate/options';
import { isCompleteTrap, setupAt, trapFromQuery, trapToQuery } from '@/lib/hunter-trap';
import { itemImageUrl } from '@/lib/image-urls';
import { huntsFor, openPlaces, wisdomSpots, type WisdomPlace, type WisdomSpot } from '@/lib/wisdom-spots';
import { formatNumber } from '@/utils';
import styles from '@/components/field-guide/calculator.module.css';
import { firstThClasses, thClasses } from '@/components/field-guide/calculator';

const SHOWN = 10;

/** "Fort Rox (Day)", or the name alone when the location has no stages. */
function placeLabel(spot: WisdomSpot) {
  return spot.stage === '-' ? spot.place.name : `${spot.place.name} (${spot.stage})`;
}

/**
 * The places open at the hunter's title, ranked by the wisdom their trap earns per hunt, with the hunts each
 * would take to reach the target title.
 */
export function WisdomPlaces({
  places,
  titles,
  title,
  needed,
  targetName,
  trap: trapQuery,
  onTrap,
  bosses,
  onBosses,
  onUse,
}: {
  places: WisdomPlace[];
  /** Title ids in order. */
  titles: string[];
  /** The hunter's title id. */
  title: string;
  /** Wisdom still needed; 0 at the top or once reached. */
  needed: number;
  targetName?: string;
  /** The trap as the catch rate estimator's parameters. */
  trap: string;
  onTrap: (query: string) => void;
  /** Rank stages with only one mouse, such as bosses, too. */
  bosses: boolean;
  onBosses: (bosses: boolean) => void;
  /** Use one place's wisdom per hunt in the calculator above. */
  onUse: (perHunt: number) => void;
}) {
  const trap = useMemo(() => trapFromQuery(trapQuery), [trapQuery]);
  const complete = isCompleteTrap(trap);
  // The catch rate data is large, so it's only requested once the hunter starts on a trap or a link has one.
  const [wanted, setWanted] = useState(false);
  const { data: catalog, failed, retry } = useLazyCatalog(wanted || Boolean(trapQuery));
  const [showAll, setShowAll] = useState(false);

  const open = useMemo(() => openPlaces(places, titles, title), [places, titles, title]);
  const spots = useMemo(
    () => (catalog && complete ? wisdomSpots(catalog, trap, open, { bosses }) : []),
    [catalog, complete, trap, open, bosses],
  );
  const shown = showAll ? spots : spots.slice(0, SHOWN);

  return (
    <section aria-labelledby="wisdom-places-heading">
      <SectionHeading id="wisdom-places-heading">Where to earn wisdom</SectionHeading>
      <p className="mt-1 max-w-prose text-sm text-zinc-600 dark:text-zinc-400">
        The {formatNumber(open.length)} locations open at your title, ranked by the wisdom one hunt earns with your
        trap: each mouse’s attraction rate times your catch rate times its wisdom, added up.
      </p>
      <div className={clsx(styles.split, 'mt-4')}>
        <div
          className={`${styles.panel} space-y-4`}
          onFocusCapture={() => setWanted(true)}
          onPointerDownCapture={() => setWanted(true)}
        >
          <h3 className={styles.subheading}>Your trap</h3>
          {catalog ? (
            <>
              <HunterTrapFields catalog={catalog} trap={trap} onChange={(next) => onTrap(trapToQuery(next))} />
              <Toggle checked={bosses} onChange={onBosses}>
                Include stages with only one mouse, such as bosses
              </Toggle>
            </>
          ) : failed ? (
            <LoadFailed className="text-sm text-destructive" retry={retry}>
              The catch rate data didn't load.
            </LoadFailed>
          ) : wanted || trapQuery ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading catch rate data…
            </p>
          ) : (
            <button type="button" className="text-sm font-medium text-(--plum) hover:underline">
              Choose a weapon, base, and charm
            </button>
          )}
        </div>

        <div className="min-w-0">
          {!catalog || !complete ? null : spots.length === 0 ? (
            <p className={`${styles.panel} text-sm`}>
              This trap catches no mice with wisdom at the locations open to you. Try another power type.
            </p>
          ) : (
            <>
              <div className={`overflow-x-auto ${HEADLINE_PANEL}`}>
                <table className="w-full text-sm">
                  <caption className="sr-only">Wisdom per hunt with your trap, best first</caption>
                  <thead className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <tr>
                      <th scope="col" className={firstThClasses}>
                        Where
                      </th>
                      <th scope="col" className={thClasses}>
                        Wisdom per hunt
                      </th>
                      {needed > 0 && targetName && (
                        <th scope="col" className={thClasses}>
                          Hunts to {targetName}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {shown.map((spot) => (
                      <SpotRow key={spot.place.id} spot={spot} trapQuery={trapQuery} needed={needed} onUse={onUse} />
                    ))}
                  </tbody>
                </table>
              </div>
              {spots.length > SHOWN && (
                <button
                  type="button"
                  className="mt-3 text-sm font-medium text-(--plum) hover:underline"
                  onClick={() => setShowAll(!showAll)}
                >
                  {showAll ? `Show the top ${SHOWN}` : `Show all ${formatNumber(spots.length)} locations`}
                </button>
              )}
              <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-400">
                Each location shows its best stage and cheese for your trap. Rates come from MHCT and MH-Tools records,
                and hunts with fewer than 250 records are left out.{' '}
                {!bosses && 'So are stages with only one mouse, such as bosses, which take progress to reach. '}
                Bonuses that add wisdom are not counted.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function SpotRow({
  spot,
  trapQuery,
  needed,
  onUse,
}: {
  spot: WisdomSpot;
  trapQuery: string;
  needed: number;
  onUse: (perHunt: number) => void;
}) {
  const estimator =
    '/catch-rate-estimator?' +
    setupToParams(
      setupAt(trapFromQuery(trapQuery), {
        location: spot.place.id,
        stage: spot.stage,
        cheese: spot.cheese,
        charm: spot.charm,
      }),
    ).toString();
  const hunts = huntsFor(needed, spot.wisdom);
  const perHunt = Math.round(spot.wisdom * 10) / 10;
  return (
    <tr className="align-top">
      <th scope="row" className="py-3 pr-3 pl-4 text-left font-normal sm:pl-6">
        <span className="font-medium text-zinc-950 dark:text-white">
          {spot.place.href ? (
            <Link href={spot.place.href} className="hover:text-pink-700 hover:underline dark:hover:text-pink-300">
              {placeLabel(spot)}
            </Link>
          ) : (
            placeLabel(spot)
          )}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
          <GameImage src={itemImageUrl(spot.cheese)} width={20} height={20} className="size-5 shrink-0" />
          {spot.cheeseName}
          {spot.charmName && <> and {spot.charmName}</>}
        </span>
        <span className="mt-0.5 block text-xs text-zinc-600 dark:text-zinc-400">
          Catches on {percent(spot.catches * 100)} of hunts.{' '}
          <Link className="source-link" href={estimator}>
            Catch rates here
          </Link>
        </span>
      </th>
      <td className="px-3 py-3 text-right text-zinc-950 tabular-nums dark:text-white">
        {formatNumber(perHunt)}
        <button
          type="button"
          className="mt-1 block w-full text-right text-xs font-medium text-(--plum) hover:underline"
          aria-label={`Use ${formatNumber(perHunt)} wisdom per hunt from ${placeLabel(spot)}`}
          onClick={() => onUse(perHunt)}
        >
          Use
        </button>
      </td>
      {needed > 0 && (
        <td className="px-3 py-3 text-right text-zinc-600 tabular-nums dark:text-zinc-400">
          {hunts === undefined ? '' : formatNumber(hunts)}
        </td>
      )}
    </tr>
  );
}
