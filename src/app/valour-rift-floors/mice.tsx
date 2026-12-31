import clsx from 'clsx';
import Link from 'next/link';
import React from 'react';

import {
  TableRegion,
  firstThClasses,
  mousePath,
  rowHeaderClasses,
  tdClasses,
  thClasses,
} from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { PageLink } from '@/components/page-link';
import { percent } from '@/lib/catch-rate/percent';
import { CHEESE, FLOOR_MICE, LOCATION, SHADE, TOTAL_ECLIPSE } from '@/lib/valour-rift-mice';
import { BANDS, bandIndex, floorType, type NormalFloorType } from '@/lib/valour-rift-tower';
import { formatNumber } from '@/utils';

import type { FloorsData } from './data';

const BAND_LABELS = ['floors 1–7', 'floors 9–15', 'floors 17–23', 'floor 25 and up'];

const OWN = new Set(Object.values(FLOOR_MICE).flatMap(({ normal, champion }) => [normal, champion]));

/** The catch rate estimator, set to the tower stage for a floor. */
export function estimatorLink(floor: number, umbra: boolean) {
  const type = floorType(floor);
  const stage =
    type === 'Eclipse'
      ? (umbra ? 'Umbra ' : '') + 'Eclipse'
      : (umbra ? 'Umbra ' : '') + BANDS[bandIndex(floor)] + ' - ' + type;
  return '/catch-rate-estimator?' + new URLSearchParams({ location: LOCATION, stage, cheese: CHEESE });
}

function Minluck({ value }: { value?: number }) {
  return <>{value === undefined ? 'Can’t be caught' : formatNumber(value)}</>;
}

/** Each upcoming floor's own mice, and the mice every floor in the band shares, with Rift minlucks. */
export function FloorMice({ data, start, umbra }: { data: FloorsData; start: number; umbra: boolean }) {
  const pools = umbra ? data.pools.umbra : data.pools.plain;
  const floors = Array.from({ length: 8 }, (_, i) => start + i);
  // From an Eclipse floor, the floors that follow are the next band's.
  const band = bandIndex(start % 8 === 0 ? start + 1 : start);
  const shared = pools[band].filter(({ slot }) => slot !== 'normal' && slot !== 'champion' && !OWN.has(slot));
  const mouse = (type: string) => data.mice[type] ?? { name: type };
  const name = (type: string) => (
    <Link href={mousePath(type)} className="font-medium hover:underline">
      {mouse(type).name}
    </Link>
  );

  return (
    <section aria-labelledby="floor-mice" className="mt-8">
      <h2 id="floor-mice" className={styles.subheading}>
        Mice on floors {formatNumber(start)}–{formatNumber(start + 7)}
      </h2>
      <p className="mt-1 text-sm text-(--muted)">
        Every Valour Rift mouse needs a Rift trap. Attraction is from MH-Tools’ records for Gauntlet String Cheese
        {umbra ? ' with Ultimate Umbra' : ''}.
      </p>
      <TableRegion label="Each floor’s own mice" className="mt-3">
        <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Floor
              </th>
              <th scope="col" className={clsx(thClasses, 'text-left')}>
                Mouse
              </th>
              <th scope="col" className={thClasses}>
                Attraction
              </th>
              <th scope="col" className={thClasses}>
                Rift minluck
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {floors.flatMap((floor) => {
              const type = floorType(floor);
              const rows: { type: string; rate: number }[] =
                type === 'Eclipse'
                  ? [{ type: umbra ? TOTAL_ECLIPSE : SHADE, rate: 1 }]
                  : pools[bandIndex(floor)]
                      .filter(({ slot }) => slot === 'normal' || slot === 'champion')
                      .map(({ slot, rate }) => ({
                        type: FLOOR_MICE[type as NormalFloorType][slot as 'normal' | 'champion'],
                        rate,
                      }));
              return rows.map((row, i) => (
                <tr key={floor + row.type}>
                  {i === 0 && (
                    <th scope="row" rowSpan={rows.length} className={clsx(rowHeaderClasses, 'align-top')}>
                      {formatNumber(floor)} ({type})
                      <span className="block text-xs">
                        <PageLink href={estimatorLink(floor, umbra)}>Catch rates</PageLink>
                      </span>
                    </th>
                  )}
                  <td data-label="Mouse" className={clsx(tdClasses, 'text-left')}>
                    {name(row.type)}
                  </td>
                  <td data-label="Attraction" className={tdClasses}>
                    {percent(row.rate * 100)}
                  </td>
                  <td data-label="Rift minluck" className={tdClasses}>
                    <Minluck value={mouse(row.type).minluck} />
                  </td>
                </tr>
              ));
            })}
          </tbody>
        </table>
      </TableRegion>

      <h3 className={clsx(styles.subheading, 'mt-6')}>Shared by {BAND_LABELS[band]}</h3>
      <TableRegion label="Mice on every floor" className="mt-3">
        <table className={clsx(styles.rows, 'min-w-full divide-y divide-zinc-200 dark:divide-zinc-800')}>
          <thead className="bg-zinc-50 dark:bg-zinc-800/50">
            <tr>
              <th scope="col" className={firstThClasses}>
                Mouse
              </th>
              <th scope="col" className={thClasses}>
                Attraction
              </th>
              <th scope="col" className={thClasses}>
                Rift minluck
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {shared.map(({ slot, rate }) => (
              <tr key={slot}>
                <th scope="row" className={rowHeaderClasses}>
                  {name(slot)}
                </th>
                <td data-label="Attraction" className={tdClasses}>
                  {percent(rate * 100)}
                </td>
                <td data-label="Rift minluck" className={tdClasses}>
                  <Minluck value={mouse(slot).minluck} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </section>
  );
}
