'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

import { ToolCard } from '@/components/tool-card';
import { getStaticSearchRecords, loadGameItemRecords, loadMouseRecords, searchRecords } from '@/lib/search';
import { useClientIndex } from '@/lib/use-client-index';

const MAX_SUGGESTIONS = 3;

/**
 * Mouse and item pages are addressed by the game's internal type, which often isn't the name ("glazed" is the
 * Glazy Mouse), so a URL typed from a name lands here. The last part of the address, read as a search, usually
 * finds what was meant.
 */
function queryFromPath(pathname: string): { section: string; query: string } | null {
  const parts = pathname.split('/').filter(Boolean);
  const last = parts.at(-1);
  if (!last) return null;
  let query: string;
  try {
    query = decodeURIComponent(last.replaceAll('+', ' '));
  } catch {
    query = last;
  }
  query = query
    .replace(/\.(html?|php)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  return query ? { section: parts[0] ?? '', query } : null;
}

export function NotFoundSuggestions() {
  const pathname = usePathname();
  const { section, query } = queryFromPath(pathname ?? '') ?? {};
  // A slow or unavailable index shouldn't hide links from the other one or the built-in pages.
  const mice = useClientIndex(loadMouseRecords, !!query && section !== 'items');
  const items = useClientIndex(loadGameItemRecords, !!query && section !== 'mice');
  const suggestions = useMemo(() => {
    if (!query) return [];
    if (section === 'mice') return searchRecords(mice.data ?? [], query, MAX_SUGGESTIONS);
    if (section === 'items') return searchRecords(items.data ?? [], query, MAX_SUGGESTIONS);
    const records = [...getStaticSearchRecords(), ...(mice.data ?? []), ...(items.data ?? [])];
    return searchRecords(records, query, MAX_SUGGESTIONS);
  }, [section, query, mice.data, items.data]);

  if (suggestions.length === 0) return null;

  return (
    <section aria-labelledby="suggestions-heading" className="mt-8">
      <h2 id="suggestions-heading" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        Possible matches
      </h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {suggestions.map((record) => (
          <li key={record.id}>
            <ToolCard
              href={record.href}
              title={record.title}
              description={record.subtitle ?? record.description ?? record.group}
              image={record.image}
              external={record.external ? new URL(record.href).hostname.replace(/^www\./, '') : undefined}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
