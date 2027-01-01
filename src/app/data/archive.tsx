'use client';

import { useEffect, useState } from 'react';
import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import { LoadFailed } from '@/components/load-failed';
import { HEADLINE_PANEL } from '@/components/panel';
import { Button } from '@/components/ui/button';
import { archiveEndpoint, archiveSnapshot, readArchive, type HuntArchive } from '@/lib/hunt-archive';
import { Overview } from './overview';
import { Explore } from './explore';
import { Downloads } from './downloads';

type State = HuntArchive | 'loading' | 'invalid' | 'expired' | 'unavailable' | 'failed';

async function load(hash: string, signal: AbortSignal): Promise<State> {
  const pin = archiveSnapshot(hash);
  if (pin === null) return 'invalid';
  const url = new URL(archiveEndpoint);
  if (pin) url.searchParams.set('snapshot', pin);
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
  if (pin && response.status === 404) return 'expired';
  if (response.status === 503) return 'unavailable';
  if (!response.ok) return 'failed';
  return readArchive(await response.json(), pin);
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
          if (!signal.aborted) setState(next);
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
        ) : state === 'expired' || state === 'invalid' ? (
          <div role="alert">
            <p>
              {state === 'expired'
                ? 'This snapshot has expired or is unavailable.'
                : 'This link has an invalid snapshot ID.'}
            </p>
            <Button
              className="mt-3"
              onClick={() => {
                window.location.hash = '';
              }}
            >
              Open latest snapshot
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
            setView(next ?? 'overview');
          }}
        />
        <p className="text-sm text-(--muted)">
          {state.coverage.first_hunt.slice(0, 10)} to {state.coverage.last_hunt.slice(0, 10)} UTC
        </p>
      </div>
      <div hidden={view !== 'overview'}>
        <Overview archive={state} />
      </div>
      {explored && (
        <div hidden={view !== 'explore'}>
          <Explore key={state.snapshot_id} archive={state} />
        </div>
      )}
      {view === 'downloads' && <Downloads archive={state} />}
      <p className="text-sm text-(--muted)">
        Snapshot{' '}
        <a className="font-mono text-xs source-link wrap-anywhere" href={'#snapshot=' + state.snapshot_id}>
          {state.snapshot_id}
        </a>
      </p>
    </div>
  );
}
