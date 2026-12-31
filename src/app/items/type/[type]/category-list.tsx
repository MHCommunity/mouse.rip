'use client';

import { useMemo } from 'react';
import clsx from 'clsx';
import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import { SearchField } from '@/components/field-guide/search-field';
import { Link } from '@/components/site-link';
import { NativeSelect } from '@/components/ui/native-select';
import { checkboxClasses } from '@/components/ui/checkbox-classes';
import { itemImageUrl } from '@/lib/image-urls';
import { itemAliases } from '@/lib/item-abbreviations';
import type { CategoryGroup } from '@/lib/item-category';
import { compactSearchParts, compactSearchText, hasSearchWords, searchWords } from '@/lib/normalize-search-text';
import { formatCount, formatNumber } from '@/utils';
import { useCategoryQuery } from './use-category-query';
import styles from './category-list.module.css';
import { ViewSwitch } from './view-switch';

type Row = CategoryGroup['rows'][number];

function results(groups: CategoryGroup[], query: string, tradable: boolean) {
  const words = searchWords(query);
  const exact = compactSearchText(query);
  return groups.map((group) => ({
    ...group,
    rows: group.rows.filter((row) => {
      if (tradable && !row.tradable) return false;
      if (!query.trim()) return true;
      if (!words.length) return row.name.includes(query.trim());
      return (
        hasSearchWords(compactSearchParts([row.name, row.hint, ...(row.outputs ?? [])]), words) ||
        itemAliases(row.slug.replaceAll('-', '_'), row.name).includes(exact)
      );
    }),
  }));
}

function detail(row: Row, query: string) {
  if (!row.outputs || !query.trim()) return row.hint;
  const words = searchWords(query);
  const output = row.outputs.find((name) => hasSearchWords(compactSearchParts([row.name, name]), words));
  return output ? 'Makes ' + output + ' and ' + (row.outputs.length - 1) + ' more' : row.hint;
}

export function CategoryList({ groups, label }: { groups: CategoryGroup[]; label: string }) {
  const { params, update, ready } = useCategoryQuery();
  const single = groups.length === 1 && groups[0].rows.length === 1;
  const query = single ? '' : (params.get('q') ?? '');
  const sub = groups.find((g) => g.id === params.get('sub'))?.id || null;
  const list = params.get('view') === 'list';
  const canTrade = groups.some((g) => g.rows.some((r) => r.tradable));
  const tradable = !single && canTrade && params.get('tradable') === '1';
  const matches = useMemo(() => results(groups, query, tradable), [groups, query, tradable]);
  const shown = matches.filter((g) => (!sub || g.id === sub) && g.rows.length);
  const count = shown.reduce((total, g) => total + g.rows.length, 0);
  const options = matches.map((g) => ({ value: g.id, label: g.label, count: g.rows.length, href: '#' + g.id }));
  const search = 'Search ' + label.toLowerCase();
  const grouped = groups.length > 1;
  return (
    <>
      {!single && (
        <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <SearchField
              aria-label={search}
              placeholder={search}
              value={query}
              className="grow basis-60"
              onChange={(e) => update({ q: e.target.value })}
            />
            {canTrade && (
              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-(--muted)">
                <input
                  type="checkbox"
                  checked={tradable}
                  onChange={(e) => update({ tradable: e.target.checked ? '1' : null })}
                  className={checkboxClasses}
                />
                Tradable only
              </label>
            )}
          </div>
          {grouped && (
            <div className="@container mt-4">
              {ready ? (
                <>
                  <div className="@min-[21rem]:hidden">
                    <NativeSelect
                      aria-label={label + ' by group'}
                      value={sub ?? ''}
                      onChange={(e) => update({ sub: e.target.value })}
                    >
                      <option value="">All groups</option>
                      {options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label} ({formatNumber(option.count)})
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="hidden @min-[21rem]:block">
                    <DirectoryFilters
                      label={label + ' by group'}
                      value={sub}
                      options={[{ value: null, label: 'All' }, ...options]}
                      onChange={(value) => update({ sub: value })}
                    />
                  </div>
                </>
              ) : (
                <DirectoryFilters label={label + ' by group'} value={null} options={options} />
              )}
            </div>
          )}
          <div className="my-3 flex flex-wrap items-center gap-3 text-sm text-(--muted)">
            <span role="status">{count ? formatCount(count, 'item') : 'No matching items'}</span>
            {(query || sub || tradable) && (
              <button
                type="button"
                className="min-h-10 font-medium text-(--plum) hover:underline"
                onClick={() => update({ q: null, sub: null, tradable: null })}
              >
                Clear filters
              </button>
            )}
            <div className="ml-auto hidden sm:block">
              <ViewSwitch
                label="Item layout"
                options={['Grid', 'List']}
                second={list}
                onChange={(v) => update({ view: v ? 'list' : null })}
              />
            </div>
          </div>
        </>
      )}
      <div className="@container space-y-7">
        {shown.map((group) => (
          <section key={group.id} id={group.id || undefined} className="scroll-mt-4">
            {group.id && !sub && <h2 className="mb-2 section-title wrap-anywhere">{group.label}</h2>}
            <ul className={clsx(styles.rows, !list && !single && styles.grid)}>
              {group.rows.map((row) => (
                <li key={row.slug}>
                  <Link href={'/items/' + row.slug}>
                    {/* Keep the static markup small on pages with over a thousand links. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img loading="lazy" alt="" src={itemImageUrl(row.slug)} />
                    <span>
                      {row.name}
                      {row.hint && <small>{detail(row, query)}</small>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
