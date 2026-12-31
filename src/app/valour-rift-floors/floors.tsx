'use client';

import { replaceQuery } from '@/lib/replace-query';

import { StartOver } from '@/components/field-guide/start-over';
import clsx from 'clsx';
import { useSearchParams } from 'next/navigation';
import React, { useState } from 'react';

import { Metrics, checkboxClasses } from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/16/solid';
import { Input } from '@/components/ui/input';
import { Announce } from '@/components/announce';
import { formatNumber } from '@/utils';
import { wholeNumber, useWholeNumbers } from '@/lib/whole-number';

import { FLOOR_ORDER, LAST_START, reorderFloors } from './calc';
import type { FloorsData } from './data';
import { FloorMice } from './mice';

/** The floors for the link's `?floor=`. It reads the address, so the page wraps it in a Suspense boundary. */
export function ValourRiftFloorsFromUrl({ data }: { data: FloorsData }) {
  const searchParams = useSearchParams();
  const floor = searchParams.get('floor') ?? '';
  return (
    <ValourRiftFloors
      data={data}
      initialFloor={wholeNumber(floor) ?? floor}
      initialUmbra={searchParams.get('umbra') === '1'}
      syncUrl
    />
  );
}

export function ValourRiftFloors({
  data,
  initialFloor,
  initialUmbra = false,
  syncUrl,
}: {
  data: FloorsData;
  initialFloor: string;
  initialUmbra?: boolean;
  /** Off for the prerendered fallback, which mustn't rewrite a link it couldn't read. */
  syncUrl: boolean;
}) {
  const [currentFloor, setCurrentFloor] = useState(initialFloor);
  const [umbra, setUmbra] = useState(initialUmbra);
  const { refused, refuse, accept } = useWholeNumbers();

  const changeUmbra = (value: boolean) => {
    setUmbra(value);
    if (!syncUrl) return;
    const params = new URLSearchParams(window.location.search);
    if (value) params.set('umbra', '1');
    else params.delete('umbra');
    replaceQuery(params);
  };

  const changeFloor = (value: string) => {
    setCurrentFloor(value);

    if (!syncUrl) return;
    const params = new URLSearchParams(window.location.search);
    if (value) params.set('floor', value);
    else params.delete('floor');
    replaceQuery(params);
  };

  const floorNum = Number(currentFloor);
  const hasFloor = /^\d+$/.test(currentFloor) && floorNum >= 1 && floorNum <= LAST_START;
  const reorderedFloors = reorderFloors(hasFloor ? floorNum : 1);
  const untilEclipse = reorderedFloors.findIndex((floor) => floor.name === 'Eclipse');

  return (
    <>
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
              aria-invalid={Boolean(currentFloor) && !hasFloor}
              aria-describedby={refused || (currentFloor && !hasFloor) ? 'floor-error' : undefined}
              onChange={(e) =>
                accept(e.target.value, (digits) => (Number(digits) > LAST_START ? refuse() : changeFloor(digits)))
              }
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
          {(refused || (currentFloor && !hasFloor)) && (
            <p id="floor-error" role="alert" className="mt-1 text-xs text-destructive">
              Enter a whole number from 1 to {formatNumber(LAST_START)}.
            </p>
          )}
          <StartOver
            className="mt-3"
            value={currentFloor}
            empty={!currentFloor}
            onClear={() => {
              changeFloor('');
              document.getElementById('floor-search')?.focus();
            }}
            onRestore={changeFloor}
          />
          <Announce>
            {hasFloor
              ? `${reorderedFloors[0].name}. Next Eclipse at floor ${formatNumber(floorNum + (untilEclipse || FLOOR_ORDER.length))}.`
              : ''}
          </Announce>
          <label className="mt-4 flex min-h-6 items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={umbra}
              onChange={(e) => changeUmbra(e.target.checked)}
              className={checkboxClasses}
            />
            Ultimate Umbra
          </label>
          <div className="mt-4">
            {hasFloor && (
              <Metrics
                items={[
                  [reorderedFloors[0].name, formatNumber(floorNum)],
                  ['Next Eclipse', formatNumber(floorNum + (untilEclipse || FLOOR_ORDER.length))],
                ]}
              />
            )}
          </div>
        </div>
        <section aria-label="Floor cycle" className={styles.panel}>
          <h2 className={styles.subheading}>Floor cycle</h2>
          <ol className="mt-3 divide-y divide-(--line)">
            {reorderedFloors.map((floor, idx) => {
              const isCurrent = hasFloor && idx === 0;
              // From the entered floor, the next three floors of this type; otherwise the first three in the tower.
              const floors = hasFloor
                ? [0, 1, 2].map((lap) => floorNum + idx + lap * FLOOR_ORDER.length)
                : floor.floors;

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
      <FloorMice data={data} start={hasFloor ? floorNum : 1} umbra={umbra} />
    </>
  );
}
