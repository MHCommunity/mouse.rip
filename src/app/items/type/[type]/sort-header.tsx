'use client';

import { ChevronDownIcon, ChevronUpDownIcon, ChevronUpIcon } from '@heroicons/react/16/solid';
import clsx from 'clsx';

import type { Sort } from '@/lib/item-table';

/** A column header that sorts the table: a button inside the cell, with the cell telling screen readers the order. */
export function SortHeader<K extends string>({
  column,
  label,
  sort,
  onSort,
  align = 'right',
  className,
}: {
  column: K;
  label: string;
  sort: Sort<K>;
  onSort: (key: K) => void;
  align?: 'left' | 'right';
  className?: string;
}) {
  const active = sort.key === column;
  const Icon = !active ? ChevronUpDownIcon : sort.dir === 'asc' ? ChevronUpIcon : ChevronDownIcon;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
      className={clsx('p-0 font-medium', align === 'right' ? 'text-right' : 'text-left', className)}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        onFocus={(event) => {
          // Browsers may consider a sliver of the next column visible when tabbing sideways.
          if (event.currentTarget.matches(':focus-visible')) {
            event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
          }
        }}
        className={clsx(
          'inline-flex min-h-10 w-full items-center gap-1 px-3 py-2 whitespace-nowrap hover:text-zinc-950 focus-visible:outline-offset-[-2px] dark:hover:text-white',
          align === 'right' && 'justify-end',
          active && 'text-zinc-950 dark:text-white',
        )}
      >
        {label}
        <Icon aria-hidden="true" className={clsx('size-4 shrink-0', !active && 'opacity-40')} />
      </button>
    </th>
  );
}
