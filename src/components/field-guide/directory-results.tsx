'use client';

import { useState } from 'react';
import { useRememberedCount } from '@/lib/use-remembered-count';
import { useResultFocus } from '@/lib/use-result-focus';
import { formatNumber } from '@/utils';

const ROW_LIMIT = 400;

/** Keep an expanded directory on Back, but start a new search with a short list. */
export function useDirectoryResults<T extends HTMLElement>(scope: string | null, total: number, ready: boolean) {
  const [count, setCount] = useRememberedCount(scope, ROW_LIMIT, ready);
  const [lastScope, setLastScope] = useState(scope);
  if (lastScope !== scope) {
    setLastScope(scope);
    setCount(ROW_LIMIT);
  }

  // A button takes up as much space as one last result.
  const limit = total === count + 1 ? total : count;
  const { listRef, focusNext } = useResultFocus<T>(limit);
  const showAll = total > limit && (
    <button
      type="button"
      onClick={(event) => {
        if (event.detail === 0) focusNext();
        setCount(total);
      }}
      className="mt-3 min-h-10 text-sm font-medium text-(--plum) underline underline-offset-2"
    >
      Show all {formatNumber(total)}
    </button>
  );
  return { limit, listRef, showAll };
}
