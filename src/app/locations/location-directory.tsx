'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ItemPicker } from '@/components/item-picker';
import { SearchField } from '@/components/field-guide/search-field';
import { SectionHeading } from '@/components/section-heading';
import { ToolCard } from '@/components/tool-card';
import { Link } from '@/components/site-link';
import { locationImageUrl } from '@/lib/image-urls';
import { normalizeSearchText } from '@/lib/normalize-search-text';
import { formatCount } from '@/utils';
import styles from '@/components/field-guide/directory.module.css';

type Area = { id: string; name: string; mice: string[]; drops: string[] };
type Region = { id: string; name: string; locations: Area[] };

function result(area: Area, region: string, query: string) {
  const matches = (name: string) => normalizeSearchText(name).includes(query);
  const path = '/locations/' + area.id;
  if (!query || matches(area.name) || matches(region)) {
    return {
      href: path,
      description: [
        formatCount(area.mice.length, 'mouse', 'mice'),
        area.drops.length > 0 && formatCount(area.drops.length, 'recorded drop'),
      ]
        .filter(Boolean)
        .join(', '),
    };
  }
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
  const [region, setRegion] = useState(() => {
    const id = initial.get('region') ?? '';
    return regions.some((r) => r.id === id) ? id : '';
  });
  // replaceState feeds back into useSearchParams, so remember what was written to tell it apart from a navigation.
  const written = useRef(search);
  useEffect(() => {
    if (!syncUrl) return;
    const params = new URLSearchParams(window.location.search);
    if (text.trim()) params.set('q', text.trim());
    else params.delete('q');
    if (region) params.set('region', region);
    else params.delete('region');
    const next = params.toString();
    written.current = next;
    window.history.replaceState(null, '', next ? `?${next}` : window.location.pathname);
  }, [text, region, syncUrl]);
  useEffect(() => {
    if (search === written.current) return;
    const next = new URLSearchParams(search);
    setText(next.get('q') ?? '');
    setRegion(next.get('region') ?? '');
  }, [search]);
  const query = normalizeSearchText(text);
  const filtering = Boolean(query || region);
  const found = regions
    .map((r) => ({
      ...r,
      locations: r.locations.flatMap((area) => {
        const match = result(area, r.name, query);
        return match ? [{ id: area.id, name: area.name, ...match }] : [];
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
          aria-label="Find a location, mouse or drop"
          placeholder="Location, mouse or drop…"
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
              image: locations.length ? locationImageUrl(locations[0].id) : undefined,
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
            Event areas aren’t listed here.{' '}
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
            <Link className="hover:underline" href={`/regions/${r.id}`}>
              {r.name}
            </Link>
          </SectionHeading>
          <ul className={styles.grid}>
            {r.locations.map((area) => (
              <li key={area.id}>
                <ToolCard
                  href={area.href}
                  title={area.name}
                  image={locationImageUrl(area.id)}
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
