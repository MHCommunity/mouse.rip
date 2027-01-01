'use client';

import type { ReactNode } from 'react';
import { HEADLINE_PANEL } from '@/components/panel';
import { useNarrowScreen } from '@/lib/use-narrow-screen';

export function GuideContents({ children }: { children: ReactNode }) {
  const narrow = useNarrowScreen();
  return (
    <nav aria-label="Contents" className={`mb-5 sm:mb-8 ${HEADLINE_PANEL}`}>
      <details open={!narrow}>
        <summary id="contents-heading" className="cursor-pointer px-4 py-3 text-sm font-semibold text-(--ink)">
          Contents
        </summary>
        {children}
      </details>
    </nav>
  );
}
