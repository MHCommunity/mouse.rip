'use client';

import { useEffect, useState } from 'react';
import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import { LoadFailed } from '@/components/load-failed';
import { HEADLINE_PANEL } from '@/components/panel';
import { Button } from '@/components/ui/button';
import {
  clearExploreLink,
  readArchiveLink,
  restoreTrend,
  type LinkError,
  type EventSelection,
  type EquipmentSelection,
  type PlaceSelection,
  type LookupSelection,
  type TrendSelection,
} from '@/lib/archive-link';
import { archiveEndpoint, readArchive, type HuntArchive } from '@/lib/hunt-archive';
import { archiveEvents } from '@/lib/archive-events';
import { Overview } from './overview';
import { Explore } from './explore';
import { Downloads } from './downloads';

const linkErrors = {
  invalid: 'This link has an invalid snapshot ID.',
  invalidTrend: 'This archive link has invalid filters or dates.',
  incompatible: 'This link uses an unsupported archive view or method version.',
  calendar: 'The event dates in this link are unavailable or have changed. Open the snapshot to choose an event.',
  expired: 'This snapshot has expired or is unavailable.',
};

type State =
  | {
      archive: HuntArchive;
      equipment?: EquipmentSelection;
      event?: EventSelection;
      trend?: TrendSelection;
      places?: PlaceSelection;
      lookup?: LookupSelection;
    }
  | 'calendar'
  | 'loading'
  | LinkError
  | 'expired'
  | 'unavailable'
  | 'failed';

async function load(hash: string, signal: AbortSignal): Promise<State> {
  const link = readArchiveLink(hash);
  if (typeof link === 'string') return link;
  const pin = link.snapshot;
  const url = new URL(archiveEndpoint);
  if (pin) url.searchParams.set('snapshot', pin);
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
  if (pin && response.status === 404) return 'expired';
  if (response.status === 503) return 'unavailable';
  if (!response.ok) return 'failed';
  const archive = readArchive(await response.json(), pin);
  if (link.equipment) {
    if (!archive.equipment) return 'incompatible';
    const { from, through } = link.equipment;
    if (![from, through].every((m) => archive.coverage.months.some((row) => row.month === m))) return 'invalidTrend';
    return { archive, equipment: link.equipment };
  }
  if (link.event) {
    const selected = link.event;
    if (!archive.daily_loot) return 'incompatible';
    if (!archiveEvents(archive).some((e) => e.id === selected.event && e.dates === selected.dates)) return 'calendar';
    return { archive, event: selected };
  }
  if (!link.trend) return { archive, places: link.places, lookup: link.lookup };
  const trend = restoreTrend(archive, link.trend);
  return trend ? { archive, trend } : 'invalidTrend';
}

export function Archive() {
  const [state, setState] = useState<State>('loading');
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState('overview');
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
            typeof next !== 'string' && !!(next.trend || next.event || next.equipment || next.places || next.lookup);
          setExplored(explore);
          setView(explore ? 'explore' : 'overview');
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

  if (typeof state === 'string') {
    return (
      <div className={HEADLINE_PANEL + ' p-5'}>
        {state === 'loading' ? (
          <p role="status">Loading the hunt archive…</p>
        ) : state !== 'unavailable' && state !== 'failed' ? (
          <div role="alert">
            <p>{linkErrors[state]}</p>
            <Button
              className="mt-3"
              onClick={() => {
                const link = readArchiveLink(window.location.hash);
                window.location.hash =
                  state === 'calendar' && typeof link !== 'string' && link.snapshot ? 'snapshot=' + link.snapshot : '';
              }}
            >
              {state === 'calendar' ? 'Open this snapshot' : 'Open latest snapshot'}
            </Button>
          </div>
        ) : (
          <LoadFailed retry={() => setAttempt((n) => n + 1)} className="text-sm">
            {state === 'unavailable' ? 'The hunt archive is unavailable right now.' : 'Couldn’t load the hunt archive.'}
          </LoadFailed>
        )}
      </div>
    );
  }
  const { archive, trend } = state;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DirectoryFilters
          label="Archive view"
          value={view}
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'explore', label: 'Explore' },
            { value: 'downloads', label: 'Downloads' },
          ]}
          onChange={(next) => {
            if (next === 'explore') setExplored(true);
            else clearExploreLink();
            setView(next ?? 'overview');
          }}
        />
        <p className="text-sm text-(--muted)">
          {archive.coverage.first_hunt.slice(0, 10)} to {archive.coverage.last_hunt.slice(0, 10)} UTC
        </p>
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
            initialPlaces={state.places}
            initialLookup={state.lookup}
            initialEvent={state.event}
            initialEquipment={state.equipment}
            active={view === 'explore'}
          />
        </div>
      )}
      {view === 'downloads' && <Downloads archive={archive} />}
      <p className="text-sm text-(--muted)">
        Snapshot{' '}
        <a className="font-mono text-xs source-link wrap-anywhere" href={'#snapshot=' + archive.snapshot_id}>
          {archive.snapshot_id}
        </a>
      </p>
    </div>
  );
}
