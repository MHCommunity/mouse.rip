import type { ReactNode } from 'react';
import { formatNumber } from '@/utils';

/** A disclosure takes about as much space as a single remaining entry. */
export function ListPreview<T>({
  rows,
  limit,
  label,
  render,
  children,
}: {
  rows: T[];
  limit: number;
  label: string;
  render: (rows: T[]) => ReactNode;
  children?: ReactNode;
}) {
  if (rows.length <= limit + 1) return render(rows);
  return (
    <>
      {render(rows.slice(0, limit))}
      <details className="group mt-1 text-sm">
        <summary className="inline-flex min-h-9 cursor-pointer items-center font-medium text-(--plum) hover:underline">
          <span className="group-open:hidden">Show {formatNumber(rows.length - limit)} more</span>
          <span className="hidden group-open:inline">Show fewer</span>
          <span className="sr-only"> in {label}</span>
        </summary>
        {render(rows.slice(limit))}
        {children}
      </details>
    </>
  );
}
