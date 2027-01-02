import { useEffect, useState } from 'react';
import { SectionHeading } from '@/components/section-heading';
import { NativeSelect } from '@/components/ui/native-select';
import { Input } from '@/components/ui/input';
import { locationsHash, lookupHash } from '@/lib/archive-link';
import { archiveStats, type Stats } from '@/lib/archive-overview';
import { readSnapshotFile, type HuntArchive } from '@/lib/hunt-archive';
import { Timeline } from './history-chart';
import { formatRate } from './month-format';

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format;
const date = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const day = (value: string) => date.format(new Date(value));
const panel = 'space-y-3 border-b border-(--line) py-5 text-sm';
const metrics = {
  rate: {
    title: 'Catch rate',
    caption: 'Successful catches divided by encounters. Hunts without an attraction are excluded.',
  },
  contributors: {
    title: 'Weekly contributors',
    caption: 'Average number of distinct contributors per week. Weeks belong to the year in which they start.',
  },
  hunts: {
    title: 'Hunts per contributor',
    caption: 'Weekly hunts divided by weekly contributors, weighted by the number of contributors each week.',
  },
  luck: { title: 'Average luck', caption: 'Average total luck across hunts that recorded it.' },
};

function YearChart({ stats }: { stats: Stats }) {
  const [metric, setMetric] = useState<keyof typeof metrics>('rate');
  const { annual, comparisons } = stats;
  if (!annual.length) return null;
  const describe = (index: number) => {
    const y = annual[index],
      value = y[metric];
    if (value === null) return 'No records';
    if (metric === 'rate')
      return formatRate(value) + ' · ' + number(y.catches) + ' of ' + number(y.encounters) + ' encounters';
    return (
      number(value) + ' · ' + (metric === 'luck' ? y.observed_days + ' days recorded' : y.weeks + ' complete weeks')
    );
  };
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionHeading>Yearly trends</SectionHeading>
        <NativeSelect
          aria-label="Yearly metric"
          value={metric}
          onChange={(e) => setMetric(e.target.value as keyof typeof metrics)}
        >
          {Object.entries(metrics).map(([key, { title }]) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
        </NativeSelect>
      </div>
      <Timeline
        key={metric}
        annual={metrics[metric]}
        rows={annual}
        metric={metric === 'rate' ? 'rates' : 'counts'}
        series={[{ label: metrics[metric].title, values: annual.map((y) => y[metric]), describe }]}
      />
      <p className="text-(--muted)">
        Only calendar years within the archive are shown. Some dates may have no submissions.
      </p>
      {metric === 'rate' && comparisons.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold text-(--heading)">
            How did catches change for the same mice in the same locations?
          </h3>
          {comparisons.map((c) => {
            const delta = c.after - c.before;
            return (
              <p key={c.from_year} className="tabular-nums">
                {c.from_year} to {c.to_year} ·{' '}
                <strong>
                  {formatRate(c.before)} → {formatRate(c.after)}
                </strong>{' '}
                ({delta > 0 ? '+' : ''}
                {number(delta)} percentage points) across {number(c.pairs)} mouse and location pairs.
              </p>
            );
          })}
          <p className="text-(--muted)">
            Each pair had at least 100 encounters in both years. Both rates use the earlier year’s mix of encounters.
            Equipment, events and the people contributing can still change.
          </p>
        </div>
      )}
    </section>
  );
}

function Activity({ stats }: { stats: Stats }) {
  const [players, setPlayers] = useState('20000');
  const { weeks } = stats;
  const recent = weeks.at(-1);
  if (!recent) return null;
  const busiest = weeks.reduce((a, b) => (a.hunts >= b.hunts ? a : b));
  const peak = weeks.reduce((a, b) => ((a.contributors ?? 0) >= (b.contributors ?? 0) ? a : b));
  const n = Number(players);
  const valid = Number.isSafeInteger(n) && n >= (recent.contributors ?? 1);
  return (
    <section className={panel}>
      <SectionHeading>Weekly activity</SectionHeading>
      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          ['Most hunts', number(busiest.hunts), busiest.monday],
          ['Most contributors', peak.contributors ? number(peak.contributors) : 'Unknown', peak.monday],
          ['Latest complete week', number(recent.hunts) + ' hunts', recent.monday],
        ].map(([title, value, monday]) => (
          <div key={title}>
            <dt className="text-(--muted)">{title}</dt>
            <dd className="text-xl font-semibold text-(--heading) tabular-nums">{value}</dd>
            <dd>Week of {day(monday)}</dd>
          </div>
        ))}
      </dl>
      {recent.contributors && peak.contributors && (
        <div className="grid items-center gap-3 rounded-xl bg-(--wash) p-4 sm:grid-cols-[12rem_1fr]">
          <label className="font-medium">
            Weekly active players
            <Input
              className="mt-1"
              type="number"
              min={recent.contributors}
              value={players}
              aria-invalid={!valid}
              onChange={(e) => setPlayers(e.target.value)}
            />
          </label>
          <div aria-live="polite">
            {valid ? (
              <p>
                The latest week had <strong>{number(recent.contributors)} contributors</strong>, or{' '}
                {formatRate((100 * recent.contributors) / n)} of that player count. At the same share, the peak
                contributor week would represent{' '}
                <strong>
                  about {number(Math.round((n * peak.contributors) / recent.contributors / 100) * 100)} active players
                </strong>
                .
              </p>
            ) : (
              <p>Enter a whole number of at least {number(recent.contributors)} players.</p>
            )}
          </div>
        </div>
      )}
      <p className="text-(--muted)">
        Weeks run Monday through Sunday UTC and need records on all seven days. Contributor counts require complete
        contributor data.{' '}
        {recent.contributors &&
          'The player count is an editable assumption. Participation in MHCT may change, so this cannot establish the game’s peak.'}
      </p>
    </section>
  );
}

const dropPercent = new Intl.NumberFormat('en-US', { style: 'percent', maximumSignificantDigits: 4 });

function DropRates({ stats, archive }: { stats: Stats; archive: HuntArchive }) {
  const [mode, setMode] = useState(stats.likely_mouse_drops ? 'mouse' : stats.regular_drop_rate ? 'regular' : 'all');
  const rows =
    (mode === 'mouse'
      ? stats.likely_mouse_drops
      : mode === 'regular'
        ? stats.regular_drop_rate
        : stats.lowest_drop_rate) ?? [];
  return (
    <section aria-labelledby="lowest-drop-rates" className="space-y-2 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="lowest-drop-rates" className="font-semibold text-(--heading)">
          Lowest observed drop rates
        </h3>
        {(stats.regular_drop_rate || stats.likely_mouse_drops) && (
          <NativeSelect aria-label="Drop rate ranking" value={mode} onChange={(e) => setMode(e.target.value)}>
            {stats.likely_mouse_drops && <option value="mouse">Likely mouse drops</option>}
            {stats.regular_drop_rate && <option value="regular">Filtered loot by item</option>}
            <option value="all">All loot by item</option>
          </NativeSelect>
        )}
      </div>
      {mode === 'mouse' ? (
        <>
          <p className="text-(--muted)">
            Each row counts catches of one mouse in one location. The archive records what dropped, but can’t confirm
            the cause. Small samples can change the order.
          </p>
          <details className="text-(--muted)">
            <summary className="cursor-pointer text-(--link)">How we identify likely mouse drops</summary>
            <p className="mt-2">
              We start with filtered loot and skip Dragon Nest materials such as Kalor’ignis Rib. The item must appear
              with this mouse here in at least five months, across multiple bases and charm choices. The pair must
              account for at least 10% of the item’s filtered drops.
            </p>
            <p className="mt-2">
              Stage combinations with a drop must cover at least 90% of the pair’s catches. We include every catch in
              the rate, including catches without loot. These rules can miss new or very rare drops and can still
              include bonuses.
            </p>
            <p className="mt-2">
              Filtered loot excludes event mice and areas, known event items, items without a catalog match, items
              capped at one and items with at least half their drops from event mice or areas.
            </p>
          </details>
        </>
      ) : (
        <>
          {mode === 'regular' && (
            <p className="text-(--muted)">
              We skip event mice and locations, known event items, items without a catalog match and items with an
              inventory limit of one. We also skip items with at least half their drops from event mice or locations.
            </p>
          )}
          <p className="text-(--muted)">
            For each item, we count every catch of a mouse at a location where that mouse dropped the item at least
            once. Some drops depend on equipment or timing. Item links open all recorded setups.
          </p>
        </>
      )}
      {rows.length === 0 ? (
        <p role="status">No drops match this filter.</p>
      ) : (
        <ol className="divide-y divide-(--line) rounded-xl border border-(--line) px-3 sm:px-4">
          {rows.map((row) => (
            <li
              key={'mouse_id' in row ? [row.mouse_id, row.location_id, row.id].join('/') : row.id}
              className="grid grid-cols-[1fr_auto] items-baseline gap-x-2 gap-y-1 py-3 tabular-nums sm:grid-cols-[1fr_1fr_auto]"
            >
              <div className="min-w-0 wrap-anywhere">
                <a
                  className="source-link font-medium"
                  href={
                    'mouse_id' in row
                      ? locationsHash(archive, { mouse: row.mouse_id, location: row.location_id, item: row.id })
                      : lookupHash(archive, { view: 'looter', target: row.id, per: 'catch' })
                  }
                >
                  {row.name ?? 'MHCT #' + row.id}
                  {'mouse_id' in row && (
                    <span className="sr-only">
                      {' '}
                      from {row.mouse_name ?? 'MHCT #' + row.mouse_id} at{' '}
                      {row.location_name ?? 'MHCT #' + row.location_id}
                    </span>
                  )}
                </a>
                {'mouse_id' in row && (
                  <p className="text-(--muted)">
                    {row.mouse_name ?? 'MHCT #' + row.mouse_id} · {row.location_name ?? 'MHCT #' + row.location_id}
                  </p>
                )}
              </div>
              <span className="col-span-2 row-start-2 text-(--muted) sm:col-span-1 sm:col-start-2 sm:row-start-1">
                {number(row.count)} of {number(row.catches)} catches ·{' '}
                {'mouse_id' in row
                  ? number(row.months) + ' months with drops'
                  : number(row.sources) + (row.sources === 1 ? ' pair' : ' pairs')}
              </span>
              <div className="text-right">
                <strong>{dropPercent.format(row.count / row.catches)}</strong>
                <p className="text-xs text-(--muted)">≈ 1 in {number(Math.round(row.catches / row.count))}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Records({ stats, archive }: { stats: Stats; archive: HuntArchive }) {
  const boards = [
    ['Fewest drops', stats.rarest_loot, 'looter'],
    ['Fewest catches', stats.fewest_catches, 'attraction'],
    ['Lowest catch rate', stats.lowest_catch_rate, 'attraction'],
    ['Most frequent drop', stats.common_loot, 'looter'],
    ['Most encounters', stats.most_encountered, 'attraction'],
    ['Busiest location', stats.busiest_locations, null],
  ] as const;
  return (
    <section className={panel}>
      <SectionHeading>Archive records</SectionHeading>
      <p className="text-(--muted)">
        Each item counts once per successful catch with a positive drop. Only observed items and encountered mice
        qualify. Rare sightings can reflect a short event or a new release.
      </p>
      {!!stats.lowest_drop_rate?.length && <DropRates stats={stats} archive={archive} />}
      <div className="grid items-start gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
        {boards.map(([title, rows, view]) => {
          if (!rows.length) return null;
          const render = (r: (typeof rows)[number]) => {
            const name = r.name ?? 'MHCT #' + r.id;
            return (
              <div className="py-1 wrap-anywhere">
                {view ? (
                  <a className="source-link font-semibold" href={lookupHash(archive, { view, target: r.id })}>
                    {name}
                  </a>
                ) : (
                  <strong>{name}</strong>
                )}
                <p className="tabular-nums">
                  {'catches' in r
                    ? number(r.catches) +
                      ' catches in ' +
                      number(r.count) +
                      ' encounters · ' +
                      formatRate((100 * r.catches) / r.count)
                    : number(r.count) + (view ? ' catches with a drop' : ' hunts')}
                </p>
              </div>
            );
          };
          return (
            <div key={title} className="border-t border-(--line) py-3">
              <h3 className="text-(--muted)">{title}</h3>
              {render(rows[0])}
              {rows.length > 1 && (
                <details>
                  <summary className="cursor-pointer py-1 text-(--link)">Show {rows.length - 1} more</summary>
                  {rows.slice(1).map((r) => (
                    <div key={r.id}>{render(r)}</div>
                  ))}
                </details>
              )}
            </div>
          );
        })}
      </div>
      <p>
        Busiest day · {number(stats.busiest_day.hunts)} hunts on {day(stats.busiest_day.day)} UTC.
      </p>
    </section>
  );
}

export function ArchiveStats({ archive, active }: { archive: HuntArchive; active: boolean }) {
  const [result, setResult] = useState<Stats | 'failed'>();
  useEffect(() => {
    if (!active || !archive.overview || result) return;
    const controller = new AbortController();
    const { signal } = controller;
    readSnapshotFile(archive.overview, signal)
      .then((input) => {
        if (!signal.aborted) setResult(archiveStats(input, archive));
      })
      .catch(() => {
        if (!signal.aborted) setResult('failed');
      });
    return () => controller.abort();
  }, [active, archive, result]);
  if (!result)
    return (
      <p className={panel} role="status">
        Loading trends and records…
      </p>
    );
  if (result === 'failed')
    return (
      <div className={panel} role="alert">
        Couldn’t verify trends and records.{' '}
        <button className="tap-area source-link" onClick={() => setResult(undefined)}>
          Try again
        </button>
      </div>
    );
  return (
    <>
      {result.encounters > 0 && (
        <p className="mt-4 text-sm">
          Across the archive, <strong>{formatRate((100 * archive.counts.catches) / result.encounters)}</strong> of{' '}
          {number(result.encounters)} encounters ended in a catch.{' '}
          {result.last_failed_attraction &&
            'The last recorded failed attraction was on ' +
              day(result.last_failed_attraction) +
              '. Reporting may have changed since then.'}
        </p>
      )}
      <YearChart stats={result} />
      <Records stats={result} archive={archive} />
      <Activity stats={result} />
    </>
  );
}
