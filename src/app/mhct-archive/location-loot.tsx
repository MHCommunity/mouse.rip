import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { LoadFailed } from '@/components/load-failed';
import { Button } from '@/components/ui/button';
import { clearExploreLink, locationsHash, trendHash, type PlaceDraft, type PlaceSelection } from '@/lib/archive-link';
import {
  exportLocationLoot,
  locationLootSql,
  matchingLoot,
  mouseLoot,
  type LocationDrop,
} from '@/lib/archive-locations';
import { MIN_SAMPLE } from '@/lib/attraction';
import type { HuntArchive } from '@/lib/hunt-archive';
import type { Choices } from './explore';
import { formatRate } from './month-format';

const pageSize = 20;
const count = new Intl.NumberFormat('en-US');
const names = (options: PickerOption[]) => new Map(options.map(({ value, name }) => [Number(value), name]));
type Props = {
  onSql: (draft: PlaceDraft) => void;
  archive: HuntArchive;
  indexes: Choices;
  initial?: PlaceSelection;
  active: boolean;
};

export function LocationLoot({ archive, indexes, initial, active, onSql }: Props) {
  const [mouse, setMouse] = useState(String(initial?.mouse ?? ''));
  const [selection, setSelection] = useState(initial);
  const [rows, setRows] = useState<LocationDrop[] | 'failed'>();
  const [attempt, retry] = useState(0);
  const requested = selection?.mouse;
  useEffect(() => {
    if (requested === undefined) return;
    const controller = new AbortController();
    mouseLoot(archive, requested, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setRows(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRows('failed');
      });
    return () => controller.abort();
  }, [archive, requested, attempt]);
  function clear() {
    setRows(undefined);
    setSelection(undefined);
    clearExploreLink();
  }
  return (
    <>
      <p className="text-sm text-(--muted)">
        Find items a mouse dropped across the whole archive, including at retired locations. All setups are combined.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        <ItemPicker
          label="Mouse"
          value={mouse}
          options={indexes.mouse.filter((option) => option.value !== 'all')}
          required
          onChange={(value) => {
            clear();
            setMouse(value);
          }}
        />
        {selection &&
          Array.isArray(rows) &&
          rows.length > 0 &&
          (['location', 'item'] as const).map((field) => (
            <ItemPicker
              key={field}
              label={field === 'location' ? 'Location' : 'Loot item'}
              placeholder={field === 'location' ? 'All locations' : 'All items'}
              options={indexes[field]}
              clearable
              value={String(selection[field] ?? '')}
              onChange={(value) =>
                setSelection({ ...selection, [field]: value === '' ? undefined : Number(value), page: 1 })
              }
            />
          ))}
      </div>
      {!selection ? (
        <Button disabled={!mouse} onClick={() => setSelection({ mouse: Number(mouse) })}>
          Show loot
        </Button>
      ) : !rows ? (
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={clear}>
            Cancel
          </Button>
          <p role="status">Loading mouse loot…</p>
        </div>
      ) : rows === 'failed' ? (
        <LoadFailed
          retry={() => {
            setRows(undefined);
            retry(attempt + 1);
          }}
        >
          Couldn’t load mouse loot for this snapshot.
        </LoadFailed>
      ) : (
        <Results
          onSql={onSql}
          archive={archive}
          indexes={indexes}
          active={active}
          selection={selection}
          rows={rows}
          change={setSelection}
        />
      )}
    </>
  );
}

function Results({
  onSql,
  archive,
  indexes,
  active,
  selection,
  rows,
  change,
}: Props & { selection: PlaceSelection; rows: LocationDrop[]; change: (selection: PlaceSelection) => void }) {
  const { mouse, item, location } = selection;
  const matches = useMemo(() => matchingLoot(rows, { mouse, item, location }), [rows, mouse, item, location]);
  const items = useMemo(() => names(indexes.item), [indexes]);
  const places = useMemo(() => names(indexes.location), [indexes]);
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(selection.page ?? 1, pages);
  const start = (page - 1) * pageSize;
  const visible = matches.slice(start, start + pageSize);
  // Publish the visible selection before a following link can change the hash.
  useLayoutEffect(() => {
    if (!active) return;
    const hash = locationsHash(archive, { ...selection, page });
    if (hash !== window.location.hash) window.history.replaceState(window.history.state, '', hash);
  }, [archive, active, selection, page]);
  if (!matches.length) return <p role="status">No positive drops were recorded for this selection.</p>;
  const filename = 'mhct-mouse-loot-' + mouse + '-' + (location ?? 'all') + '-' + (item ?? 'all');
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p role="status">
          {start + 1}–{start + visible.length} of {count.format(matches.length)} results
        </p>
        {pages > 1 && (
          <div className="flex gap-2">
            <Button variant="outline" disabled={page === 1} onClick={() => change({ ...selection, page: page - 1 })}>
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={page === pages}
              onClick={() => change({ ...selection, page: page + 1 })}
            >
              Next
            </Button>
          </div>
        )}
      </div>
      <p className="text-sm text-(--muted)">
        Locations with the most catches come first. Each rate counts catches with the item out of all catches of this
        mouse there. Only recorded drops appear. Fewer than {MIN_SAMPLE} catches is a small sample.
      </p>
      <ul aria-label="Loot by location" className="divide-y divide-(--line) text-sm">
        {visible.map((row) => {
          const { mhct_location_id: place, mhct_loot_id: loot, catches, drop_hunts, total_quantity } = row;
          const itemName = items.get(loot) ?? 'Unknown item';
          const placeName = places.get(place) ?? 'Unknown location';
          const query = { mouse, location: place, item: loot };
          return (
            <li
              key={place + '-' + loot}
              className="grid items-center gap-2 py-3 wrap-anywhere sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_auto]"
            >
              <div>
                <strong>{placeName}</strong>
                <p className="text-xs text-(--muted)">MHCT {place}</p>
              </div>
              <div>
                <strong>{itemName}</strong>
                <p className="text-xs text-(--muted)">
                  MHCT {loot} · {count.format(total_quantity)} total
                </p>
              </div>
              <div className="tabular-nums">
                <strong>{formatRate((100 * drop_hunts) / catches)}</strong> · {count.format(drop_hunts)} of{' '}
                {count.format(catches)} {catches === 1 ? 'catch' : 'catches'}
                {catches < MIN_SAMPLE && <span className="text-(--muted)"> · Small sample</span>}
                <p className="text-xs text-(--muted)">
                  Drops from {row.first_seen} to {row.last_seen}
                </p>
              </div>
              <a
                className="tap-area justify-self-start source-link"
                aria-label={'Monthly trend for ' + itemName + ' at ' + placeName}
                href={trendHash(archive, { query, period: { start: 0, end: archive.coverage.months.length - 1 } })}
              >
                Monthly trend
              </a>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        Download all matching results
        {(['csv', 'json'] as const).map((format) => (
          <a
            key={format}
            className="tap-area source-link"
            download={filename + '.' + format}
            href={
              'data:' +
              (format === 'csv' ? 'text/csv' : 'application/json') +
              ';charset=utf-8,' +
              encodeURIComponent(exportLocationLoot(archive, matches, format))
            }
          >
            {format.toUpperCase()}
          </a>
        ))}
        <a
          className="tap-area source-link"
          download={filename + '.sql'}
          href={'data:text/plain;charset=utf-8,' + encodeURIComponent(locationLootSql(archive, selection))}
        >
          DuckDB SQL
        </a>
        <Button variant="outline" onClick={() => onSql({ places: { ...selection, page } })}>
          Open in SQL editor
        </Button>
      </div>
    </>
  );
}
