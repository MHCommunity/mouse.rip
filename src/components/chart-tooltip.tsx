import type { CSSProperties } from 'react';
import styles from './chart-tooltip.module.css';

type Props = {
  x: number;
  y: number;
  date: string;
  values: { label: string; value: string; color: string }[];
};

export function ChartTooltip({ x, y, date, values }: Props) {
  return (
    <div
      className="@container pointer-events-none absolute inset-0 z-10"
      style={{ '--x': x * 100 + 'cqw', '--y': y * 100 + '%' } as CSSProperties}
    >
      <div
        role="tooltip"
        data-left={x > 0.5}
        data-above={y > 0.5}
        className={
          styles.tip +
          ' rounded-md border border-(--line) bg-(--panel) px-2.5 py-2 text-xs leading-snug text-(--heading) tabular-nums shadow-sm sm:text-sm'
        }
      >
        <div className="mb-1 font-semibold">{date}</div>
        {values.map(({ label, value, color }, i) => (
          <div key={i} className="flex items-baseline gap-1.5">
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
            <span className="wrap-anywhere">
              {label}: <span className="font-medium">{value}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
