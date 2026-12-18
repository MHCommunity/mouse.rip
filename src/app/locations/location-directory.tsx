'use client';

import React, { useRef, useState } from 'react';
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
        formatCount(area.drops.length, 'recorded drop'),
      ].join(', '),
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

export function LocationDirectory({ regions }: { regions: Region[] }) {
  const search = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [region, setRegion] = useState('');
  const query = normalizeSearchText(text);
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
  return (
    <div className={styles.directory}>
      <div className={styles.filters}>
        <SearchField
          ref={search}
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
      <div className={styles.summary + ' border-b border-(--line) pb-3'}>
        <p role="status">
          {count
            ? formatCount(count, 'location') + ' in ' + formatCount(groups.length, 'region')
            : found.length
              ? 'No matches in this region.'
              : 'No matching locations.'}
        </p>
        {!count && found.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setRegion('');
              search.current?.focus();
            }}
          >
            Search all regions
          </button>
        )}
        {(region || text) && (
          <button
            type="button"
            onClick={() => {
              setText('');
              setRegion('');
              search.current?.focus();
            }}
          >
            Show all locations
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
