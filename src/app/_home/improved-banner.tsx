'use client';

import { useRef } from 'react';
import { ArrowRightIcon, XMarkIcon } from '@heroicons/react/20/solid';

import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { IMPROVED_BANNER_KEY } from '@/components/theme-script';
import { useStoredState } from '@/lib/use-stored-state';

import styles from './home.module.css';

function parseDismissed(value: unknown) {
  return value === true ? true : undefined;
}

export function ImprovedBanner() {
  // The saved choice arrives after the first paint. Until then the head script and home.module.css hide the banner.
  const [dismissed, setDismissed] = useStoredState(IMPROVED_BANNER_KEY, false, parseDismissed);
  const banner = useRef<HTMLDivElement>(null);
  if (dismissed) return null;

  // The dismiss button goes with the banner, so keyboard focus moves on to whatever comes next on the page.
  function dismiss() {
    const next = banner.current?.nextElementSibling?.querySelector<HTMLElement>(
      'a[href], button:not([disabled]), input, select, [tabindex]:not([tabindex="-1"])',
    );
    setDismissed(true);
    requestAnimationFrame(() => next?.focus());
  }

  return (
    <div ref={banner} className={styles.improved}>
      <Link href="/extensions#mousehunt-improved">
        <GameImage src="/images/field-guide/mousehunt-improved.png" width={36} height={36} />
        <span>
          <strong>Get MouseHunt Improved</strong>
          <span className="sr-only">:</span> See catch rates and minlucks at Camp
        </span>
        <ArrowRightIcon width={16} />
      </Link>
      <button type="button" aria-label="Dismiss MouseHunt Improved banner" onClick={dismiss}>
        <XMarkIcon width={20} />
      </button>
    </div>
  );
}
