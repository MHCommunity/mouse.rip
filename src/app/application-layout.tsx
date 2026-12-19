'use client';

import { usePathname } from 'next/navigation';
import { ViewTransition, type ReactNode } from 'react';
import { preconnect } from 'react-dom';

import { SearchProvider } from '@/components/search/search-context';
import { Footer } from '@/components/footer';
import { PrefetchOnIntent } from '@/components/prefetch-on-intent';
import theme from '@/components/field-guide/theme.module.css';
import { Navigation } from './_home/navigation';
import styles from './_home/home.module.css';

export function ApplicationLayout({ children, preview }: { children: ReactNode; preview?: ReactNode }) {
  const pathname = usePathname();
  preconnect('https://i.mouse.rip');

  return (
    <SearchProvider>
      <PrefetchOnIntent />
      <div className={`${styles.site} ${theme.theme}`}>
        {/* Close open menus when navigating, including via keyboard search or browser history. */}
        <Navigation key={pathname} />
        {preview}
        <main id="main-content" tabIndex={-1} className={pathname === '/' ? styles.home : styles.content}>
          {/*
            Cross-fades the old page into the new one. React starts the browser's view transition only once the
            new page is ready to show, so a slow page can't run into the browser's four-second limit on one.
            The key limits the fade to a change of page: a tool updating its own results doesn't fade.
          */}
          <ViewTransition key={pathname} enter="page-fade" exit="page-fade" default="none">
            {children}
          </ViewTransition>
        </main>
        <div className={styles.wrap}>
          <Footer />
        </div>
      </div>
    </SearchProvider>
  );
}
