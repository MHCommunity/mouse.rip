import { ArchiveStats } from './archive-stats';
import { useState } from 'react';
import { HuntChart } from './history-chart';
import { SectionHeading } from '@/components/section-heading';
import { HEADLINE_PANEL } from '@/components/panel';
import { NativeSelect } from '@/components/ui/native-select';
import { exportMonths, type HuntArchive } from '@/lib/hunt-archive';

const monthName = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const number = new Intl.NumberFormat('en-US');
const columns = 'grid grid-cols-[5rem_1fr_1fr] sm:grid-cols-[5rem_1fr_7rem_7rem_8rem] items-center gap-x-3 gap-y-1';

export function Overview({ archive, active }: { archive: HuntArchive; active: boolean }) {
  const { coverage, counts } = archive;
  const years = [...new Set(coverage.months.map((m) => m.month.slice(0, 4)))].reverse();
  const [year, setYear] = useState(years.length > 1 ? 'recent' : years[0]);
  const rows = year === 'recent' ? coverage.months.slice(-12) : coverage.months.filter((m) => m.month.startsWith(year));
  const max = Math.max(1, ...rows.map((m) => m.hunts));
  const days = coverage.months.reduce((sum, m) => sum + m.observed_days, 0);

  return (
    <div className={HEADLINE_PANEL + ' p-4 sm:p-6'}>
      <dl className="grid gap-2 border-b border-(--line) pb-5 sm:grid-cols-3 sm:gap-4">
        {(
          [
            ['Contributed hunts', counts.hunts],
            ['Successful catches', counts.catches],
            ['Days with records', days],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-2 sm:block">
            <dt className="text-sm text-(--muted)">{label}</dt>
            <dd className="text-lg font-semibold text-(--heading) tabular-nums sm:mt-1 sm:text-3xl">
              {number.format(n)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 border-b border-(--line) pb-5">
        <HuntChart months={coverage.months} />
      </div>
      {archive.overview && <ArchiveStats archive={archive} active={active} />}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <SectionHeading>Monthly hunts</SectionHeading>
        <NativeSelect aria-label="Year or recent months" value={year} onChange={(e) => setYear(e.target.value)}>
          {years.length > 1 && (
            <option value="recent">{coverage.months.length > 12 ? 'Latest 12 months' : 'All months'}</option>
          )}
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </NativeSelect>
      </div>
      <p className="mt-2 text-sm text-(--muted)">
        Each bar shows contributed hunts. Catches include only hunts with a recorded mouse.
      </p>
      <div className="mt-4 text-sm tabular-nums">
        <div aria-hidden="true" className={columns + ' pb-2 text-right font-medium text-(--muted)'}>
          <span className="text-left">Month</span>
          <span className="hidden sm:block" />
          <span>Hunts</span>
          <span>Catches</span>
          <span className="hidden sm:block">Days recorded</span>
        </div>
        <ul aria-label={year === 'recent' ? 'Recent monthly hunts' : 'Monthly hunts in ' + year}>
          {rows.map((m) => {
            const date = new Date(m.month + '-01T00:00:00Z');
            const totalDays = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
            return (
              <li className={columns + ' border-t border-(--line) py-2 text-right'} key={m.month}>
                <span className="text-left font-medium">{monthName.format(date)}</span>
                {m.observed_days ? (
                  <>
                    <div
                      className="col-span-3 row-start-2 my-1 h-2 overflow-hidden rounded-full bg-(--wash) sm:col-span-1 sm:row-auto sm:h-3"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full min-w-px rounded-full bg-(--primary)"
                        style={{ width: (m.hunts * 100) / max + '%' }}
                      />
                    </div>
                    <span>
                      <span className="sr-only">Hunts </span>
                      {number.format(m.hunts)}
                    </span>
                    <span>
                      <span className="sr-only">Catches </span>
                      {number.format(m.catches)}
                    </span>
                    <span
                      className={
                        'col-span-3 text-xs sm:col-span-1 sm:text-sm ' +
                        (m.partial ? 'font-semibold text-(--link)' : 'text-(--muted)')
                      }
                    >
                      {m.partial && 'Partial, '}
                      {m.observed_days}/{totalDays} <span className="sm:sr-only">days recorded</span>
                    </span>
                  </>
                ) : (
                  <span className="col-span-2 text-(--muted) sm:col-span-4">No records</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-(--line) pt-4 text-sm">
        <span>Download displayed months</span>
        {(['csv', 'json'] as const).map((format) => (
          <a
            key={format}
            className="tap-area source-link"
            download={`mhct-hunts-${rows[0].month}-to-${rows[rows.length - 1].month}.${format}`}
            href={`data:${format === 'csv' ? 'text/csv' : 'application/json'};charset=utf-8,${encodeURIComponent(exportMonths(archive, rows, format))}`}
          >
            {format.toUpperCase()}
          </a>
        ))}
      </div>
      {coverage.missing_days.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer py-2 font-semibold">
            Dates without records ({coverage.missing_days.length})
          </summary>
          <p className="text-(--muted)">{coverage.missing_days.join(', ')}</p>
        </details>
      )}
    </div>
  );
}
