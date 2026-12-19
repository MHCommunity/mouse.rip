'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { changeNotes } from '@/lib/field-notes';

/** Remembers the page for the search dialog's recent pages. It shows nothing. */
export function RememberPage({ name }: { name: string }) {
  const href = usePathname();
  useEffect(() => {
    if (!name) return;
    changeNotes((current) => ({
      ...current,
      recent: [{ name, href }, ...current.recent.filter((page) => page.href !== href)].slice(0, 9),
    }));
  }, [href, name]);
  return null;
}
