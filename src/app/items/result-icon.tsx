import { useEffect, useRef, useState } from 'react';
import { GameImage } from '@/components/game-image';
import { itemImageUrl } from '@/lib/image-urls';

// A jump through the columns can queue hundreds of thumbnails ahead of the
// next page's scripts. Leave connections free when Next serves the icons too.
// The image CDN has its own connection pool.
const MAX_LOADING = process.env.LOCAL_ITEM_ICONS === '1' ? 4 : 16;
const reveal = new WeakMap<Element, () => void>();
const waiting = new Set<Element>();
const loading = new Set<Element>();
let observer: IntersectionObserver | undefined;

function loadNearby() {
  for (const node of waiting) {
    if (loading.size >= MAX_LOADING) break;
    waiting.delete(node);
    observer?.unobserve(node);
    loading.add(node);
    reveal.get(node)?.();
  }
}

function observeIcons(entries: IntersectionObserverEntry[]) {
  for (const entry of entries) {
    if (entry.isIntersecting && reveal.has(entry.target)) waiting.add(entry.target);
    else waiting.delete(entry.target);
  }
  loadNearby();
}

function release(node: Element) {
  // A filter change can remove the whole list at once. Let all the rows
  // unregister before starting more requests.
  if (loading.delete(node)) queueMicrotask(loadNearby);
}

export function ResultIcon({ slug }: { slug: string }) {
  const slot = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const node = slot.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    observer ??= new IntersectionObserver(observeIcons, { rootMargin: '160px 0px' });
    reveal.set(node, () => setVisible(true));
    observer.observe(node);
    return () => {
      observer?.unobserve(node);
      reveal.delete(node);
      waiting.delete(node);
      release(node);
    };
  }, []);

  function finished() {
    if (slot.current) release(slot.current);
  }

  return (
    <span ref={slot} aria-hidden="true" className="size-5 shrink-0">
      {visible && (
        <GameImage
          src={itemImageUrl(slug)}
          loading="eager"
          fetchPriority="low"
          width={20}
          height={20}
          className="size-5 rounded"
          onLoad={finished}
          onError={finished}
        />
      )}
    </span>
  );
}
