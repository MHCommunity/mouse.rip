'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** A link pointed at again this soon after its page was fetched is left alone. */
const AGAIN_AFTER_MS = 60_000;
/**
 * How long the pointer has to stay on a link. A pointer crossing a list on its way somewhere else, or a finger
 * starting a scroll, leaves sooner, and each needless fetch is a page rendered for nobody.
 */
const DWELL_MS = 80;

/**
 * Fetches a page when a visitor shows they're about to open it: the pointer or a finger rests on its link, or
 * the keyboard focuses it. One listener for the whole document, so a page with a thousand links costs no more
 * than a page with ten. See site-link.tsx for why links don't prefetch on sight.
 */
export function PrefetchOnIntent() {
  const router = useRouter();

  useEffect(() => {
    const fetched = new Map<string, number>();
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const hrefOf = (event: Event) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.origin !== window.location.origin || link.target === '_blank' || link.hasAttribute('download')) return;
      const href = link.pathname + link.search;
      // A #link within this page has nothing to fetch.
      if (href === window.location.pathname + window.location.search) return;
      return href;
    };
    const prefetch = (href: string) => {
      const now = Date.now();
      if (now - (fetched.get(href) ?? 0) < AGAIN_AFTER_MS) return;
      fetched.set(href, now);
      router.prefetch(href);
    };
    const onFocus = (event: Event) => {
      const href = hrefOf(event);
      if (href) prefetch(href);
    };
    // pointerover fires for a mouse moving onto a link and for a finger touching one.
    const onPointer = (event: Event) => {
      clearTimeout(waiting);
      const href = hrefOf(event);
      if (href) waiting = setTimeout(() => prefetch(href), DWELL_MS);
    };
    // Moving off the link, or a touch turning into a scroll.
    const onLeave = () => clearTimeout(waiting);
    document.addEventListener('pointerover', onPointer, { passive: true });
    document.addEventListener('pointerout', onLeave, { passive: true });
    document.addEventListener('pointercancel', onLeave, { passive: true });
    document.addEventListener('focusin', onFocus);
    return () => {
      clearTimeout(waiting);
      document.removeEventListener('pointerover', onPointer);
      document.removeEventListener('pointerout', onLeave);
      document.removeEventListener('pointercancel', onLeave);
      document.removeEventListener('focusin', onFocus);
    };
  }, [router]);

  return null;
}
