'use client';
import React, { useState } from 'react';
import { SearchField } from '@/components/field-guide/search-field';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import { ToolCard } from '@/components/tool-card';
import { normalizeSearchText } from '@/lib/normalize-search-text';
import type { Resource } from '@/types';
import styles from '@/components/field-guide/directory.module.css';

type Entry = Resource & {
  group: string;
  image?: string;
  external?: string;
  region?: { id: string; name: string };
};

export function ToolDirectory({ items, groups }: { items: Entry[]; groups: string[] }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All tools');
  const terms = normalizeSearchText(query).split(' ');
  const options = ['All tools', ...groups];
  const matches = items.filter((item) => {
    if (category !== options[0] && category !== item.group) return false;
    const keywords = normalizeSearchText(
      [item.name, item.description, item.group, item.region?.name, item.external, ...(item.tags ?? [])].join(' '),
    );
    return terms.every((word) => keywords.includes(word));
  });
  return (
    <div className={styles.directory}>
      <SearchField
        className={styles.search}
        aria-label="Find a tool"
        placeholder="Find a tool…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className={styles.tabs} role="group" aria-label="Filter tools">
        {options.map((group) => (
          <button key={group} type="button" aria-pressed={category === group} onClick={() => setCategory(group)}>
            {group}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">
        {matches.length} {matches.length === 1 ? 'tool' : 'tools'}
      </p>
      {!matches.length && (
        <p className="mt-8">
          No matching tools.{' '}
          <button
            type="button"
            className="text-(--plum) underline"
            onClick={() => {
              setQuery('');
              setCategory(options[0]);
            }}
          >
            Show all tools
          </button>
        </p>
      )}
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
                          href={item.url}
                          title={item.name}
                          image={item.image}
                          description={item.description}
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
