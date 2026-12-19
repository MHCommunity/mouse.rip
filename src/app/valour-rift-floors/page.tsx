'use client';

import clsx from 'clsx';
import { usePathname, useSearchParams } from 'next/navigation';
import React, { Suspense, useState } from 'react';

import { Metrics } from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/16/solid';
import { Input } from '@/components/input';
import { Announce } from '@/components/announce';
import { formatNumber } from '@/utils';
import { startOverClasses } from '../catch-rate-estimator/fields';
import { WHOLE_NUMBERS_ONLY, useWholeNumbers } from '@/lib/whole-number';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { floorsIcon } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';

interface FloorGroup {
  name: string;
  floors: number[];
}

const FLOOR_ORDER: FloorGroup[] = [
  { name: 'Puppetry', floors: [1, 9, 17] },
  { name: 'Thievery', floors: [2, 10, 18] },
  { name: 'Melee', floors: [3, 11, 19] },
  { name: 'Bard', floors: [4, 12, 20] },
  { name: 'Magic', floors: [5, 13, 21] },
  { name: 'Noble', floors: [6, 14, 22] },
  { name: 'Dusty', floors: [7, 15, 23] },
  { name: 'Eclipse', floors: [8, 16, 24] },
];

// Leave room for the last floor shown, three full cycles from the one entered.
/** Nobody climbs past a seven-digit floor, and a longer number breaks the headline across two lines. */
const MAX_DIGITS = 7;
const LAST_START = Number.MAX_SAFE_INTEGER - (3 * FLOOR_ORDER.length - 1);

/** Rotate the cycle so the entered floor's type comes first. */
function reorderFloors(floorNum: number): FloorGroup[] {
  if (!floorNum || isNaN(floorNum) || floorNum < 1) {
    return FLOOR_ORDER;
  }
  const index = (floorNum - 1) % FLOOR_ORDER.length;
  return [...FLOOR_ORDER.slice(index), ...FLOOR_ORDER.slice(0, index)];
}

export default function ValourRiftFloorsPage() {
  return (
    <>
      <Breadcrumbs
        items={[{ name: 'Home', href: '/' }, { name: 'Tools', href: '/tools' }, { name: 'Valour Rift floors' }]}
      />
      <PageHeader title="Valour Rift floors" description="Floor types repeat every eight floors." {...floorsIcon} />
      {/* useSearchParams needs a Suspense boundary so the header can still be prerendered. */}
      {/* Until the link's floor is readable, show the full cycle rather than nothing. */}
      <Suspense fallback={<ValourRiftFloors initialFloor="" syncUrl={false} />}>
        <ValourRiftFloorsFromUrl />
      </Suspense>
    </>
  );
}

function ValourRiftFloorsFromUrl() {
  const searchParams = useSearchParams();
  return (
    <ValourRiftFloors
      initialFloor={(searchParams.get('floor') ?? '').replace(/\D/g, '').slice(0, MAX_DIGITS)}
      syncUrl
    />
  );
}

function ValourRiftFloors({
  initialFloor,
  syncUrl,
}: {
  initialFloor: string;
  /** Off for the prerendered fallback, which mustn't rewrite a link it couldn't read. */
  syncUrl: boolean;
}) {
  const pathname = usePathname();
  const [currentFloor, setCurrentFloor] = useState(initialFloor);
  const { refused, accept } = useWholeNumbers();

  const changeFloor = (value: string) => {
    setCurrentFloor(value);

    if (!syncUrl) return;
    const params = new URLSearchParams(window.location.search);
    if (value) params.set('floor', value);
    else params.delete('floor');
    const query = params.toString();
    // Written straight to the address bar: router.replace would ask the server for the page again on every change.
    window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
  };

  const floorNum = Number(currentFloor);
  const hasFloor = Number.isSafeInteger(floorNum) && floorNum >= 1 && floorNum <= LAST_START;
  const reorderedFloors = reorderFloors(hasFloor ? floorNum : 1);
  const untilEclipse = reorderedFloors.findIndex((floor) => floor.name === 'Eclipse');

  return (
    <div className={styles.split} id="results">
      <div className={styles.panel}>
        <label htmlFor="floor-search" className={styles.subheading}>
          Current floor
        </label>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous floor"
            className={styles.step}
            disabled={!hasFloor || floorNum <= 1}
            onClick={() => changeFloor(String(floorNum - 1))}
          >
            <ChevronLeftIcon width={20} />
          </button>
          <Input
            id="floor-search"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder="e.g. 12"
            onChange={(e) => accept(e.target.value, (digits) => changeFloor(digits.slice(0, MAX_DIGITS)))}
            value={currentFloor}
          />
          <button
            type="button"
            aria-label="Next floor"
            className={styles.step}
            disabled={Boolean(currentFloor) && (!hasFloor || floorNum >= LAST_START)}
            onClick={() => changeFloor(String(floorNum + 1))}
          >
            <ChevronRightIcon width={20} />
          </button>
        </div>
        {refused && (
          <p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-400">
            {WHOLE_NUMBERS_ONLY}
          </p>
        )}
        {currentFloor && (
          <button
            type="button"
            className={clsx(startOverClasses, 'mt-3')}
            onClick={() => {
              changeFloor('');
              document.getElementById('floor-search')?.focus();
            }}
          >
            Start over
          </button>
        )}
        <Announce>
          {hasFloor
            ? `${reorderedFloors[0].name}. Next Eclipse at floor ${formatNumber(floorNum + (untilEclipse || FLOOR_ORDER.length))}.`
            : ''}
        </Announce>
        <div className="mt-4">
          {hasFloor ? (
            <Metrics
              items={[
                [reorderedFloors[0].name, formatNumber(floorNum)],
                ['Next Eclipse', formatNumber(floorNum + (untilEclipse || FLOOR_ORDER.length))],
              ]}
            />
          ) : (
            currentFloor && <p>Enter a valid floor number starting at 1.</p>
          )}
        </div>
      </div>
      <section aria-label="Floor cycle" className={styles.panel}>
        <h2 className={styles.subheading}>Floor cycle</h2>
        <ol className="mt-3 divide-y divide-(--line)">
          {reorderedFloors.map((floor, idx) => {
            const isCurrent = hasFloor && idx === 0;
            // From the entered floor, the next three floors of this type; otherwise the first three in the tower.
            const floors = hasFloor ? [0, 1, 2].map((lap) => floorNum + idx + lap * FLOOR_ORDER.length) : floor.floors;

            return (
              <li
                key={floor.name}
                aria-current={isCurrent ? 'step' : undefined}
                className={clsx(
                  'flex flex-wrap items-baseline justify-between gap-x-3 px-2 py-3',
                  isCurrent && 'bg-(--blush)',
                )}
              >
                <span className="flex items-baseline gap-2">
                  <span
                    className={clsx(
                      'text-base font-semibold',
                      isCurrent ? 'text-pink-700 dark:text-pink-300' : 'text-zinc-950 dark:text-white',
                    )}
                  >
                    {floor.name}
                  </span>
                  {isCurrent && (
                    <span className="text-sm font-medium text-pink-700 dark:text-pink-300">
                      Floor {formatNumber(floorNum)}
                    </span>
                  )}
                </span>
                <span className="text-sm break-words text-zinc-600 tabular-nums dark:text-zinc-400">
                  <span className="sr-only">Floors </span>
                  {floors.map((number) => formatNumber(number)).join(', ')}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
