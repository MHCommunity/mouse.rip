'use client';

import { replaceQuery } from '@/lib/replace-query';

import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ItemPicker } from '@/components/item-picker';
import { SearchField } from '@/components/field-guide/search-field';
import { SectionHeading } from '@/components/section-heading';
import { ToolCard } from '@/components/tool-card';
import { Link } from '@/components/site-link';
import { locationImageUrl } from '@/lib/image-urls';
import { compactSearchText, hasSearchWords, searchWords } from '@/lib/normalize-search-text';
import { formatCount } from '@/utils';
import styles from '@/components/field-guide/directory.module.css';

/** `image` is for event areas, whose pictures are kept apart from the regular locations'. */
type Area = { id: string; name: string; mice: string[]; drops: string[]; image?: string };
/** `href` is for a group that isn't a region, such as the event areas. */
type Region = { id: string; name: string; locations: Area[]; href?: string };

/** The region a link asks for, or all regions when the link names one that isn't here. */
export function knownRegion(regions: { id: string }[], id: string | null): string {
  return id && regions.some((r) => r.id === id) ? id : '';
}

/**
 * Where a location's card leads for a search, or nothing when the location doesn't match. `words` comes from
 * searchWords, so "kings arms" finds King's Arms. A match on a mouse or drop leads to that part of the page.
 */
export function locationResult(area: Area, region: string, words: string[]) {
  const matches = (name: string) => hasSearchWords(compactSearchText(name), words);
  const path = '/locations/' + area.id;
  if (!words.length || matches(area.name) || matches(region)) return { href: path };
  for (const [entries, anchor] of [
    [area.mice, 'local-mice'],
    [area.drops, 'local-loot'],
  ] as const) {
    const hits = entries.filter(matches);
    if (hits.length)
      return {
        href: path + '#' + anchor,
        description: hits[0] + (hits.length > 1 ? ' and ' + (hits.length - 1) + ' more' : ''),
      };
  }
}

/**
 * The directory with its search and region read off the address. The page renders a plain LocationDirectory as the
 * Suspense fallback, so the HTML has the full list and this takes over once the page is running.
 */
export function LocationDirectoryFromUrl({ regions }: { regions: Region[] }) {
  const params = useSearchParams();
  return <LocationDirectory regions={regions} search={params.toString()} syncUrl />;
}

export function LocationDirectory({
  regions,
  search = '',
  syncUrl = false,
}: {
  regions: Region[];
  /** The address's query string. Empty for the prerendered view. */
  search?: string;
  /** Off for the prerendered view, which mustn't rewrite an address it couldn't read. */
  syncUrl?: boolean;
}) {
  const searchRef = useRef<HTMLInputElement>(null);
  const initial = new URLSearchParams(search);
  const [text, setText] = useState(initial.get('q') ?? '');
  const [region, setRegion] = useState(() => knownRegion(regions, initial.get('region')));
  // replaceState feeds back into useSearchParams, so remember what was written to tell it apart from a navigation.
  const written = useRef(search);
  useEffect(() => {
    if (!syncUrl) return;
    const params = new URLSearchParams(window.location.search);
    if (text.trim()) params.set('q', text.trim());
    else params.delete('q');
    if (region) params.set('region', region);
    else params.delete('region');
    written.current = params.toString();
    replaceQuery(written.current);
  }, [text, region, syncUrl]);
  useEffect(() => {
    if (search === written.current) return;
    const next = new URLSearchParams(search);
    setText(next.get('q') ?? '');
    setRegion(knownRegion(regions, next.get('region')));
  }, [search, regions]);
  const words = searchWords(text);
  const filtering = Boolean(words.length || region);
  const found = regions
    .map((r) => ({
      ...r,
      locations: r.locations.flatMap((area) => {
        const match = locationResult(area, r.name, words);
        return match ? [{ id: area.id, name: area.name, image: area.image, ...match }] : [];
      }),
    }))
    .filter((r) => r.locations.length);
  const groups = region ? found.filter((r) => region === r.id) : found;
  const count = groups.reduce((total, r) => total + r.locations.length, 0);
  function clear() {
    setText('');
    setRegion('');
    searchRef.current?.focus();
  }
  return (
    <div className={styles.directory}>
      <div className={styles.filters}>
        <SearchField
          ref={searchRef}
          className={styles.search}
          aria-label="Find a location, mouse, or drop"
          placeholder="Location, mouse, or drop…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        <div className={styles.region}>
          <ItemPicker
            label="Filter by region"
            hideLabel
            value={region}
            onChange={setRegion}
            placeholder="All regions"
            clearable
            clearLabel="All regions"
            options={regions.map(({ id, name, locations }) => ({
              value: id,
              name,
              image: locations.length ? (locations[0].image ?? locationImageUrl(locations[0].id)) : undefined,
            }))}
          />
        </div>
      </div>
      {/* The header already counts every location, so this only speaks up once a filter is on. */}
      <div className={filtering ? styles.summary + ' border-b border-(--line) pb-3' : undefined}>
        <p role="status">
          {!filtering
            ? ''
            : count
              ? formatCount(count, 'location') + ' in ' + formatCount(groups.length, 'region')
              : found.length
                ? 'No locations in this region match' + (text.trim() ? ` "${text.trim()}".` : '.')
                : 'No locations match' + (text.trim() ? ` "${text.trim()}".` : '.')}
        </p>
        {filtering && !count && !found.length && text.trim() && (
          <p className="text-sm text-(--muted)">
            <Link className="underline underline-offset-2" href={'/mice?q=' + encodeURIComponent(text.trim())}>
              Search mice for “{text.trim()}”
            </Link>
          </p>
        )}
        {!count && found.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setRegion('');
              searchRef.current?.focus();
            }}
          >
            Search all regions
          </button>
        )}
        {filtering && (
          <button type="button" onClick={clear}>
            Clear filters
          </button>
        )}
      </div>
      {groups.map((r) => (
        <section key={r.id} aria-labelledby={'region-' + r.id}>
          <SectionHeading id={'region-' + r.id}>
            <Link className="hover:underline" href={r.href ?? `/regions/${r.id}`}>
              {r.name}
            </Link>
          </SectionHeading>
          <ul className={styles.grid}>
            {r.locations.map((area) => (
              <li key={area.id}>
                <ToolCard
                  href={area.href}
                  title={area.name}
                  image={area.image ?? locationImageUrl(area.id)}
                  description={area.description}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
