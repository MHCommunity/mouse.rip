import { useEffect, useState } from 'react';
import { ItemPicker } from '@/components/item-picker';
import { LoadFailed } from '@/components/load-failed';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { MIN_SAMPLE } from '@/lib/attraction';
import { eventLoot, eventLootSql, type ArchiveEvent } from '@/lib/archive-events';
import { clearExploreLink, eventHash, type EventDraft, type EventSelection } from '@/lib/archive-link';
import { exportArchiveRows, readSnapshotFile, type HuntArchive } from '@/lib/hunt-archive';
import type { Choices } from './explore';
import { formatRate, monthLabel } from './month-format';

type Results = ReturnType<typeof eventLoot>;
type Props = {
  archive: HuntArchive;
  events: ArchiveEvent[];
  indexes: Choices;
  initial?: EventSelection;
  onSql: (draft: EventDraft) => void;
  active: boolean;
};

export function EventLoot({ archive, events, indexes, initial, active, onSql }: Props) {
  const [values, setValues] = useState({
    event: initial?.event ?? events[0].id,
    location: String(initial?.location ?? ''),
    item: String(initial?.item ?? ''),
  });
  const [query, setQuery] = useState(initial);
  const [result, setResult] = useState<Results | 'failed'>();
  const selected = events.find((e) => e.id === values.event)!;
  useEffect(() => {
    if (!active || !query) return;
    if (result) {
      if (result !== 'failed') window.history.replaceState(window.history.state, '', eventHash(archive, query));
      return;
    }
    const controller = new AbortController();
    const part = archive.daily_loot?.find((f) => f.location === query.location);
    const source = part ? readSnapshotFile(part, controller.signal) : Promise.resolve([]);
    source
      .then((data) => {
        if (!controller.signal.aborted) setResult(eventLoot(archive, selected, query.item, data));
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult('failed');
      });
    return () => controller.abort();
  }, [active, archive, query, result, selected]);
  function clear() {
    setQuery(undefined);
    setResult(undefined);
    clearExploreLink();
  }
  function change(field: keyof typeof values, value: string) {
    clear();
    setValues({ ...values, [field]: value });
  }
  function run() {
    setResult(undefined);
    setQuery({
      event: selected.id,
      dates: selected.dates,
      location: Number(values.location),
      item: Number(values.item),
    });
  }
  return (
    <>
      <p className="text-sm text-(--muted)">
        Compare one item at the same location each season. Search by name or MHCT ID, including retired locations.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="grid gap-1 text-sm font-medium">
          Event
          <NativeSelect value={values.event} onChange={(e) => change('event', e.target.value)}>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        {(['location', 'item'] as const).map((field) => (
          <ItemPicker
            key={field}
            label={field === 'location' ? 'Location' : 'Loot item'}
            options={indexes[field]}
            value={values[field]}
            onChange={(value) => change(field, value)}
            required
          />
        ))}
      </div>
      {!query ? (
        <Button disabled={!values.item || !values.location} onClick={run}>
          Compare seasons
        </Button>
      ) : !result ? (
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={clear}>
            Cancel
          </Button>
          <p role="status">Loading daily drops…</p>
        </div>
      ) : result === 'failed' ? (
        <LoadFailed retry={run}>Couldn’t load daily drops for this snapshot.</LoadFailed>
      ) : (
        <SeasonResults rows={result} query={query} archive={archive} onSql={onSql} />
      )}
    </>
  );
}

function SeasonResults({
  rows,
  query,
  archive,
  onSql,
}: {
  rows: Results;
  query: EventSelection;
  archive: HuntArchive;
  onSql: Props['onSql'];
}) {
  const filename = 'mhct-' + query.event + '-' + query.location + '-' + query.item;
  function download(format: 'csv' | 'json') {
    const data = rows.flatMap((season) =>
      [season, ...season.months].map((row, i) => ({
        snapshot_id: archive.snapshot_id,
        event: query.event,
        mhct_location_id: query.location,
        mhct_loot_id: query.item,
        season_start: season.start,
        period: i ? 'month' : 'season',
        start: row.start,
        end: row.end,
        observed_days: row.observed_days,
        calendar_days: row.calendar_days,
        catches: row.catches,
        drop_hunts: row.drop_hunts,
        total_quantity: row.total_quantity,
        drop_likelihood: row.drop_likelihood,
      })),
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([exportArchiveRows(data, format)], { type: format === 'csv' ? 'text/csv' : 'application/json' }),
    );
    a.download = filename + '.' + format;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-4">
        <h3 className="mr-auto font-semibold">Drop rate by season</h3>
        {(['csv', 'json'] as const).map((format) => (
          <button key={format} className="tap-area source-link" onClick={() => download(format)}>
            Download {format.toUpperCase()}
          </button>
        ))}
        <a
          className="tap-area source-link"
          download={filename + '.sql'}
          href={'data:text/plain;charset=utf-8,' + encodeURIComponent(eventLootSql(archive, query))}
        >
          DuckDB SQL
        </a>
        <Button variant="outline" onClick={() => onSql({ event: query })}>
          Open in SQL editor
        </Button>
      </div>
      <p className="text-(--muted)">
        Each catch with this item counts once. Rates include every mouse and setup at this location, regular loot and
        overlapping events. Both event dates count as full UTC days, so some catches can fall outside event hours.
      </p>
      <p className="text-(--muted)">
        Open a season for monthly counts. Partial seasons use only days with archive records.
      </p>
      <div className="divide-y">
        {rows.map((row) => (
          <details key={row.start}>
            <summary className="cursor-pointer py-3">
              <span className="font-semibold">{row.name}</span>
              <PeriodStats row={row} />
            </summary>
            <ul className="space-y-3 pb-4 pl-4">
              {row.months.map((month) => (
                <li key={month.start}>
                  <strong>{monthLabel({ month: month.start.slice(0, 7) })}</strong>
                  <PeriodStats row={month} />
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
}

function PeriodStats({ row }: { row: Results[number]['months'][number] }) {
  const { start, end, observed_days, calendar_days, catches, drop_hunts, total_quantity, drop_likelihood } = row;
  return (
    <span className="mt-1 grid gap-1 tabular-nums md:grid-cols-[1fr_auto]">
      <span className="text-(--muted)">
        {start} to {end} · {observed_days === calendar_days ? 'Complete' : observed_days ? 'Partial' : 'Missing'} (
        {observed_days}/{calendar_days} days)
      </span>
      {catches === null ? (
        <span>No archive records</span>
      ) : !catches ? (
        <span>No catches</span>
      ) : (
        <span>
          <strong>{formatRate(drop_likelihood!)}</strong> · {drop_hunts?.toLocaleString('en-US')} of{' '}
          {catches.toLocaleString('en-US')} catches · {total_quantity?.toLocaleString('en-US')} units
          {catches < MIN_SAMPLE && <small> · Small sample</small>}
        </span>
      )}
    </span>
  );
}
