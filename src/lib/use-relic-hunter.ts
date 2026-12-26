'use client';

import { useEffect, useState } from 'react';

interface Report {
  id: string;
  name: string;
  hasImage: boolean;
  seenAt: number | null;
  fetchedAt: number;
}

type State =
  | { status: 'loading' }
  | { status: 'found'; sighting: Report; refreshFailed: boolean }
  | { status: 'unknown' }
  | { status: 'error' };

/** She moves once a day, so an open tab checks again this often while it's in view. */
const REFRESH_MS = 10 * 60_000;

// The Relic Hunter moves at midnight UTC.
const gameDay = (time: number) => Math.floor(time / 86_400_000);

const relative = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });

/** "20 minutes ago", "3 hours ago", "yesterday". */
function ago(time: number | null, now: number): string {
  if (time === null) return '';
  const minutes = Math.max(0, Math.round((now - time) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return relative.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  return hours < 24 ? relative.format(-hours, 'hour') : relative.format(-Math.round(hours / 24), 'day');
}

function readSighting(data: unknown): Report | null {
  const { id, name, image, last_seen } = (data ?? {}) as Record<string, unknown>;
  if (id === 'unknown') return null;
  if (typeof id !== 'string' || !id.trim() || typeof name !== 'string' || !name.trim()) {
    throw new Error('Invalid sighting');
  }
  const time = typeof last_seen === 'string' ? Date.parse(last_seen) : NaN;
  return { id, name, hasImage: Boolean(image), seenAt: Number.isFinite(time) ? time : null, fetchedAt: Date.now() };
}

export function useRelicHunter() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    let lastFetch = 0;

    let loading = false;
    const load = () => {
      if (loading) return;
      loading = true;
      lastFetch = Date.now();
      fetch('https://api.mouse.rip/relic-hunter', { signal: AbortSignal.timeout(10_000) })
        .then((res) => (res.ok ? (res.json() as Promise<unknown>) : Promise.reject()))
        .then((data) => {
          if (!active) return;
          const sighting = readSighting(data);
          setNow(Date.now());
          setState(sighting ? { status: 'found', sighting, refreshFailed: false } : { status: 'unknown' });
        })
        .catch(() => {
          if (active)
            setState((current) =>
              current.status === 'found' ? { ...current, refreshFailed: true } : { status: 'error' },
            );
        })
        .finally(() => {
          loading = false;
        });
    };
    load();

    // A tab left open overnight would go on naming yesterday's location. Check again when it comes back into
    // view, and every so often while it stays there.
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      setNow(Date.now());
      if (Date.now() - lastFetch >= REFRESH_MS || gameDay(Date.now()) !== gameDay(lastFetch)) load();
    };
    const interval = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [attempt]);

  function retry() {
    setState((current) => (current.status === 'found' ? { ...current, refreshFailed: false } : { status: 'loading' }));
    setAttempt((n) => n + 1);
  }
  if (state.status !== 'found') return { state, retry };
  const { sighting } = state;
  return {
    state: {
      ...state,
      beforeReset: gameDay(sighting.seenAt ?? sighting.fetchedAt) < gameDay(now),
      sighting: { ...sighting, seen: ago(sighting.seenAt, now) },
    },
    retry,
  };
}
