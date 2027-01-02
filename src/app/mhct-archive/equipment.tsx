import { useEffect, useState } from 'react';
import { ArchivePicker } from './archive-picker';
import { LoadFailed } from '@/components/load-failed';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { loadEquipmentIndex, loadEquipment, validEquipment, type EquipmentIndex } from '@/lib/archive-equipment';
import { clearExploreLink, equipmentHash, type EquipmentDraft, type EquipmentSelection } from '@/lib/archive-link';
import { archiveChoices, namedChoices, type ArchiveMapping } from '@/lib/archive-trend';
import { MIN_SAMPLE } from '@/lib/attraction';
import { exportArchiveRows, type HuntArchive } from '@/lib/hunt-archive';
import type { Choices } from './explore';
import { formatRate, monthLabel } from './month-format';

type Props = {
  archive: HuntArchive;
  source: NonNullable<HuntArchive['equipment']>;
  indexes: Choices;
  initial?: EquipmentSelection;
  initialIndex?: EquipmentIndex;
  onSql: (draft: EquipmentDraft) => void;
  active: boolean;
};
type Results = Awaited<ReturnType<typeof loadEquipment>>;
const number = new Intl.NumberFormat('en-US');

export function Equipment(props: Props) {
  const { source, active } = props;
  const [index, setIndex] = useState<EquipmentIndex | 'failed' | undefined>(props.initialIndex);
  useEffect(() => {
    if (!active || index) return;
    const controller = new AbortController();
    loadEquipmentIndex(source, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setIndex(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setIndex('failed');
      });
    return () => controller.abort();
  }, [active, index, source]);
  if (index === 'failed')
    return <LoadFailed retry={() => setIndex(undefined)}>Couldn’t load equipment names.</LoadFailed>;
  if (!index) return <p role="status">Loading equipment…</p>;
  return <EquipmentForm {...props} index={index} />;
}

function useEquipmentOptions(rows: EquipmentIndex['traps'], kind: 'trap' | 'base', snapshot: string, active: boolean) {
  const [mappings, setMappings] = useState<Map<number, ArchiveMapping>>();
  useEffect(() => {
    if (!active || mappings) return;
    const controller = new AbortController();
    archiveChoices(kind === 'trap' ? 'traps' : 'bases', snapshot, controller.signal)
      .then((choices) => {
        if (controller.signal.aborted) return;
        const matches = new Map<number, ArchiveMapping>();
        for (const { value, mapping } of choices) if (mapping) matches.set(Number(value), mapping);
        setMappings(matches);
      })
      // Equipment names still work when an older snapshot has no game mappings.
      .catch(() => {});
    return () => controller.abort();
  }, [active, kind, snapshot, mappings]);

  return [
    { value: 'any', name: 'All ' + kind + 's' },
    { value: 'unknown', name: 'Unknown ' + kind },
    ...namedChoices(new Map(rows.map(({ id, name }) => [id, name?.trim() || 'Unknown'])), mappings),
  ];
}
const gear = (value: string) => (value === 'unknown' || value === 'any' ? value : Number(value));
const base = (value: string) => (value === 'except-gift' ? value : gear(value));

function EquipmentForm({ archive, index, initial, indexes, active, onSql }: Props & { index: EquipmentIndex }) {
  const { months } = archive.coverage;
  const [values, setValues] = useState({
    mouse: String(initial?.mouse ?? ''),
    location: String(initial?.location ?? ''),
    item: String(initial?.item ?? ''),
    from: initial?.from ?? months[0].month,
    through: initial?.through ?? months[months.length - 1].month,
    trap: String(initial?.trap ?? 'any'),
    base: String(initial?.base ?? 'any'),
    compareTrap: String(initial?.compareTrap ?? 'any'),
    compareBase: String(initial?.compareBase ?? (index.gift_base_id === null ? 'any' : 'except-gift')),
  });
  const [query, setQuery] = useState(initial);
  const [result, setResult] = useState<Results | 'failed'>();
  const invalid = query && !validEquipment(index, query);
  useEffect(() => {
    if (!active || !query || invalid) return;
    if (result) {
      if (result !== 'failed') window.history.replaceState(window.history.state, '', equipmentHash(archive, query));
      return;
    }
    const controller = new AbortController();
    loadEquipment(archive, index, query, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult('failed');
      });
    return () => controller.abort();
  }, [active, archive, index, invalid, query, result]);
  function clear() {
    clearExploreLink();
    setQuery(undefined);
    setResult(undefined);
  }
  function change(field: keyof typeof values, value: string) {
    clear();
    setValues({ ...values, [field]: value });
  }
  function run() {
    setResult(undefined);
    setQuery({
      mouse: Number(values.mouse),
      location: Number(values.location),
      item: values.item ? Number(values.item) : undefined,
      from: values.from,
      through: values.through,
      trap: gear(values.trap),
      base: base(values.base),
      compareTrap: gear(values.compareTrap),
      compareBase: base(values.compareBase),
    });
  }
  const traps = useEquipmentOptions(index.traps, 'trap', archive.snapshot_id, active);
  const bases = useEquipmentOptions(index.bases, 'base', archive.snapshot_id, active);
  if (index.gift_base_id !== null) bases.splice(1, 0, { value: 'except-gift', name: 'All except Gift of the Day' });
  const same = values.trap === values.compareTrap && values.base === values.compareBase;
  const reversed = values.from > values.through;
  return (
    <>
      <div className="grid gap-3 md:grid-cols-3">
        <ArchivePicker
          required
          label="Mouse"
          options={indexes.mouse.filter((x) => x.value !== 'all')}
          value={values.mouse}
          onChange={(v) => change('mouse', v)}
        />
        <ArchivePicker
          required
          label="Location"
          options={indexes.location}
          value={values.location}
          onChange={(v) => change('location', v)}
        />
        <ArchivePicker
          clearable
          label="Loot item (optional)"
          options={indexes.item}
          value={values.item}
          onChange={(v) => change('item', v)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {(['from', 'through'] as const).map((k) => (
          <label className="grid min-w-0 gap-1 text-sm font-medium" key={k}>
            {k === 'from' ? 'From' : 'Through'}
            <NativeSelect value={values[k]} onChange={(e) => change(k, e.target.value)}>
              {months.map((m) => (
                <option key={m.month} value={m.month}>
                  {monthLabel(m)}
                </option>
              ))}
            </NativeSelect>
          </label>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {(['A', 'B'] as const).map((label) => {
          const t = label === 'A' ? 'trap' : 'compareTrap',
            b = label === 'A' ? 'base' : 'compareBase';
          return (
            <fieldset key={label} className="min-w-0 space-y-3 rounded-lg border p-3">
              <legend className="px-1 text-sm font-semibold">Setup {label}</legend>
              <ArchivePicker
                required
                label={'Trap ' + label}
                options={traps}
                value={values[t]}
                onChange={(v) => change(t, v)}
              />
              <ArchivePicker
                required
                label={'Base ' + label}
                options={bases}
                value={values[b]}
                onChange={(v) => change(b, v)}
              />
            </fieldset>
          );
        })}
      </div>
      {(values.base === 'except-gift' || values.compareBase === 'except-gift') && (
        <p className="text-sm text-(--muted)">Seasonal Gift of the Day and unknown bases still count.</p>
      )}
      {invalid ? (
        <p role="alert">
          This snapshot has no matching equipment.{' '}
          <a className="source-link" href={'#snapshot=' + archive.snapshot_id}>
            Open this snapshot
          </a>
        </p>
      ) : !query ? (
        <>
          {(same || reversed) && (
            <p role="status">{reversed ? 'The end month can’t come first.' : 'Choose different traps or bases.'}</p>
          )}
          <Button disabled={!values.mouse || !values.location || same || reversed} onClick={run}>
            Compare setups
          </Button>
        </>
      ) : !result ? (
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={clear}>
            Cancel
          </Button>
          <p role="status">Comparing setups…</p>
        </div>
      ) : result === 'failed' ? (
        <LoadFailed retry={run}>Couldn’t load equipment counts.</LoadFailed>
      ) : (
        <Comparison
          descriptions={result.results.map((row) =>
            [
              traps.find((t) => t.value === String(row.trap))?.name,
              bases.find((b) => b.value === String(row.base))?.name,
            ].join(', '),
          )}
          data={result}
          query={query}
          archive={archive}
          index={index}
          onSql={onSql}
        />
      )}
    </>
  );
}

function Comparison({
  data,
  query,
  archive,
  index,
  onSql,
  descriptions,
}: {
  descriptions: string[];
  data: Results;
  query: EquipmentSelection;
  archive: HuntArchive;
  index: EquipmentIndex;
  onSql: Props['onSql'];
}) {
  const { missing, partial, results, overlap } = data;
  const filename = 'mhct-equipment-' + query.mouse + '-' + query.location;
  function download(format: 'json' | 'csv') {
    const rows = results.map((row, i) => ({
      snapshot_id: archive.snapshot_id,
      mhct_mouse_id: query.mouse,
      mhct_location_id: query.location,
      mhct_loot_id: query.item ?? null,
      from: query.from,
      through: query.through,
      missing_months: missing,
      partial_months: partial,
      shared_encounters: overlap,
      setup: i ? 'B' : 'A',
      ...row,
    }));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([exportArchiveRows(rows, format)], { type: format === 'csv' ? 'text/csv' : 'application/json' }),
    );
    a.download = filename + '.' + format;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-4">
        <h3 className="mr-auto font-semibold">Equipment comparison</h3>
        {(['csv', 'json'] as const).map((format) => (
          <button key={format} className="tap-area source-link" onClick={() => download(format)}>
            Download {format.toUpperCase()}
          </button>
        ))}
        <Button variant="outline" onClick={() => onSql({ equipment: query, index })}>
          Open in SQL editor
        </Button>
      </div>
      <p>
        {query.from} through {query.through} UTC
        {partial > 0 && `, ${partial} partial ${partial === 1 ? 'month' : 'months'}`}
        {missing > 0 && `, ${missing} missing ${missing === 1 ? 'month' : 'months'}`}
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {results.map(({ encounters, catches, catch_pct, drop_hunts, drop_pct, total_quantity }, i) => (
          <section key={i} className="space-y-2 rounded-lg border p-3 tabular-nums">
            <h4 className="font-semibold">Setup {i ? 'B' : 'A'}</h4>
            <p className="wrap-anywhere text-(--muted)">{descriptions[i]}</p>
            {encounters === null ? (
              <p>No archive records</p>
            ) : !encounters ? (
              <p>No encounters</p>
            ) : (
              <>
                <p>
                  <strong className="text-lg">{formatRate(catch_pct!)}</strong> catch rate
                </p>
                <p>
                  {number.format(catches!)} {catches === 1 ? 'catch' : 'catches'} in {number.format(encounters)}{' '}
                  {encounters === 1 ? 'encounter' : 'encounters'}
                  {encounters < MIN_SAMPLE && <small>, small sample</small>}
                </p>
                {query.item !== undefined &&
                  (drop_pct === null ? (
                    <p>Drop rate unavailable (no catches)</p>
                  ) : (
                    <>
                      <p>
                        <strong className="text-lg">{formatRate(drop_pct)}</strong> drop rate
                      </p>
                      <p>
                        {number.format(drop_hunts!)} of {number.format(catches!)} {catches === 1 ? 'catch' : 'catches'},{' '}
                        {number.format(total_quantity!)} {total_quantity === 1 ? 'item' : 'items'}
                        {catches! < MIN_SAMPLE && <small>, small sample</small>}
                      </p>
                    </>
                  ))}
              </>
            )}
          </section>
        ))}
      </div>
      {overlap !== null && overlap > 0 && (
        <p>
          Setups share {number.format(overlap)} {overlap === 1 ? 'encounter' : 'encounters'}.
        </p>
      )}
      <p className="text-(--muted)">
        Both setups include all cheese, charms, and stages.
        {query.item !== undefined && ' Drop rate counts each catch with the item once.'}
      </p>
    </div>
  );
}
