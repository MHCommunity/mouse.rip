'use client';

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
  if (dismissed) return null;

  return (
    <div className={styles.improved}>
      <Link href="/extensions#mousehunt-improved">
        <GameImage src="/images/field-guide/mousehunt-improved.png" width={36} height={36} />
        <span>
          <strong>Get MouseHunt Improved</strong> Personalize and enhance your MouseHunt experience
        </span>
        <ArrowRightIcon width={16} />
      </Link>
      <button type="button" aria-label="Dismiss MouseHunt Improved banner" onClick={() => setDismissed(true)}>
        <XMarkIcon width={20} />
      </button>
    </div>
  );
}
