import { useEffect, useRef, useState } from 'react';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { LoadFailed } from '@/components/load-failed';
import { HEADLINE_PANEL } from '@/components/panel';
import { SectionHeading } from '@/components/section-heading';
import { Button } from '@/components/ui/button';
import { archiveChoices, fetchTrend, type LootMonth, type LootSelection } from '@/lib/archive-trend';
import type { HuntArchive } from '@/lib/hunt-archive';
import { TrendResults } from './trend-results';

const labels = { mouse: 'Mouse', location: 'Location', item: 'Loot item' };
type Field = keyof typeof labels;
type Choices = Record<Field, PickerOption[]>;
const fields = Object.keys(labels) as Field[];

export function Explore({ archive }: { archive: HuntArchive }) {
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
        ) : (
          <TrendForm archive={archive} indexes={indexes} />
        )}
      </div>
    </div>
  );
}

function TrendForm({ archive, indexes }: { archive: HuntArchive; indexes: Choices }) {
  const [values, setValues] = useState({ mouse: '', location: '', item: '' });
  const [result, setResult] = useState<{ rows: LootMonth[]; query: LootSelection } | 'loading' | 'failed'>();
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  function clear() {
    current.current?.abort();
    setResult(undefined);
  }
  async function run() {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setResult('loading');
    const query = { mouse: Number(values.mouse), location: Number(values.location), item: Number(values.item) };
    try {
      const rows = await fetchTrend(archive, query, controller.signal);
      if (!controller.signal.aborted) setResult({ rows, query });
    } catch {
      if (!controller.signal.aborted) setResult('failed');
    }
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
              setValues({ ...values, [field]: value });
            }}
            required
          />
        ))}
      </div>
      {result === 'loading' ? (
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={clear}>
            Cancel
          </Button>
          <p role="status">Loading monthly drops…</p>
        </div>
      ) : result === 'failed' ? (
        <LoadFailed retry={run}>Couldn’t load monthly drops for this snapshot.</LoadFailed>
      ) : !result ? (
        <Button disabled={fields.some((field) => !values[field])} onClick={run}>
          Show trend
        </Button>
      ) : (
        <TrendResults rows={result.rows} query={result.query} archive={archive} />
      )}
    </>
  );
}
