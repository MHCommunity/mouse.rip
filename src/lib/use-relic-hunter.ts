'use client';

import { useEffect, useState } from 'react';

/** What the card needs of api.mouse.rip's answer. */
interface Sighting {
  id: string;
  name: string;
  hasImage: boolean;
  /** When a hunter last reported her there, as "20 minutes ago"; empty when the API doesn't say. */
  seen: string;
}

type State =
  | { status: 'loading' }
  | { status: 'found'; sighting: Sighting }
  | { status: 'unknown' }
  | { status: 'error' };

/** She moves once a day, so an open tab checks again this often while it's in view. */
const REFRESH_MS = 10 * 60_000;

const relative = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });

/** "20 minutes ago", "3 hours ago", "yesterday". */
function ago(iso: unknown, now: number): string {
  const time = typeof iso === 'string' ? Date.parse(iso) : Number.NaN;
  if (!Number.isFinite(time)) return '';
  const minutes = Math.max(0, Math.round((now - time) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return relative.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  return hours < 24 ? relative.format(-hours, 'hour') : relative.format(-Math.round(hours / 24), 'day');
}

function readSighting(data: unknown, now: number): Sighting | null {
  const { id, name, image, last_seen } = (data ?? {}) as Record<string, unknown>;
  if (typeof id !== 'string' || typeof name !== 'string' || id === 'unknown' || !name) return null;
  return { id, name, hasImage: Boolean(image), seen: ago(last_seen, now) };
}

export function useRelicHunter() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let lastFetch = 0;

    const load = () => {
      lastFetch = Date.now();
      fetch('https://api.mouse.rip/relic-hunter', { signal: AbortSignal.timeout(10_000) })
        .then((res) => (res.ok ? (res.json() as Promise<unknown>) : Promise.reject()))
        .then((data) => {
          if (!active) return;
          const sighting = readSighting(data, Date.now());
          setState(sighting ? { status: 'found', sighting } : { status: 'unknown' });
        })
        .catch(() => {
          // A refresh that fails leaves where she was on screen; only a first load with no answer is an error.
          if (active) setState((current) => (current.status === 'found' ? current : { status: 'error' }));
        });
    };
    load();

    // A tab left open overnight would go on naming yesterday's location. Check again when it comes back into
    // view, and every so often while it stays there.
    const refresh = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFetch > REFRESH_MS) load();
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
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }
  return { state, retry };
}
