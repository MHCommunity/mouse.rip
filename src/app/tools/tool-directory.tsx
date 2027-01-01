'use client';
import React, { useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDirectoryFilters } from '@/lib/use-directory-filters';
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

type DirectoryProps = { items: Entry[]; groups: string[] };
export function ToolDirectoryFromUrl(props: DirectoryProps) {
  const params = useSearchParams();
  return <ToolDirectory {...props} search={params.toString()} />;
}

const groupId = (name: string) => name.toLowerCase().replaceAll(' ', '-');

const pairedWith: Record<string, string> = {
  'maps-by-clue': 'map-clues',
  'convertibles-by-item': 'convertible-contents',
};

// Browse both directions together. Search shows each matching tool with its description.
function toolRows(tools: Entry[], searching: boolean) {
  const rows = new Map<string, Entry[]>();
  for (const tool of tools) {
    const key = searching ? tool.id : (pairedWith[tool.id] ?? tool.id);
    const row = rows.get(key);
    if (row) row.push(tool);
    else rows.set(key, [tool]);
  }
  return [...rows.values()];
}

export function ToolDirectory({ items, groups, search }: DirectoryProps & { search?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const requested = new URLSearchParams(search).get('category');
  const { query, filter, change } = useDirectoryFilters(
    search,
    'category',
    requested && groups.some((group) => groupId(group) === requested) ? requested : '',
  );
  const category = groups.find((group) => groupId(group) === filter) ?? null;
  const gold = goldComparison(query);
  const normalized = normalizeSearchText(query);
  const terms = normalized.split(' ');
  // Short area initials such as FI otherwise match every description containing "find".
  const exact = items.filter(
    (item) =>
      normalizeSearchText(item.name) === normalized ||
      ((normalized.length <= 3 || normalized === 'mapper' || normalized === 'converter') &&
        item.tags?.includes(normalized)),
  );
  const found = gold
    ? items.filter((item) => item.id === 'best-setup')
    : exact.length
      ? exact
      : items.filter((item) => {
          const keywords = normalizeSearchText(
            [item.name, item.description, item.group, item.region?.name, item.external, ...(item.tags ?? [])].join(' '),
          );
          return terms.every((word) => keywords.includes(word));
        });
  const matches = category === null ? found : found.filter((item) => item.group === category);
  const filtered = !!query || category !== null;
  function showAll(keepQuery: boolean) {
    change(keepQuery ? query : '', '');
    input.current?.focus();
  }
  return (
    <div className={styles.directory}>
      <SearchField
        ref={input}
        className={styles.search}
        aria-label="Search tools by name or abbreviation"
        placeholder="Search tools by name or abbreviation"
        value={query}
        onChange={(e) => change(e.target.value, filter)}
      />
      <div className="mt-4">
        <ToolCategories
          groups={groups}
          value={category}
          onChange={(value) => change(query, value ? groupId(value) : '')}
        />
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
          <section
            key={group}
            className={category ? styles.selected : undefined}
            aria-labelledby={'tool-group-' + index}
          >
            <SectionHeading id={'tool-group-' + index} className={category ? 'sr-only' : undefined}>
              {group}
            </SectionHeading>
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
                    {toolRows(tools, !!normalized).map((row) => (
                      <li key={row[0].id} className={row.length > 1 ? styles.pair : undefined}>
                        {row.map((item) => (
                          <ToolCard
                            key={item.id}
                            href={gold?.href ?? item.url}
                            title={item.name}
                            image={item.image}
                            icon={
                              item.image ? undefined : <PageIcon {...(pageIconFor(item.url) ?? pageIcons['/tools'])} />
                            }
                            description={row.length > 1 ? undefined : (gold?.description ?? item.description)}
                            external={item.external}
                            headingLevel={region ? 4 : 3}
                          />
                        ))}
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
