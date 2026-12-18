'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useNotes, changeNotes } from '@/lib/field-notes';
import { TOOL_PATHS } from '@/lib/tool-paths';
import { Share } from './share';
import styles from './actions.module.css';

/** The browsers that keep their search and filters in the address. */
const BROWSERS = ['/mice', '/items', '/locations'];

/** Pages with inputs and a result worth sending, which get the Discord and CSV options too. */
function isCalculator(href: string) {
  return (
    href.endsWith('-calculator') ||
    ['/catch-rate-estimator', '/best-setup', '/valour-rift-floors', '/map-planner', '/minlucks'].includes(href)
  );
}

export function PageActions({ name }: { name: string }) {
  const href = usePathname();
  const notes = useNotes();
  useEffect(() => {
    if (!name || !notes.remember) return;
    changeNotes((current) => ({
      ...current,
      recent: [{ name, href }, ...current.recent.filter((page) => page.href !== href)].slice(0, 9),
    }));
  }, [href, name, notes.remember]);
  // Every tool, and every browser whose filters are in the address, so a new tool gets Share without a list here.
  if (!TOOL_PATHS.includes(href) && !BROWSERS.includes(href)) return null;
  return (
    <div className={styles.page}>
      <Share results={isCalculator(href)} />
    </div>
  );
}
