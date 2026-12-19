'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ItemPicker } from '@/components/item-picker';
import { SectionHeading } from '@/components/section-heading';
import {
  type View,
  lookups,
  lootTable,
  type Choice,
  type DataSet,
  type Deadline,
  type Drop,
  type Lookup,
} from '@/lib/hunt-data';
import { huntTools } from '@/lib/hunt-tools';
import { loadItemIndex, loadMouseIndex } from '@/lib/client-index';
import { LOCATION_ALIASES } from '@/lib/map-plan';
import lookup from '@/data/generated/name-lookup.json';
import { Link } from '@/components/site-link';
import { Results, action } from './results';
import { LookupExamples } from './lookup-examples';
import { Scavenger } from './scavenger';

/** One request to the records route. `null` asks for nothing, for a lookup that has no such list. */
function useRecords<T>(query: string | null) {
  const [attempt, setAttempt] = useState(0);
  const key = query + '#' + attempt;
  const [state, setState] = useState<{ key: string; data: T } | { key: string; failed: true }>();
  useEffect(() => {
    if (query === null) return;
    const controller = new AbortController();
    void fetch('/hunt-data/records?kind=' + query, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data: T = await response.json();
        if (!controller.signal.aborted) setState({ key, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ key, failed: true });
      });
    return () => controller.abort();
  }, [query, key]);
  const current = state?.key === key ? state : undefined;
  return {
    loaded: current && 'data' in current ? { data: current.data } : undefined,
    failed: current !== undefined && 'failed' in current,
    retry: () => setAttempt((count) => count + 1),
  };
}

function LoadFailed({ children, retry }: { children: React.ReactNode; retry: () => void }) {
  return (
    <p role="alert">
      {children}{' '}
      <button type="button" className={action} onClick={retry}>
        Try again
      </button>
    </p>
  );
}

function Load<T>({ query, children }: { query: string; children: (data: T) => React.ReactNode }) {
  const { loaded, failed, retry } = useRecords<T>(query);
  if (failed) return <LoadFailed retry={retry}>Couldn’t load records from MHCT.</LoadFailed>;
  if (!loaded) return <p role="status">Loading records…</p>;
  return children(loaded.data);
}

const locationSlugs = lookup.location as Record<string, string>;

/** Each lookup's results name what the paired lookup searches for: a map's clues are the mice "Maps by clue" takes. */
const PAIRED: Partial<Record<Lookup, Lookup>> = {
  map: 'mousemaps',
  mousemaps: 'map',
  convertible: 'itemconvertibles',
  itemconvertibles: 'convertible',
};

/**
 * Links each result name to the paired lookup. The choices load in the background, so the results don't wait for
 * them, and a failed load leaves the names as plain text.
 */
function usePairedLinks(kind: Lookup) {
  const other = PAIRED[kind];
  const [ids, setIds] = useState<Map<string, string>>();
  useEffect(() => {
    if (!other) return;
    const controller = new AbortController();
    void fetch('/hunt-data/records?kind=' + other, { signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<Choice[]>) : []))
      .then((choices) => {
        if (!controller.signal.aborted) setIds(new Map(choices.map((choice) => [choice.name, choice.value])));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [other]);
  if (!other || !ids) return undefined;
  return (name: string) => {
    const id = ids.get(name);
    return id ? '/' + huntTools[other].slug + '?id=' + encodeURIComponent(id) : undefined;
  };
}

/**
 * The site's own page for the chosen mouse or item, once the search indexes load. MHCT names mice without the
 * " Mouse" that the game adds, so "Glazy" is Glazy Mouse. A name with no match gets no link.
 */
function useSitePage(kind: Lookup, name: string | undefined) {
  const [found, setFound] = useState<{ name: string; page?: { href: string; title: string } }>();
  useEffect(() => {
    if (!name) return;
    let alive = true;
    const mice = kind === 'mouse' || kind === 'mousemaps' ? loadMouseIndex() : Promise.resolve([]);
    const items = kind === 'mouse' ? Promise.resolve([]) : loadItemIndex();
    void Promise.all([mice, items])
      .then(([mouseList, itemList]) => {
        if (!alive) return;
        const mouse = mouseList.find((entry) => entry.name === name || entry.name === name + ' Mouse');
        const item = itemList.find((entry) => entry.name === name);
        const page = mouse
          ? { href: '/mice/' + mouse.type.replaceAll('_', '-'), title: mouse.name }
          : item
            ? { href: '/items/' + item.type.replaceAll('_', '-'), title: item.name }
            : undefined;
        setFound({ name, page });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [kind, name]);
  return found && found.name === name ? found.page : undefined;
}

function EventTimer({ event }: { event: Deadline | null }) {
  const [now, setNow] = useState(() => Date.now());
  const end = event?.timestamp ?? 0;
  const active = end > now;
  useEffect(() => {
    if (!active) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [active]);
  const timers = (
    <>
      For location cycles such as the Forbidden Grove gates, see the{' '}
      <Link href="/#timers-heading" className={action}>
        location timers
      </Link>
      .
    </>
  );
  if (!event) return <p>MHCT hasn’t posted the next event time yet. {timers}</p>;
  if (!active)
    return (
      <p>
        No countdown is running. The last one, {event.name.replace(/\s+ends!?$/i, '')}, ended{' '}
        <time dateTime={new Date(end).toISOString()}>
          {new Date(end).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
        </time>
        . {timers}
      </p>
    );
  const seconds = Math.max(0, Math.floor((end - now) / 1000));
  return (
    <section className="space-y-3">
      <SectionHeading>{event.name}</SectionHeading>
      <time dateTime={new Date(end).toISOString()}>
        {new Date(end).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })}
      </time>
      <p role="timer" className="mt-4 text-3xl font-bold tabular-nums">
        {Math.floor(seconds / 86400)}d {Math.floor(seconds / 3600) % 24}h {Math.floor(seconds / 60) % 60}m{' '}
        {seconds % 60}s
      </p>
      <p>
        {Math.floor(seconds / 900)} {Math.floor(seconds / 900) === 1 ? 'horn call' : 'horn calls'} left at 15-minute
        intervals.
      </p>
    </section>
  );
}

const ALL_TIME: Choice[] = [{ value: 'all_time', name: 'All time' }];

/** Hands a result count up to the form's live region once the rows are on screen. */
function Count({ rows, say }: { rows: number; say: (text: string) => void }) {
  useEffect(() => say(rows + (rows === 1 ? ' result' : ' results')), [rows, say]);
  return null;
}

/**
 * The form shows at once and its lists fill in when MHCT answers, so a slow or failed load still leaves something
 * to use.
 */
function LookupForm({ kind, timed = false }: { kind: Lookup; timed?: boolean }) {
  const params = useSearchParams();
  const choices = useRecords<Choice[]>(kind);
  const periodChoices = useRecords<Choice[]>(timed ? 'periods' : null);
  const options = choices.loaded?.data;
  // Without the list of periods, all time still works.
  const periods = periodChoices.loaded?.data ?? (periodChoices.failed ? ALL_TIME : undefined);
  const id = params.get('id') ?? '';
  const time = params.get('time') ?? 'all_time';
  const validTime = !timed || time === 'all_time' || periods?.some((p) => p.value === time);
  const valid = options?.some((o) => o.value === id);
  // Spoken only after the hunter picks something, not for a page opened from a shared link.
  const [spoken, setSpoken] = useState('');
  const picked = useRef(false);
  const say = React.useCallback((text: string) => {
    if (picked.current) setSpoken(text);
  }, []);
  const pickerRef = useRef<HTMLDivElement>(null);
  function update(name: string, value: string) {
    picked.current = true;
    setSpoken('');
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
    window.history.replaceState(null, '', url);
  }
  const query = kind + '&id=' + encodeURIComponent(id) + (timed ? '&time=' + encodeURIComponent(time) : '');
  const showAllTime = timed && time !== 'all_time' ? () => update('time', '') : undefined;
  const linkFor = usePairedLinks(kind);
  const page = useSitePage(kind, valid ? options?.find((o) => o.value === id)?.name : undefined);
  return (
    <>
      <p role="status" aria-atomic="true" className="sr-only">
        {spoken}
      </p>
      <div ref={pickerRef} className="grid max-w-3xl gap-4 sm:grid-cols-2">
        <ItemPicker
          label={lookups[kind]}
          options={options ?? []}
          value={valid ? id : ''}
          onChange={(value) => update('id', value)}
          loading={!options && !choices.failed}
          failed={choices.failed}
          clearable
          clearLabel="Clear selection"
        />
        {timed && (
          <ItemPicker
            label="Time period"
            options={periods ?? ALL_TIME}
            value={time}
            required
            loading={!periods}
            placeholder="Choose a valid period"
            onChange={(value) => update('time', value)}
          />
        )}
      </div>
      {choices.failed && <LoadFailed retry={choices.retry}>Couldn’t load records from MHCT.</LoadFailed>}
      {periodChoices.failed && (
        <LoadFailed retry={periodChoices.retry}>
          Couldn’t load time periods. Only all-time results are available.
        </LoadFailed>
      )}
      {page && (
        <p className="text-sm">
          <Link href={page.href} className={action}>
            Go to the {page.title} page
          </Link>
        </p>
      )}
      {/* The examples are a row of 36px pictures; hold their place while the list they're picked from loads. */}
      {!id &&
        (options ? (
          <LookupExamples
            kind={kind}
            options={options}
            choose={(value) => {
              update('id', value);
              // The examples go once something is picked, taking focus with them. The picker's "show options"
              // button keeps focus nearby without opening the list the way the field would.
              requestAnimationFrame(() =>
                pickerRef.current?.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')?.focus(),
              );
            }}
          />
        ) : (
          !choices.failed && <div className="h-9" />
        ))}
      {id && !options && !choices.failed && <p role="status">Loading records…</p>}
      {id && valid === false && (
        <p role="alert">MHCT has no match for this link. Choose another {lookups[kind].toLowerCase()}.</p>
      )}
      {validTime === false && (
        <div>
          <p role="alert">Choose an available time period to see records.</p>
          <button type="button" className={action + ' min-h-10'} onClick={showAllTime}>
            Search all time
          </button>
        </div>
      )}
      {valid &&
        validTime &&
        (kind === 'loot' ? (
          <Load<Drop[]> query={query}>
            {(rows) => {
              const data = lootTable(rows);
              return (
                <>
                  <Count rows={data.rows.length} say={say} />
                  <Results data={data} rates="loot" showAllTime={showAllTime} />
                </>
              );
            }}
          </Load>
        ) : (
          <Load<DataSet> query={query}>
            {(data) => (
              <>
                <Count rows={data.rows.length} say={say} />
                <Results
                  data={data}
                  rates={kind === 'mouse' ? kind : undefined}
                  showAllTime={showAllTime}
                  linkFor={linkFor}
                />
              </>
            )}
          </Load>
        ))}
    </>
  );
}

/**
 * Links for the Relic Hunter history and MHCT statistics tables: a location name goes to its location page, and a
 * mouse name to its mouse page once the mouse index has loaded. Anything else stays plain text.
 */
function useNameLinks(kind: 'history' | 'stats') {
  const [mice, setMice] = useState<Map<string, string>>();
  useEffect(() => {
    if (kind !== 'stats') return;
    let alive = true;
    loadMouseIndex()
      .then((list) => {
        if (alive) setMice(new Map(list.map((mouse) => [mouse.name, '/mice/' + mouse.type.replaceAll('_', '-')])));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [kind]);
  return (name: string) => {
    if (kind === 'stats') return mice?.get(name) ?? mice?.get(name + ' Mouse');
    const slug = locationSlugs[name.toLowerCase()] ?? locationSlugs[(LOCATION_ALIASES[name] ?? '').toLowerCase()];
    return slug ? '/locations/' + slug : undefined;
  };
}

function Tables({ kind, sets }: { kind: 'history' | 'stats'; sets: DataSet[] }) {
  const linkFor = useNameLinks(kind);
  return sets.map((set) => <Results key={set.title} data={set} linkFor={linkFor} />);
}

function ScavengerPlanner() {
  const names = useRecords<Choice[]>('loot');
  return <Scavenger options={names.loaded?.data} failed={names.failed} retry={names.retry} />;
}

export function Records({ kind }: { kind: View }) {
  if (kind === 'event') return <Load<Deadline | null> query="event">{(event) => <EventTimer event={event} />}</Load>;
  if (kind === 'history' || kind === 'stats')
    return <Load<DataSet[]> query={kind}>{(sets) => <Tables kind={kind} sets={sets} />}</Load>;
  if (kind === 'scavenger') return <ScavengerPlanner />;
  return <LookupForm kind={kind} timed={kind === 'mouse' || kind === 'loot'} />;
}
