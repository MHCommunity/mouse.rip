import { useEffect, useState } from 'react';
import { ItemPicker, type PickerOption } from '@/components/item-picker';
import { LoadFailed } from '@/components/load-failed';
import { HEADLINE_PANEL } from '@/components/panel';
import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import { archiveEvents } from '@/lib/archive-events';
import type { EquipmentIndex } from '@/lib/archive-equipment';
import { Equipment } from './equipment';
import { EventLoot } from './event-loot';
import type { LookupRow } from '@/lib/archive-lookup';
import { SetupLookup } from './setup-lookup';
import { LocationLoot } from './location-loot';
import { checkboxClasses } from '@/components/ui/checkbox-classes';
import { Button } from '@/components/ui/button';
import {
  clearExploreLink,
  type EquipmentSelection,
  type EventSelection,
  type PlaceSelection,
  type LookupSelection,
  type TrendSelection,
  type ArchiveDraft,
} from '@/lib/archive-link';
import { archiveChoices, fetchTrend, type LootMonth, type LootSelection, type MouseSetup } from '@/lib/archive-trend';
import type { HuntArchive } from '@/lib/hunt-archive';
import { type SetupOptions, SetupFields, useSetupChoices, selectedSetup, type Draft } from './trend-setups';
import { TrendResults } from './trend-results';

const labels = { mouse: 'Mouse', location: 'Location', item: 'Loot item' };
type Field = keyof typeof labels;
export type Choices = Record<Field, PickerOption[]>;
const fields = Object.keys(labels) as Field[];

export async function loadChoices(snapshot: string, signal: AbortSignal): Promise<Choices> {
  const load = (kind: Parameters<typeof archiveChoices>[0]) => archiveChoices(kind, snapshot, signal);
  const [mouse, location, item] = await Promise.all([load('mice'), load('locations'), load('loot')]);
  return { mouse: [{ value: 'all', name: 'All mice' }, ...mouse], location, item };
}

export function knownChoices(indexes: Choices, selection: Partial<Record<Field, string | number>>) {
  return fields.every(
    (field) =>
      selection[field] === undefined || indexes[field].some((option) => option.value === String(selection[field])),
  );
}

type ExploreProps = {
  onSql: (draft: ArchiveDraft) => void;
  archive: HuntArchive;
  initial?: TrendSelection;
  active: boolean;
};

export function Explore({
  archive,
  initial,
  initialPlaces,
  initialLookup,
  loadedLookup,
  initialEvent,
  initialEquipment,
  equipmentIndex,
  initialChoices,
  onSql,
  active,
}: ExploreProps & {
  initialEquipment?: EquipmentSelection;
  equipmentIndex?: EquipmentIndex;
  initialChoices?: Choices;
  initialEvent?: EventSelection;
  initialPlaces?: PlaceSelection;
  initialLookup?: LookupSelection;
  loadedLookup?: { options: SetupOptions; rows: LookupRow[] };
}) {
  const [preset, setPreset] = useState<string>(
    initialLookup?.view ??
      (initialEquipment ? 'equipment' : initialEvent ? 'events' : initialPlaces ? 'locations' : 'drops'),
  );
  const chosen =
    initial?.query ?? initialPlaces ?? initialEquipment ?? (initialEvent && { ...initialEvent, mouse: undefined });
  const events = archive.daily_loot ? archiveEvents(archive) : [];
  const [attempt, retry] = useState(0);
  const [indexes, setIndexes] = useState<Choices | 'failed' | undefined>(initialChoices);
  useEffect(() => {
    if (initialChoices) return;
    const controller = new AbortController();
    loadChoices(archive.snapshot_id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setIndexes(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          controller.abort();
          setIndexes('failed');
        }
      });
    return () => controller.abort();
  }, [archive.snapshot_id, attempt, initialChoices]);

  return (
    <div className="space-y-5">
      <div className={HEADLINE_PANEL + ' space-y-4 p-4 sm:p-6'}>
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
        ) : chosen && !knownChoices(indexes, chosen) ? (
          <p role="alert">
            This link uses an unknown mouse, location, or item for this snapshot.{' '}
            <a className="source-link" href={'#snapshot=' + archive.snapshot_id}>
              Open this snapshot
            </a>
          </p>
        ) : (
          <>
            <DirectoryFilters
              label="Explore preset"
              value={preset}
              options={[
                { value: 'drops', label: 'Item drops over time' },
                { value: 'locations', label: 'Mouse loot by location' },
                ...(archive.equipment ? [{ value: 'equipment', label: 'Compare equipment' }] : []),
                ...(events.length ? [{ value: 'events', label: 'Historical event loot' }] : []),
                { value: 'looter', label: 'All-time looter' },
                ...(archive.encounters ? [{ value: 'attraction', label: 'Attraction by cheese' }] : []),
              ]}
              onChange={(value) => {
                if (!value || value === preset) return;
                clearExploreLink();
                setPreset(value);
              }}
            />
            <div className="space-y-4" hidden={preset !== 'drops'}>
              <TrendForm
                onSql={onSql}
                archive={archive}
                indexes={indexes}
                initial={initial}
                active={active && preset === 'drops'}
              />
            </div>
            <div className="space-y-4" hidden={preset !== 'locations'}>
              <LocationLoot
                onSql={onSql}
                archive={archive}
                indexes={indexes}
                initial={initialPlaces}
                active={active && preset === 'locations'}
              />
            </div>
            {archive.equipment && (
              <div className="space-y-4" hidden={preset !== 'equipment'}>
                <Equipment
                  archive={archive}
                  source={archive.equipment}
                  indexes={indexes}
                  initial={initialEquipment}
                  initialIndex={equipmentIndex}
                  onSql={onSql}
                  active={active && preset === 'equipment'}
                />
              </div>
            )}
            {events.length > 0 && (
              <div className="space-y-4" hidden={preset !== 'events'}>
                <EventLoot
                  archive={archive}
                  events={events}
                  indexes={indexes}
                  initial={initialEvent}
                  onSql={onSql}
                  active={active && preset === 'events'}
                />
              </div>
            )}
            {(['looter', 'attraction'] as const).map((view) => (
              <div key={view} hidden={preset !== view}>
                <SetupLookup
                  view={view}
                  onSql={onSql}
                  loaded={view === initialLookup?.view ? loadedLookup : undefined}
                  archive={archive}
                  indexes={indexes}
                  active={active && preset === view}
                  initial={view === initialLookup?.view ? initialLookup : undefined}
                />
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function TrendForm({ onSql, archive, indexes, initial, active }: ExploreProps & { indexes: Choices }) {
  const [values, setValues] = useState({
    mouse: String(initial?.query.mouse ?? ''),
    location: String(initial?.query.location ?? ''),
    item: String(initial?.query.item ?? ''),
  });
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    initial?.query.setup ? [initial.query.setup, ...(initial.compareSetup ? [initial.compareSetup] : [])] : [],
  );
  const allMice = values.mouse === 'all';
  const exact = drafts.length > 0;
  const { options, retry } = useSetupChoices(archive.snapshot_id, exact, allMice);
  const [first, second] = options && options !== 'failed' ? drafts.map((draft) => selectedSetup(options, draft)) : [];
  const ready = !exact || (!!first && (drafts.length === 1 || !!second));
  const [request, setRequest] = useState<{ query: LootSelection; compareSetup?: MouseSetup } | undefined>(initial);
  const [result, setResult] = useState<LootMonth[][] | 'failed'>();
  const [periods, setPeriods] = useState(initial);
  useEffect(() => {
    if (!request || !ready) return;
    const controller = new AbortController();
    const { query, compareSetup } = request;
    const queries = compareSetup ? [query, { ...query, setup: compareSetup }] : [query];
    Promise.all(queries.map((q) => fetchTrend(archive, q, controller.signal)))
      .then((rows) => {
        if (!controller.signal.aborted) setResult(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          controller.abort();
          setResult('failed');
        }
      });
    return () => controller.abort();
  }, [archive, request, ready]);
  function clear() {
    setRequest(undefined);
    setResult(undefined);
    clearExploreLink();
  }
  function changeSetups(next: Draft[]) {
    clear();
    setPeriods(undefined);
    setDrafts(next);
  }
  function run() {
    setResult(undefined);
    setRequest({
      query: {
        mouse: allMice ? 'all' : Number(values.mouse),
        location: Number(values.location),
        item: Number(values.item),
        setup: first?.setup,
      },
      compareSetup: second?.setup,
    });
  }
  return (
    <>
      <p className="text-sm text-(--muted)">
        Select one mouse or choose All mice to compare charms at a location. Search by name or MHCT ID.
      </p>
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
              if (field === 'mouse' && value === 'all' && !exact) setDrafts([{ stages: [] }]);
              if (field === 'mouse' && allMice && value !== 'all')
                setDrafts(drafts.map(({ cheese, stages }) => ({ cheese, stages })));
              setValues({ ...values, [field]: value });
            }}
            required
          />
        ))}
      </div>
      {!allMice && (
        <label className="flex items-center gap-2 text-sm">
          <input
            className={checkboxClasses}
            type="checkbox"
            checked={exact}
            onChange={(e) => changeSetups(e.target.checked ? [{ stages: [] }] : [])}
          />
          Filter by cheese and stage
        </label>
      )}
      {exact &&
        (options === 'failed' ? (
          <LoadFailed retry={retry}>Couldn’t load the setup options.</LoadFailed>
        ) : !options ? (
          <p role="status">Loading setup options…</p>
        ) : request && !ready ? (
          <p role="alert">
            This snapshot has no matching cheese, stage, or charm.{' '}
            <button className="source-link" onClick={() => changeSetups(allMice ? [{ stages: [] }] : [])}>
              Reset setup
            </button>
          </p>
        ) : (
          <SetupFields options={options} drafts={drafts} onChange={changeSetups} />
        ))}
      {!request ? (
        <Button disabled={!ready || fields.some((field) => !values[field])} onClick={run}>
          Show trend
        </Button>
      ) : !ready ? null : !result ? (
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={clear}>
            Cancel
          </Button>
          <p role="status">Loading monthly drops…</p>
        </div>
      ) : result === 'failed' ? (
        <LoadFailed retry={run}>Couldn’t load monthly drops for this snapshot.</LoadFailed>
      ) : (
        <TrendResults
          onSql={onSql}
          rows={result[0]}
          query={request.query}
          label={first?.label}
          alternative={
            request.compareSetup && second
              ? { rows: result[1], setup: request.compareSetup, label: second.label }
              : undefined
          }
          archive={archive}
          initial={periods}
          active={active}
        />
      )}
    </>
  );
}
