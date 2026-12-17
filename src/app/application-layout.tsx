'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { preconnect } from 'react-dom';

import { useNotes } from '@/lib/field-notes';
import { SearchProvider } from '@/components/search/search-context';
import { Footer } from '@/components/footer';
import { PrefetchOnIntent } from '@/components/prefetch-on-intent';
import { fieldFont } from '@/components/field-guide/font';
import theme from '@/components/field-guide/theme.module.css';
import { Navigation } from './_home/navigation';
import styles from './_home/home.module.css';

export function ApplicationLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { compact } = useNotes();
  preconnect('https://i.mouse.rip');

  return (
    <SearchProvider>
      <PrefetchOnIntent />
      {pathname.startsWith('/field-guide/') ? (
        children
      ) : (
        <div data-compact={compact} className={`${styles.site} ${theme.theme} ${fieldFont.variable}`}>
          {/* Close open menus when navigating, including via keyboard search or browser history. */}
          <Navigation key={pathname} />
          <main id="main-content" tabIndex={-1} className={pathname === '/' ? styles.home : styles.content}>
            {children}
          </main>
          <div className={styles.wrap}>
            <Footer />
          </div>
        </div>
      )}
    </SearchProvider>
  );
}
