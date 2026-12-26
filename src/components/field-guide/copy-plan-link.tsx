'use client';

import { MAX_PLAN_LENGTH } from '@/lib/result-export';
import { Input } from '@/components/ui/input';
import { LinkIcon } from '@heroicons/react/16/solid';
import { useState } from 'react';

/**
 * Copies a link that reopens a calculator with what's entered now. The entries go in the address as `?plan=`, which
 * useStoredPlan reads ahead of what the browser has saved (see planFromLink in src/lib/result-export.ts).
 */
export function CopyPlanLink({ plan }: { plan: unknown }) {
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState('');
  async function copy() {
    const url = new URL(window.location.pathname, window.location.origin);
    const json = JSON.stringify(plan);
    if (json.length > MAX_PLAN_LENGTH) {
      setStatus('This setup is too long to share. Shorten the entries and try again.');
      return;
    }
    url.searchParams.set('plan', json);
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
        className="tap-area inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-950 dark:text-zinc-400 dark:decoration-zinc-600 dark:hover:text-white"
      >
        <LinkIcon className="size-4" aria-hidden="true" /> Copy setup link
      </button>
      <span role="status" className="text-sm text-zinc-600 empty:hidden dark:text-zinc-400">
        {status}
      </span>
      {manual && <Input readOnly aria-label="Setup link" value={manual} onFocus={(event) => event.target.select()} />}
    </>
  );
}
