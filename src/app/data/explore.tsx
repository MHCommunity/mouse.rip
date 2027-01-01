import { useEffect, useState } from 'react';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { LoadFailed } from '@/components/load-failed';
import { HEADLINE_PANEL } from '@/components/panel';
import { SectionHeading } from '@/components/section-heading';
import { Button } from '@/components/ui/button';
import { clearTrendLink, type TrendSelection } from '@/lib/archive-link';
import { archiveChoices, fetchTrend, type LootMonth, type LootSelection } from '@/lib/archive-trend';
import type { HuntArchive } from '@/lib/hunt-archive';
import { TrendResults } from './trend-results';

const labels = { mouse: 'Mouse', location: 'Location', item: 'Loot item' };
type Field = keyof typeof labels;
type Choices = Record<Field, PickerOption[]>;
const fields = Object.keys(labels) as Field[];

type ExploreProps = { archive: HuntArchive; initial?: TrendSelection; active: boolean };

export function Explore({ archive, initial, active }: ExploreProps) {
  const [attempt, retry] = useState(0);
  const [indexes, setIndexes] = useState<Choices | 'failed'>();
  useEffect(() => {
    const controller = new AbortController();
    const load = (kind: Parameters<typeof archiveChoices>[0]) =>
      archiveChoices(kind, archive.snapshot_id, controller.signal);
    Promise.all([load('mice'), load('locations'), load('loot')])
      .then(([mouse, location, item]) => {
        if (!controller.signal.aborted) setIndexes({ mouse, location, item });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          controller.abort();
          setIndexes('failed');
        }
      });
    return () => controller.abort();
  }, [archive.snapshot_id, attempt]);

  return (
    <div className="space-y-5">
      <div className={HEADLINE_PANEL + ' space-y-4 p-4 sm:p-6'}>
        <SectionHeading>Item drops over time</SectionHeading>
        <p className="text-sm text-(--muted)">
          Compare drops from successful catches of one mouse at one location, across all stages and equipment. Search by
          name or MHCT ID.
        </p>
        {indexes === 'failed' ? (
          <LoadFailed
            retry={() => {
              setIndexes(undefined);
              retry(attempt + 1);
            }}
          >
            Couldn’t load the archive names.
          </LoadFailed>
        ) : !indexes ? (
          <p role="status">Loading archive names…</p>
        ) : initial &&
          fields.some((field) => !indexes[field].some((option) => option.value === String(initial.query[field]))) ? (
          <p role="alert">
            This trend uses an unknown mouse, location, or item for this snapshot.{' '}
            <a className="source-link" href={'#snapshot=' + archive.snapshot_id}>
              Open this snapshot
            </a>
          </p>
        ) : (
          <TrendForm archive={archive} indexes={indexes} initial={initial} active={active} />
        )}
      </div>
    </div>
  );
}

function TrendForm({ archive, indexes, initial, active }: ExploreProps & { indexes: Choices }) {
  const [values, setValues] = useState({
    mouse: String(initial?.query.mouse ?? ''),
    location: String(initial?.query.location ?? ''),
    item: String(initial?.query.item ?? ''),
  });
  const [request, setRequest] = useState<LootSelection | undefined>(initial?.query);
  const [result, setResult] = useState<LootMonth[] | 'failed'>();
  const [periods, setPeriods] = useState(initial);
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    fetchTrend(archive, request, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setResult(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult('failed');
      });
    return () => controller.abort();
  }, [archive, request]);
  function clear() {
    setRequest(undefined);
    setResult(undefined);
    clearTrendLink();
  }
  function run() {
    setResult(undefined);
    setRequest({ mouse: Number(values.mouse), location: Number(values.location), item: Number(values.item) });
  }
  return (
    <>
      <div className="grid gap-3 md:grid-cols-3">
        {fields.map((field) => (
          <ItemPicker
            key={field}
            label={labels[field]}
            options={indexes[field]}
            value={values[field]}
            onChange={(value) => {
              clear();
              setPeriods(undefined);
              setValues({ ...values, [field]: value });
            }}
            required
          />
        ))}
      </div>
      {!request ? (
        <Button disabled={fields.some((field) => !values[field])} onClick={run}>
          Show trend
        </Button>
      ) : !result ? (
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={clear}>
            Cancel
          </Button>
          <p role="status">Loading monthly drops…</p>
        </div>
      ) : result === 'failed' ? (
        <LoadFailed retry={run}>Couldn’t load monthly drops for this snapshot.</LoadFailed>
      ) : (
        <TrendResults rows={result} query={request} archive={archive} initial={periods} active={active} />
      )}
    </>
  );
}
