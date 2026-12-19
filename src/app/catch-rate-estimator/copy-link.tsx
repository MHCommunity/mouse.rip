import { Input } from '@/components/ui/input';
import { LinkIcon } from '@heroicons/react/20/solid';
import { useState } from 'react';

import { ESTIMATOR_SHARE_PATH } from '@/lib/catch-rate/options';

export function CopyLink({ query, label = 'Copy setup link' }: { query: string; label?: string }) {
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState('');
  async function copy() {
    const url = new URL(ESTIMATOR_SHARE_PATH + '?' + query, location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setManual('');
      setStatus('Link copied');
    } catch {
      setStatus('Select and copy the link');
      setManual(url);
    }
  }
  return (
    <>
      <button type="button" onClick={copy} className="inline-flex items-center gap-1.5">
        <LinkIcon width={16} aria-hidden /> {label}
      </button>
      <span role="status" className="empty:hidden">
        {status}
      </span>
      {manual && <Input readOnly aria-label="Setup link" value={manual} onFocus={(e) => e.target.select()} />}
    </>
  );
}
