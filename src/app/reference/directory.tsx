'use client';
import { LoadFailed } from '@/components/load-failed';
import { NativeSelect } from '@/components/ui/native-select';
import { TYPE_ART } from '../items/type-art';
import { itemImageUrl } from '@/lib/image-urls';
import { ItemPicker } from '@/components/item-picker';
import { SearchField } from '@/components/field-guide/search-field';
import { formatNumber } from '@/utils';
import { useRef, useState } from 'react';
import { useResultFocus } from '@/lib/use-result-focus';
import { loadReferenceEntries } from '@/lib/client-index';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { StatIcon } from '@/components/trap-stat';
import { PowerTypeName } from '@/components/power-type';
import { compactSearchParts, hasSearchWords, searchWords } from '@/lib/normalize-search-text';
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
  detailHref?: string;
  estimator?: string;
  aliases?: string[];
  type?: string;
  group?: string;
  links?: { name: string; href?: string }[];
  /**
   * For an entry sent without its links, which arrive with the full list (see `rest`): a page that already shows
   * the same list. It is what the entry offers until the links load, and all it offers without JavaScript.
   */
  linksAt?: { href: string; name: string };
  more?: string;
  search?: string;
};

/**
 * Each entry's text as the search reads it, worked out once: normalizing every entry again on each key was slow.
 * Each part is compacted by itself, so "zugzwangs" finds Zugzwang's Tower and a word can't match across two parts.
 */
const searchText = new WeakMap<Entry, string>();
function textOf(item: Entry): string {
  let text = searchText.get(item);
  if (text === undefined) {
    text = compactSearchParts([
      item.name,
      item.type,
      item.text,
      item.group,
      item.detail,
      item.search,
      ...(item.links ?? []).map((link) => link.name),
    ]);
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
}) {
  const search = useRef<HTMLInputElement>(null);
  const [upToRank, setUpToRank] = useState(true);
  const [limited, setLimited] = useState(false);
  const [sort, setSort] = useState('rank');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [power, setPower] = useState('');
  const [limit, setLimit] = useState(24);
  // The whole list once it has loaded. It replaces the page's first entries, so the two can't disagree on order.
  const [all, setAll] = useState<Entry[]>();
  const [restFailed, setRestFailed] = useState(false);
  // Only once the full list has been asked for, so a page without JavaScript never says it's loading.
  const [asked, setAsked] = useState(false);
  const entries = all ?? first;
  const total = rest && !all ? rest.total : entries.length;
  const partial = Boolean(rest) && !all;
  const loading = partial && asked && !restFailed;
  const { listRef, focusNext } = useResultFocus<HTMLUListElement>(limit, ':scope > li', loading);
  function loadRest() {
    if (!rest || all || loading) return;
    setAsked(true);
    setRestFailed(false);
    loadReferenceEntries<Entry>(rest.file).then(setAll, () => setRestFailed(true));
  }
  const terms = searchWords(query);
  const exact = terms.join('');
  const rank = ranks?.find((r) => r.name === group);
  const options = ranks?.map((r) => r.name) ?? [
    ...new Set(entries.map((item) => item.group).filter((value): value is string => !!value)),
  ];
  const matching = entries.filter((item) => {
    if (power && item.type !== power) return false;
    if (rank && upToRank) {
      if (item.rank === undefined || item.rank > rank.order) return false;
    } else if (group && item.group !== group) return false;
    return item.aliases?.includes(exact) || hasSearchWords(textOf(item), terms);
  });
  const filtered = limited ? matching : matching.filter((item) => !item.limited);
  if (sort === 'power' || sort === 'luck') {
    filtered.sort((a, b) => (b.stats?.[sort] ?? 0) - (a.stats?.[sort] ?? 0));
  } else if (rank && upToRank) {
    filtered.sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));
  }
  const remaining = (partial && !terms.length ? total : filtered.length) - limit;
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
          onFocus={() => {
            if (!restFailed) loadRest();
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(24);
            loadRest();
          }}
        />
        {by && (
          <div className={styles.filter}>
            {options.length <= 6 ? (
              <NativeSelect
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
              </NativeSelect>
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
              <NativeSelect
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setLimit(24);
                }}
              >
                <option value="rank">Rank</option>
                <option value="power">Highest power</option>
                <option value="luck">Highest luck</option>
              </NativeSelect>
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
          {loading ? (
            'Loading the full list…'
          ) : restFailed ? (
            'Showing partial results'
          ) : (
            <>
              {filtered.length === entries.length
                ? total.toLocaleString('en-US')
                : filtered.length.toLocaleString('en-US') + ' of ' + total.toLocaleString('en-US')}
              {' ' + (noun ?? (total === 1 ? 'entry' : 'entries'))}
            </>
          )}
        </span>
        {(query || power || group || limited || !upToRank || sort !== 'rank') && (
          <button type="button" className="min-h-9 text-sm text-(--plum) underline" onClick={reset}>
            Clear filters
          </button>
        )}
      </div>
      {restFailed && (
        <LoadFailed
          className="text-sm"
          retry={() => {
            // A failed expansion already increased the requested limit. Return to the first
            // missing row after the retry, or to the filter if that initiated the request.
            if (limit > first.length) focusNext(first.length);
            else search.current?.focus();
            loadRest();
          }}
        >
          Couldn’t load the rest of the list.
        </LoadFailed>
      )}
      {!filtered.length && !partial && (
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
      <ul className={styles.list} ref={listRef}>
        {filtered.slice(0, limit).map((item) => (
          <li tabIndex={-1} className={styles.entry} key={item.href ?? item.name}>
            {item.image && <GameImage src={item.image} width={46} height={46} />}
            <div className="min-w-0">
              {!hideGroups && item.group && (
                <small>
                  {item.group}
                  {item.limited && item.detail !== 'Limited edition' && ', limited edition'}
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
              {!item.more &&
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
              {item.detail && (
                <small>
                  {item.detailHref ? (
                    <Link className={styles.resultLink} href={item.detailHref}>
                      {item.detail}
                    </Link>
                  ) : (
                    item.detail
                  )}
                </small>
              )}
              {item.estimator && (
                <Link
                  className="inline-block py-1 text-sm"
                  href={item.estimator}
                  aria-label={`Try in the estimator (${item.name})`}
                >
                  Try in the estimator
                </Link>
              )}
              {item.more && (item.links?.length || item.linksAt) && (
                // One element for both states, so an entry opened while its links load stays open when they arrive.
                <details onToggle={item.links ? undefined : (event) => event.currentTarget.open && loadRest()}>
                  <summary>{item.more}</summary>
                  {item.links ? (
                    <ul>
                      {item.links.map((link, i) => (
                        <li key={i}>{link.href ? <Link href={link.href}>{link.name}</Link> : link.name}</li>
                      ))}
                    </ul>
                  ) : (
                    item.linksAt && (
                      <p>
                        <Link href={item.linksAt.href}>{item.linksAt.name}</Link>
                        {loading && <span> Loading the list…</span>}
                      </p>
                    )
                  )}
                </details>
              )}
            </div>
          </li>
        ))}
      </ul>
      {remaining > 0 && !restFailed && (
        <button
          type="button"
          className="mt-4"
          disabled={loading}
          onClick={(event) => {
            if (event.detail === 0) focusNext();
            loadRest();
            setLimit(limit + 24);
          }}
        >
          Show {Math.min(24, remaining)} more
        </button>
      )}
    </section>
  );
}
