'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ApplicationLayout } from '@/app/application-layout';
import { ScrollFilters } from '@/components/field-guide/filter-row';
import { filterClass, filterStyles, FilterStylePicker, type FilterStyle } from './filter-style';
import styles from './filter-samples.module.css';

const pages = [
  { label: 'Items', path: '/items', query: 'type=stat' },
  { label: 'Mice', path: '/mice', query: 'weakto=hydro' },
  { label: 'Minlucks', path: '/minlucks', query: 'power=draconic' },
  { label: 'Tools', path: '/tools' },
  { label: 'Userscripts', path: '/userscripts' },
];

export function DirectoryPreview({ css, children }: { css: string; children: ReactNode }) {
  const [scrolling, setScrolling] = useState(false);
  const preview = (
    <Suspense fallback={null}>
      <PreviewBar css={css} onScrollMode={setScrolling} />
    </Suspense>
  );
  return (
    <ApplicationLayout preview={preview}>
      <ScrollFilters value={scrolling}>{children}</ScrollFilters>
    </ApplicationLayout>
  );
}

type PreviewProps = { css: string; onScrollMode: (enabled: boolean) => void };

function PreviewBar({ css, onScrollMode }: PreviewProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  const path = pathname.startsWith('/userscripts/tags/') ? '/userscripts' : pathname;
  if (!pages.some((page) => page.path === path)) return null;
  const initial = filterStyles.find((option) => option.value === params.get('compare'))?.value;
  // Tag links and type cards can replace the query. Keep the comparison for this directory only.
  return <Comparison key={path} path={path} initial={initial} css={css} onScrollMode={onScrollMode} />;
}

function Comparison({ path, initial, css, onScrollMode }: PreviewProps & { path: string; initial?: FilterStyle }) {
  const [style, setStyle] = useState(initial);
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const site = bar.current?.parentElement;
    if (!site || !style) return;
    const classes = filterClass(style)?.split(' ') ?? [];
    site.classList.add('directory-preview', ...classes);
    onScrollMode(style === 'scroll');
    return () => {
      site.classList.remove('directory-preview', ...classes);
      onScrollMode(false);
    };
  }, [style, onScrollMode]);

  if (!style) return null;
  return (
    <aside aria-label="Directory preview" className={styles.preview} ref={bar}>
      <style>{css.replaceAll('.tokens', 'body .directory-preview')}</style>
      <FilterStylePicker value={style} onChange={setStyle} />
      <select
        aria-label="Preview directory"
        value={path}
        onChange={(event) => {
          const page = pages.find((entry) => entry.path === event.target.value)!;
          const query = new URLSearchParams(page.query);
          query.set('compare', style);
          window.location.assign(`${page.path}?${query}`);
        }}
      >
        {pages.map((page) => (
          <option key={page.path} value={page.path}>
            {page.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('compare');
          window.history.replaceState(null, '', url);
          setStyle(undefined);
        }}
      >
        Exit preview
      </button>
    </aside>
  );
}
