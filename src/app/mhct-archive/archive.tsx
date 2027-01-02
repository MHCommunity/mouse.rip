'use client';

import dynamic from 'next/dynamic';
import { readSqlHash, sqlHash } from '@/lib/archive-sql';
import { useEffect, useRef, useState } from 'react';
import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import { LoadFailed } from '@/components/load-failed';
import { HEADLINE_PANEL } from '@/components/panel';
import { Button } from '@/components/ui/button';
import {
  clearExploreLink,
  readArchiveLink,
  restoreTrend,
  type ArchiveDraft,
  type LinkError,
  type EventSelection,
  type EquipmentSelection,
  type PlaceSelection,
  type LookupSelection,
  type TrendSelection,
} from '@/lib/archive-link';
import { archiveEndpoint, readArchive, type HuntArchive } from '@/lib/hunt-archive';
import { lookup as loadLookup, type LookupRow } from '@/lib/archive-lookup';
import { validLookup } from './setup-lookup';
import { loadSetupChoices, type SetupOptions } from './trend-setups';
import { selectedEvent } from '@/lib/archive-events';
import { Overview } from './overview';
import { Explore, knownChoices, loadChoices, type Choices } from './explore';
import { loadEquipmentIndex, validEquipment, type EquipmentIndex } from '@/lib/archive-equipment';
import { Downloads } from './downloads';

const SqlEditor = dynamic(() => import('./sql-editor'), { loading: () => <p role="status">Loading editor…</p> });

const linkErrors = {
  invalid: 'This link has an invalid snapshot ID.',
  invalidTrend: 'This link has invalid filters or dates.',
  incompatible: 'This link uses an unsupported view or version.',
  lookup: 'This setup or rate is unavailable in this snapshot.',
  event: 'This snapshot has no matching location or item for this event.',
  equipment: 'This snapshot has no matching equipment, mouse, location, or item.',
  calendar: 'These event dates are no longer available.',
  expired: 'This snapshot has expired or is unavailable.',
};

type State =
  | {
      archive: HuntArchive;
      equipment?: EquipmentSelection;
      equipmentIndex?: EquipmentIndex;
      choices?: Choices;
      event?: EventSelection;
      trend?: TrendSelection;
      draft?: ArchiveDraft;
      places?: PlaceSelection;
      lookup?: LookupSelection;
      loadedLookup?: { options: SetupOptions; rows: LookupRow[] };
    }
  | { sample: string; olderSample: boolean }
  | 'lookup'
  | 'calendar'
  | 'event'
  | 'equipment'
  | 'loading'
  | LinkError
  | 'expired'
  | 'preview'
  | 'unavailable'
  | 'failed';

async function load(hash: string, signal: AbortSignal): Promise<State> {
  const sample = readSqlHash(hash);
  if (sample !== undefined) return sample ?? 'incompatible';
  const link = readArchiveLink(hash);
  if (typeof link === 'string') return link;
  const pin = link.snapshot;
  const url = new URL(archiveEndpoint);
  if (pin) url.searchParams.set('snapshot', pin);
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
  if (response.status === 404) return pin ? 'expired' : 'preview';
  if (response.status === 503) return 'unavailable';
  if (!response.ok) return 'failed';
  const archive = readArchive(await response.json(), pin);
  if (link.equipment) {
    if (!archive.equipment) return 'incompatible';
    const { from, through } = link.equipment;
    if (![from, through].every((m) => archive.coverage.months.some((row) => row.month === m))) return 'invalidTrend';
    const equipment = link.equipment;
    if (!link.draft) return { archive, equipment };
    const [index, choices] = await Promise.all([
      loadEquipmentIndex(archive.equipment, signal),
      loadChoices(archive.snapshot_id, signal),
    ]);
    if (!validEquipment(index, equipment) || !knownChoices(choices, equipment)) return 'equipment';
    return { archive, equipment, equipmentIndex: index, choices, draft: { equipment, index, sql: link.draft.sql } };
  }
  if (link.event) {
    const selected = link.event;
    if (!archive.daily_loot) return 'incompatible';
    if (!selectedEvent(archive, selected)) return 'calendar';
    if (!link.draft) return { archive, event: selected };
    const choices = await loadChoices(archive.snapshot_id, signal);
    if (!knownChoices(choices, selected)) return 'event';
    return { archive, choices, event: selected, draft: { event: selected, sql: link.draft.sql } };
  }
  if (!link.trend) {
    const { places, lookup, draft } = link;
    if (lookup && draft) {
      const [choices, options] = await Promise.all([
        loadChoices(archive.snapshot_id, signal),
        loadSetupChoices(archive.snapshot_id, signal),
      ]);
      if (!validLookup(archive, lookup, choices, options)) return 'lookup';
      const rows = await loadLookup(archive, lookup.view, lookup.target, signal);
      return { archive, lookup, choices, loadedLookup: { options, rows }, draft: { lookup, rows, sql: draft.sql } };
    }
    return { archive, places, lookup, draft: places && draft ? { places, sql: draft.sql } : undefined };
  }
  const trend = restoreTrend(archive, link.trend);
  if (!trend) return 'invalidTrend';
  return { archive, trend, draft: link.draft?.side && { trend, side: link.draft.side, sql: link.draft.sql } };
}

export function Archive() {
  const [state, setState] = useState<State>('loading');
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState('overview');
  const navigation = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<ArchiveDraft>();
  const [sqlOpened, setSqlOpened] = useState(false);
  const [explored, setExplored] = useState(false);
  useEffect(() => {
    let controller: AbortController;
    function refresh() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      setState('loading');
      load(window.location.hash, signal)
        .catch(() => 'failed' as const)
        .then((next) => {
          if (signal.aborted) return;
          const explore =
            typeof next !== 'string' &&
            'archive' in next &&
            !!(next.trend || next.event || next.equipment || next.places || next.lookup);
          const query = explore ? next.draft : undefined;
          setDraft(query);
          setSqlOpened(!!query);
          setExplored(explore && !query);
          setView(query ? 'sql' : explore ? 'explore' : 'overview');
          setState(next);
        });
    }
    refresh();
    window.addEventListener('hashchange', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('hashchange', refresh);
    };
  }, [attempt]);

  if (state === 'preview') return <SqlEditor active />;
  if (typeof state === 'string') {
    const keepPin = state === 'lookup' || state === 'calendar' || state === 'equipment' || state === 'event';
    return (
      <div className={HEADLINE_PANEL + ' p-5'}>
        {state === 'loading' ? (
          <p role="status">Loading hunts…</p>
        ) : state !== 'unavailable' && state !== 'failed' ? (
          <div role="alert">
            <p>{linkErrors[state]}</p>
            <Button
              className="mt-3"
              onClick={() => {
                const link = readArchiveLink(window.location.hash);
                window.location.hash =
                  keepPin && typeof link !== 'string' && link.snapshot ? 'snapshot=' + link.snapshot : '';
              }}
            >
              {keepPin ? 'Open this snapshot' : 'Open latest snapshot'}
            </Button>
          </div>
        ) : (
          <>
            <LoadFailed retry={() => setAttempt((n) => n + 1)} className="text-sm">
              {state === 'unavailable' ? 'Archive unavailable.' : 'Couldn’t load the archive.'}
            </LoadFailed>
            <a className="tap-area text-sm source-link" href={sqlHash()}>
              Try SQL on sample hunts
            </a>
          </>
        )}
      </div>
    );
  }
  if ('sample' in state)
    return (
      <div className="space-y-4">
        <button
          className="tap-area text-sm source-link"
          onClick={() => {
            window.location.hash = '';
          }}
        >
          Back to archive
        </button>
        {state.olderSample && state.sample && <p role="status">Results may differ from the old 12-hunt sample.</p>}
        <SqlEditor active initial={state.sample || undefined} />
      </div>
    );
  const { archive, trend } = state;
  function changeView(next: string | null) {
    if (next === 'sql') setSqlOpened(true);
    if (next === 'explore') setExplored(true);
    else clearExploreLink();
    setView(next ?? 'overview');
  }
  function openQuery(query: ArchiveDraft) {
    setDraft(query);
    changeView('sql');
    navigation.current?.focus();
  }
  return (
    <div className="space-y-5">
      <div ref={navigation} tabIndex={-1} className="scroll-mt-24">
        <DirectoryFilters
          label="Archive view"
          value={view}
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'explore', label: 'Explore' },
            { value: 'sql', label: 'SQL' },
          ]}
          onChange={changeView}
        />
      </div>
      <div hidden={view !== 'overview'}>
        <Overview key={archive.snapshot_id} archive={archive} active={view === 'overview'} />
      </div>
      {explored && (
        <div hidden={view !== 'explore'}>
          <Explore
            key={archive.snapshot_id}
            archive={archive}
            initial={trend}
            onSql={openQuery}
            initialPlaces={state.places}
            initialLookup={state.lookup}
            loadedLookup={state.loadedLookup}
            initialEvent={state.event}
            initialEquipment={state.equipment}
            initialChoices={state.choices}
            equipmentIndex={state.equipmentIndex}
            active={view === 'explore'}
          />
        </div>
      )}
      {sqlOpened && (
        <div hidden={view !== 'sql'}>
          <SqlEditor
            active={view === 'sql'}
            archive={archive}
            source={
              draft && {
                archive,
                draft,
                onBack: () => {
                  changeView('explore');
                  navigation.current?.focus();
                },
              }
            }
          />
        </div>
      )}
      {view === 'downloads' && <Downloads archive={archive} />}
      {view !== 'sql' && (
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-(--muted)">
          {view !== 'downloads' && (
            <button
              className="tap-area source-link"
              onClick={() => {
                changeView('downloads');
                navigation.current?.focus();
              }}
            >
              Downloads
            </button>
          )}
          <a className="source-link wrap-anywhere" href={'#snapshot=' + archive.snapshot_id}>
            {view === 'downloads' ? (
              <>
                Snapshot <code>{archive.snapshot_id}</code>
              </>
            ) : (
              'Link to this snapshot'
            )}
          </a>
          <span>
            {archive.coverage.first_hunt.slice(0, 10)} to {archive.coverage.last_hunt.slice(0, 10)} UTC
          </span>
        </p>
      )}
    </div>
  );
}
