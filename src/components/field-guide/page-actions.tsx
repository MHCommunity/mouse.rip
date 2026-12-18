'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { StarIcon, AdjustmentsHorizontalIcon } from '@heroicons/react/20/solid';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { useNotes, changeNotes } from '@/lib/field-notes';
import { Share } from './share';
import styles from './actions.module.css';

export function PageActions({ name }: { name: string }) {
  const href = usePathname();
  const notes = useNotes();
  const [temporary, setTemporary] = useState(false);
  const starred = notes.favorites.some((page) => page.href === href);
  const calculator =
    href.endsWith('-calculator') ||
    ['/catch-rate-estimator', '/best-setup', '/valour-rift-floors', '/map-planner', '/minlucks'].includes(href);
  useEffect(() => {
    if (!name || !notes.remember) return;
    changeNotes((current) => ({
      ...current,
      recent: [{ name, href }, ...current.recent.filter((page) => page.href !== href)].slice(0, 9),
    }));
  }, [href, name, notes.remember]);
  return (
    <div className={styles.page}>
      <button
        type="button"
        title={starred ? 'Remove from favorites' : 'Add to favorites'}
        onClick={() =>
          setTemporary(
            !changeNotes((n) => ({
              ...n,
              favorites: starred ? n.favorites.filter((item) => item.href !== href) : [{ name, href }, ...n.favorites],
            })),
          )
        }
      >
        <StarIcon width={18} stroke="currentColor" strokeWidth={1.5} fill={starred ? 'currentColor' : 'none'} />
        <span className="max-sm:sr-only">{starred ? 'Favorited' : 'Favorite'}</span>
      </button>
      {calculator && <Share />}
      <Popover className="relative">
        <PopoverButton title="Page preferences" aria-label="Page preferences">
          <AdjustmentsHorizontalIcon width={20} />
        </PopoverButton>
        <PopoverPanel className={styles.menu}>
          <strong>Page preferences</strong>
          <label>
            <input
              type="checkbox"
              checked={notes.compact}
              onChange={() => setTemporary(!changeNotes((n) => ({ ...n, compact: !n.compact })))}
            />{' '}
            Compact view
          </label>
          <label>
            <input
              type="checkbox"
              checked={notes.remember}
              onChange={() => setTemporary(!changeNotes((n) => ({ ...n, remember: !n.remember, recent: [] })))}
            />{' '}
            Remember recent pages
          </label>
          <button
            type="button"
            disabled={!notes.recent.length}
            onClick={() => changeNotes((n) => ({ ...n, recent: [] }))}
          >
            Clear recent pages
          </button>
          <p>Favorites, saved setups and recent pages show when you open search.</p>
        </PopoverPanel>
      </Popover>
      {temporary && <span role="status">Only saved for this tab</span>}
    </div>
  );
}
