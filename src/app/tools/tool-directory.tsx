'use client';
import React, { useRef, useState } from 'react';
import { ToolCategories } from '@/components/field-guide/directory-filters';
import { SearchField } from '@/components/field-guide/search-field';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import { PageIcon } from '@/components/page-header';
import { pageIconFor, pageIcons } from '@/components/page-icons';
import { ToolCard } from '@/components/tool-card';
import { goldComparison } from '@/lib/hunting-search';
import { normalizeSearchText } from '@/lib/normalize-search-text';
import type { Resource } from '@/types';
import { formatCount } from '@/utils';
import styles from '@/components/field-guide/directory.module.css';

type Entry = Resource & {
  group: string;
  image?: string;
  external?: string;
  region?: { id: string; name: string };
};

export function ToolDirectory({ items, groups }: { items: Entry[]; groups: string[] }) {
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const gold = goldComparison(query);
  const terms = normalizeSearchText(query).split(' ');
  const found = items.filter((item) => {
    if (gold) return item.id === 'best-setup';
    const keywords = normalizeSearchText(
      [item.name, item.description, item.group, item.region?.name, item.external, ...(item.tags ?? [])].join(' '),
    );
    return terms.every((word) => keywords.includes(word));
  });
  const matches = category === null ? found : found.filter((item) => item.group === category);
  const filtered = !!query || category !== null;
  function showAll(keepQuery: boolean) {
    if (!keepQuery) setQuery('');
    setCategory(null);
    search.current?.focus();
  }
  return (
    <div className={styles.directory}>
      <SearchField
        ref={search}
        className={styles.search}
        aria-label="Search tools by name or abbreviation"
        placeholder="Search tools by name or abbreviation"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="mt-4">
        <ToolCategories groups={groups} value={category} onChange={setCategory} />
      </div>
      <div className={filtered ? styles.summary : 'sr-only'}>
        <p role="status">
          {matches.length
            ? formatCount(matches.length, 'tool')
            : found.length
              ? 'No matches in ' + category + '.'
              : 'No matching tools.'}
        </p>
        {!matches.length && found.length > 0 && (
          <button type="button" onClick={() => showAll(true)}>
            Show {formatCount(found.length, 'match', 'matches')} in all categories
          </button>
        )}
        {filtered && (
          <button type="button" onClick={() => showAll(false)}>
            Clear filters
          </button>
        )}
      </div>
      {groups.map((group, index) => {
        const entries = matches.filter((item) => item.group === group);
        if (!entries.length) return null;
        const regions = [...new Set(entries.map((item) => item.region?.name))].sort();
        return (
          <section key={group} aria-labelledby={'tool-group-' + index}>
            <SectionHeading id={'tool-group-' + index}>{group}</SectionHeading>
            {regions.map((name) => {
              const tools = entries.filter((item) => item.region?.name === name);
              const region = tools[0].region;
              return (
                <React.Fragment key={name ?? group}>
                  {region && (
                    <h3 className="mt-5 font-semibold text-(--plum)">
                      <Link href={`/regions/${region.id}`} className="hover:underline">
                        {region.name}
                      </Link>
                    </h3>
                  )}
                  <ul className={styles.grid}>
                    {tools.map((item) => (
                      <li key={item.id}>
                        <ToolCard
                          href={gold?.href ?? item.url}
                          title={item.name}
                          image={item.image}
                          icon={
                            item.image ? undefined : <PageIcon {...(pageIconFor(item.url) ?? pageIcons['/tools'])} />
                          }
                          description={gold?.description ?? item.description}
                          external={item.external}
                          headingLevel={region ? 4 : 3}
                        />
                      </li>
                    ))}
                  </ul>
                </React.Fragment>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
