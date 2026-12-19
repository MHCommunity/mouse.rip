'use client';

import { LinkIcon } from '@heroicons/react/16/solid';
import { useState } from 'react';

/**
 * Copies a link that reopens a calculator with what's entered now. The entries go in the address as `?plan=`, which
 * useStoredState reads ahead of what the browser has saved (see planFromLink in src/lib/result-export.ts).
 */
export function CopyPlanLink({ plan }: { plan: unknown }) {
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState('');
  async function copy() {
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set('plan', JSON.stringify(plan));
    try {
      await navigator.clipboard.writeText(url.href);
      setManual('');
      setStatus('Link copied');
    } catch {
      // No clipboard access (an older browser, or a page that isn't secure): show the link to copy by hand.
      setStatus('Select and copy the link');
      setManual(url.href);
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-950 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:text-zinc-400 dark:decoration-zinc-600 dark:hover:text-white"
      >
        <LinkIcon className="size-4" aria-hidden="true" /> Copy setup link
      </button>
      <span role="status" className="text-sm text-zinc-600 empty:hidden dark:text-zinc-400">
        {status}
      </span>
      {manual && (
        <input
          readOnly
          aria-label="Setup link"
          value={manual}
          onFocus={(event) => event.target.select()}
          className="w-full rounded-lg border border-zinc-950/45 bg-white px-3 py-2 text-sm dark:border-white/35 dark:bg-white/5"
        />
      )}
    </>
  );
}
