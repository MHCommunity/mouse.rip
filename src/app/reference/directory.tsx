'use client';
import { TYPE_ART } from '../items/type-art';
import { itemImageUrl } from '@/lib/image-urls';
import { ItemPicker } from '@/components/item-picker';
import { SearchField } from '@/components/field-guide/search-field';
import { formatNumber } from '@/utils';
import { useRef, useState } from 'react';
import { loadReferenceEntries } from '@/lib/client-index';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { StatIcon } from '@/components/trap-stat';
import { PowerTypeName } from '@/components/power-type';
import { normalizeSearchText } from '@/lib/normalize-search-text';
import styles from './reference.module.css';

export type Entry = {
  name: string;
  image?: string;
  href?: string;
  text?: string;
  rank?: number;
  limited?: boolean;
  stats?: { power: number; luck: number; powerBonus?: string };
  detail?: string;
  type?: string;
  group?: string;
  links?: { name: string; href?: string }[];
  /** The details split under headings, in place of one list of links. */
  sections?: { title: string; links: { name: string; href?: string }[] }[];
  more?: string;
  search?: string;
};

/** Each entry's text as the search reads it, worked out once: normalizing every entry again on each key was slow. */
const searchText = new WeakMap<Entry, string>();
function textOf(item: Entry): string {
  let text = searchText.get(item);
  if (text === undefined) {
    text = normalizeSearchText(
      [
        item.name,
        item.type,
        item.text,
        item.group,
        item.detail,
        item.search,
        ...(item.links ?? []).map((link) => link.name),
        ...(item.sections ?? []).flatMap((section) => section.links.map((link) => link.name)),
      ].join(' '),
    );
    searchText.set(item, text);
  }
  return text;
}

export function Directory({
  entries: first,
  rest,
  label,
  by,
  groupImages,
  ranks,
  types = false,
  inlineLinks = false,
  noun,
  hideGroups = false,
}: {
  entries: Entry[];
  /**
   * For a long list: `entries` is only the start of it, and the rest is in this src/app/data file, fetched when the
   * list is searched or extended.
   */
  rest?: { file: string; total: number };
  label: string;
  /** What the count counts: "218 of 383 weapons and bases". */
  noun?: string;
  /** Leave each entry's group off when the filter already says it. */
  hideGroups?: boolean;
  by?: string;
  ranks?: { name: string; order: number }[];
  groupImages?: Record<string, string>;
  types?: boolean;
  inlineLinks?: boolean;
}) {
  const search = useRef<HTMLInputElement>(null);
  const [upToRank, setUpToRank] = useState(true);
  const [limited, setLimited] = useState(false);
  const [sort, setSort] = useState('rank');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [power, setPower] = useState('');
  const [limit, setLimit] = useState(24);
  const [others, setOthers] = useState<Entry[]>();
  const [restFailed, setRestFailed] = useState(false);
  const entries = others ? [...first, ...others] : first;
  const total = rest && !others ? rest.total : entries.length;
  const waiting = Boolean(rest) && !others && !restFailed;
  function loadRest() {
    if (!rest || others) return;
    setRestFailed(false);
    loadReferenceEntries<Entry>(rest.file).then(
      (all) => setOthers(all.slice(first.length)),
      () => setRestFailed(true),
    );
  }
  const terms = normalizeSearchText(query).split(' ').filter(Boolean);
  const rank = ranks?.find((r) => r.name === group);
  const options = ranks?.map((r) => r.name) ?? [
    ...new Set(entries.map((item) => item.group).filter((value): value is string => !!value)),
  ];
  const matching = entries.filter((item) => {
    if (power && item.type !== power) return false;
    if (rank && upToRank) {
      if (item.rank === undefined || item.rank > rank.order) return false;
    } else if (group && item.group !== group) return false;
    if (!terms.length) return true;
    const text = textOf(item);
    return terms.every((term) => text.includes(term));
  });
  const filtered = limited ? matching : matching.filter((item) => !item.limited);
  if (sort === 'power' || sort === 'luck') {
    filtered.sort((a, b) => (b.stats?.[sort] ?? 0) - (a.stats?.[sort] ?? 0));
  } else if (rank && upToRank) {
    filtered.sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));
  }
  function reset() {
    setQuery('');
    setGroup('');
    setPower('');
    setUpToRank(true);
    setLimited(false);
    setSort('rank');
    setLimit(24);
    search.current?.focus();
  }
  return (
    <section aria-label={label}>
      <div className={styles.controls}>
        <SearchField
          ref={search}
          className={styles.search}
          aria-label={'Search ' + label}
          placeholder={'Search ' + label}
          value={query}
          onFocus={loadRest}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(24);
            loadRest();
          }}
        />
        {by && (
          <div className={styles.filter}>
            {options.length <= 6 ? (
              <select
                className="w-full"
                aria-label={'Filter by ' + by}
                value={group}
                onChange={(event) => {
                  setGroup(event.target.value);
                  setLimit(24);
                }}
              >
                <option value="">All {by}</option>
                {options.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            ) : (
              <ItemPicker
                label={'Filter by ' + by}
                hideLabel
                value={group}
                clearable
                clearLabel={'All ' + by}
                // With ranks, the pick is the hunter's own rank, which "Available at my rank" then reads.
                placeholder={ranks ? 'My rank' : 'All ' + by}
                options={options.map((name) => ({ value: name, name, image: groupImages?.[name] }))}
                onChange={(value) => {
                  setGroup(value);
                  // The checkbox goes away with the rank, so it mustn't keep filtering out of sight.
                  if (!value) setUpToRank(true);
                  setLimit(24);
                }}
              />
            )}
          </div>
        )}
        {types && (
          <div className={styles.filter}>
            <ItemPicker
              label="Filter by equipment"
              hideLabel
              value={power}
              clearable
              clearLabel="All equipment"
              placeholder="All equipment"
              options={[...new Set(entries.map((item) => item.type).filter((value): value is string => !!value))]
                .sort()
                .map((value) => ({
                  value,
                  name: value === 'base' ? 'Bases' : value[0].toUpperCase() + value.slice(1),
                  image: value === 'base' ? itemImageUrl(TYPE_ART.base) : '/images/power-types/' + value + '.png',
                }))}
              onChange={(value) => {
                setPower(value);
                setLimit(24);
              }}
            />
          </div>
        )}
        {ranks && (
          <div className="flex w-full flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              Sort by
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setLimit(24);
                }}
              >
                <option value="rank">Rank</option>
                <option value="power">Highest power</option>
                <option value="luck">Highest luck</option>
              </select>
            </label>
            {rank && (
              <label className="flex min-h-8 items-center gap-2">
                <input
                  type="checkbox"
                  checked={upToRank}
                  onChange={(e) => {
                    setUpToRank(e.target.checked);
                    setLimit(24);
                  }}
                />
                Available at my rank
              </label>
            )}
            <label className="flex min-h-8 items-center gap-2">
              <input
                type="checkbox"
                checked={limited}
                onChange={(e) => {
                  setLimited(e.target.checked);
                  setLimit(24);
                }}
              />
              Include limited editions
            </label>
          </div>
        )}
        <span aria-live="polite" className="text-sm text-(--muted)">
          {filtered.length === entries.length
            ? total.toLocaleString('en-US')
            : filtered.length.toLocaleString('en-US') + ' of ' + total.toLocaleString('en-US')}
          {' ' + (noun ?? (total === 1 ? 'entry' : 'entries'))}
        </span>
        {(query || power || group || limited || !upToRank || sort !== 'rank') && (
          <button type="button" className="min-h-9 text-sm text-(--plum) underline" onClick={reset}>
            Clear filters
          </button>
        )}
      </div>
      {restFailed && (
        <p role="alert">
          Couldn’t load the rest of the list.{' '}
          <button type="button" className="min-h-10 text-(--plum) underline" onClick={loadRest}>
            Try again
          </button>
        </p>
      )}
      {!filtered.length && waiting && <p role="status">Loading the full list…</p>}
      {!filtered.length && !waiting && (
        <p>
          {matching.length ? (
            <>
              No matches with limited editions hidden.{' '}
              <button
                type="button"
                className="min-h-10 text-(--plum) underline"
                onClick={() => {
                  setLimited(true);
                  setLimit(24);
                  search.current?.focus();
                }}
              >
                Show {matching.length === 1 ? '1 limited edition' : matching.length + ' limited editions'}
              </button>
            </>
          ) : query.trim() ? (
            'No matches. Try a shorter name.'
          ) : (
            'No matches for these filters.'
          )}
        </p>
      )}
      <ul className={styles.list}>
        {filtered.slice(0, limit).map((item) => (
          <li className={styles.entry} key={item.href ?? item.name}>
            {item.image && <GameImage src={item.image} width={46} height={46} />}
            <div className="min-w-0">
              {!inlineLinks && !hideGroups && item.group && (
                <small>
                  {item.group}
                  {item.limited && item.detail !== 'Limited edition' && ' · Limited edition'}
                </small>
              )}
              <strong>{item.href ? <Link href={item.href}>{item.name}</Link> : item.name}</strong>
              {item.type && item.type !== 'base' && (
                <div>
                  <PowerTypeName type={item.type} />
                </div>
              )}
              {item.stats && (
                <div className="flex flex-wrap gap-x-3 gap-y-1 py-1 text-sm">
                  <span>
                    <StatIcon stat="power" /> {formatNumber(item.stats.power)} power
                  </span>
                  <span>
                    <StatIcon stat="luck" /> {item.stats.luck} luck
                  </span>
                  {item.stats.powerBonus && (
                    <span>
                      <StatIcon stat="power_bonus" /> {item.stats.powerBonus} power
                    </span>
                  )}
                </div>
              )}
              {item.text && <p>{item.text}</p>}
              {inlineLinks &&
                item.links?.map((link) => (
                  <div key={link.name}>
                    {link.href ? (
                      <Link className={styles.resultLink} href={link.href}>
                        {link.name}
                      </Link>
                    ) : (
                      link.name
                    )}
                  </div>
                ))}
              {item.detail && <small>{item.detail}</small>}
              {!inlineLinks && item.sections?.some((section) => section.links.length) && (
                <details>
                  <summary>{item.more ?? 'Details'}</summary>
                  {item.sections
                    .filter((section) => section.links.length)
                    .map((section) => (
                      <div key={section.title}>
                        <p className="mt-2 text-sm font-semibold">{section.title}</p>
                        <ul>
                          {section.links.map((link, i) => (
                            <li key={i}>{link.href ? <Link href={link.href}>{link.name}</Link> : link.name}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </details>
              )}
              {!inlineLinks && item.links && item.links.length > 0 && (
                <details>
                  <summary>{item.more ?? 'Details'}</summary>
                  <ul>
                    {item.links.map((link, i) => (
                      <li key={i}>{link.href ? <Link href={link.href}>{link.name}</Link> : link.name}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </li>
        ))}
      </ul>
      {(filtered.length > limit || (waiting && !terms.length)) && (
        <button
          type="button"
          className="mt-4"
          onClick={() => {
            loadRest();
            setLimit(limit + 24);
          }}
        >
          Show {Math.min(24, (terms.length ? filtered.length : total) - limit)} more
        </button>
      )}
    </section>
  );
}
