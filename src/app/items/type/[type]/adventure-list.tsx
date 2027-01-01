'use client';

import { Fragment } from 'react';
import { SearchField } from '@/components/field-guide/search-field';
import { GameImage } from '@/components/game-image';
import { SectionHeading } from '@/components/section-heading';
import { Link } from '@/components/site-link';
import { NativeSelect } from '@/components/ui/native-select';
import { titleImageUrl } from '@/lib/image-urls';
import { compactSearchParts, hasSearchWords, searchWords } from '@/lib/normalize-search-text';
import { formatCount } from '@/utils';
import { useCategoryQuery } from './use-category-query';

type Entry = {
  name: string;
  slug: string;
  art: string;
  group: string;
  label: string;
  places: { name: string; slug: string }[];
  mice: string[];
  past?: string;
};

export function AdventureList({ rows }: { rows: Entry[] }) {
  const { params, update, ready } = useCategoryQuery();
  const query = params.get('q') ?? '';
  const words = searchWords(query);
  const groups = Object.values(Object.groupBy(rows, (row) => row.group)).flatMap((group) => {
    if (!group) return [];
    const { group: id, label } = group[0];
    const matches = words.length
      ? group.filter((row) =>
          hasSearchWords(
            compactSearchParts([row.name, row.past, label, ...row.mice, ...row.places.map((p) => p.name)]),
            words,
          ),
        )
      : group;
    return [{ id, label, matches }];
  });
  const rank = groups.find((g) => g.id === params.get('rank'))?.id ?? '';
  const shown = groups.filter((g) => (!rank || g.id === rank) && g.matches.length);
  const total = groups.reduce((n, g) => n + g.matches.length, 0);
  const count = shown.reduce((n, g) => n + g.matches.length, 0);
  const options = [
    { id: '', label: 'All ranks', count: total },
    ...groups.map((g) => ({ id: g.id, label: g.label, count: g.matches.length })),
  ];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchField
          className="grow basis-64"
          aria-label="Search adventures, locations, or mice"
          placeholder="Search adventures, locations, or mice"
          value={query}
          onChange={(e) => update({ q: e.target.value })}
        />
        <span role="status" className="text-sm text-(--muted)">
          {count ? formatCount(count, 'adventure') : 'No matching adventures'}
        </span>
        {(query || rank) && (
          <button
            type="button"
            className="min-h-10 text-sm font-medium text-(--plum) hover:underline"
            onClick={() => update({ q: null, rank: null })}
          >
            Clear filters
          </button>
        )}
      </div>
      <div className="@container">
        <div className="grid items-start gap-5 @min-[44rem]:grid-cols-[minmax(0,26%)_1fr]">
          {ready ? (
            <>
              <div className="hidden @min-[44rem]:block" role="group" aria-label="Adventures by rank">
                {options.map((option) => (
                  <button
                    type="button"
                    key={option.id}
                    aria-pressed={rank === option.id}
                    onClick={() => update({ rank: option.id })}
                    className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-(--wash) aria-pressed:bg-(--blush) aria-pressed:text-(--plum)"
                  >
                    <span className="wrap-anywhere">{option.label.replace('/', '/\u200b')}</span>
                    <small className="text-xs text-(--muted) tabular-nums">{option.count}</small>
                  </button>
                ))}
              </div>
              <div className="min-w-0 @min-[44rem]:hidden">
                <NativeSelect
                  aria-label="Adventure rank"
                  value={rank}
                  onChange={(e) => update({ rank: e.target.value })}
                >
                  {options.map((option) => (
                    <option value={option.id} key={option.id}>
                      {option.label} ({option.count})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </>
          ) : (
            <nav aria-label="Adventures by rank" className="flex flex-wrap gap-2 @min-[44rem]:flex-col">
              {groups.map((g) => (
                <a key={g.id} href={'#' + g.id} className="pill-link">
                  {g.label}
                </a>
              ))}
            </nav>
          )}
          <div className="min-w-0 space-y-7">
            {shown.map(({ id, label, matches }) => (
              <section key={id} aria-labelledby={id}>
                <SectionHeading id={id} className="mb-2 scroll-mt-4 wrap-anywhere">
                  {id === 'past-adventures' || id === 'other-adventures' ? (
                    label
                  ) : (
                    <Link className="inline-flex max-w-full items-center gap-2 hover:underline" href={'/titles#' + id}>
                      <GameImage src={titleImageUrl(id)} width={32} height={32} className="size-8 shrink-0" />
                      <span className="wrap-anywhere">{label.replace('/', '/\u200b')}</span>
                    </Link>
                  )}
                </SectionHeading>
                <ul className="divide-y divide-(--line) rounded-xl border border-(--line) bg-(--panel) shadow-(--lift)">
                  {matches.map((row) => (
                    <AdventureRow key={row.slug} row={row} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function AdventureRow({ row }: { row: Entry }) {
  const targets = row.mice.filter((name) => !row.name.includes(name));
  return (
    <li className="flex items-center gap-3 p-3 text-sm @max-[16rem]:gap-2 @max-[16rem]:p-2">
      <GameImage
        src={row.art}
        width={44}
        height={44}
        className="size-11 shrink-0 object-cover @max-[16rem]:size-6"
        loading="lazy"
      />
      <div className="min-w-0 wrap-anywhere">
        <Link
          href={'/items/' + row.slug}
          className="inline-block min-h-6 max-w-full font-semibold hover:text-(--plum) hover:underline"
        >
          {row.name}
        </Link>
        <div className="mt-0.5 text-(--muted)">
          {row.past ??
            row.places.map((place, index) => (
              <Fragment key={place.slug || place.name}>
                {index > 0 && ', '}
                {place.slug ? (
                  <Link
                    className="inline-block min-h-6 max-w-full hover:text-(--plum) hover:underline"
                    href={'/locations/' + place.slug}
                  >
                    {place.name}
                  </Link>
                ) : (
                  place.name
                )}
              </Fragment>
            ))}
        </div>
        {targets.length > 0 && !row.past && (
          <div className="text-(--muted)">Catch {new Intl.ListFormat('en').format(targets)}</div>
        )}
      </div>
    </li>
  );
}
