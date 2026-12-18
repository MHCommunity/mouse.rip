'use client';

import React, { useEffect, useState } from 'react';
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
import { Link } from '@/components/site-link';
import { Results, action } from './results';
import { LookupExamples } from './lookup-examples';
import { Scavenger } from './scavenger';

function Load<T>({
  query,
  children,
  fallback,
}: {
  query: string;
  children: (data: T) => React.ReactNode;
  fallback?: T;
}) {
  const [attempt, retry] = useState(0);
  const key = query + '#' + attempt;
  const [state, setState] = useState<{ key: string; data: T } | { key: string; failed: true }>();
  useEffect(() => {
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
  if (state?.key !== key) return <p role="status">Loading records…</p>;
  if ('failed' in state)
    return (
      <>
        <p role="alert">
          {fallback
            ? 'Couldn’t load time periods. Only all-time results are available.'
            : 'Couldn’t load records from MHCT.'}{' '}
          <button className={action} onClick={() => retry(attempt + 1)}>
            Try again
          </button>
        </p>
        {fallback && children(fallback)}
      </>
    );
  return children(state.data);
}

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
        No countdown is running. The last one, {event.name}, ended{' '}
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

function LookupForm({ kind, options, periods }: { kind: Lookup; options: Choice[]; periods?: Choice[] }) {
  const params = useSearchParams();
  const id = params.get('id') ?? '';
  const time = params.get('time') ?? 'all_time';
  const validTime = !periods || time === 'all_time' || periods.some((p) => p.value === time);
  const valid = options.some((o) => o.value === id);
  function update(name: string, value: string) {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
    window.history.replaceState(null, '', url);
  }
  const query = kind + '&id=' + encodeURIComponent(id) + (periods ? '&time=' + encodeURIComponent(time) : '');
  const showAllTime = periods && time !== 'all_time' ? () => update('time', '') : undefined;
  const linkFor = usePairedLinks(kind);
  const page = useSitePage(kind, valid ? options.find((o) => o.value === id)?.name : undefined);
  return (
    <>
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
        <ItemPicker
          label={lookups[kind]}
          options={options}
          value={valid ? id : ''}
          onChange={(value) => update('id', value)}
          clearable
          clearLabel="Clear selection"
        />
        {periods && (
          <ItemPicker
            label="Time period"
            options={periods}
            value={time}
            required
            placeholder="Choose a valid period"
            onChange={(value) => update('time', value)}
          />
        )}
      </div>
      {page && (
        <p className="text-sm">
          <Link href={page.href} className={action}>
            Go to the {page.title} page
          </Link>
        </p>
      )}
      {!id && <LookupExamples kind={kind} options={options} choose={(value) => update('id', value)} />}
      {id && !valid && (
        <p role="alert">MHCT has no match for this link. Choose another {lookups[kind].toLowerCase()}.</p>
      )}
      {!validTime && (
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
            {(rows) => <Results data={lootTable(rows)} rates="loot" showAllTime={showAllTime} />}
          </Load>
        ) : (
          <Load<DataSet> query={query}>
            {(data) => (
              <Results
                data={data}
                rates={kind === 'mouse' ? kind : undefined}
                showAllTime={showAllTime}
                linkFor={linkFor}
              />
            )}
          </Load>
        ))}
    </>
  );
}

export function Records({ kind }: { kind: View }) {
  if (kind === 'event') return <Load<Deadline | null> query="event">{(event) => <EventTimer event={event} />}</Load>;
  if (kind === 'history' || kind === 'stats')
    return <Load<DataSet[]> query={kind}>{(sets) => sets.map((set) => <Results key={set.title} data={set} />)}</Load>;
  if (kind === 'scavenger') return <Load<Choice[]> query="loot">{(options) => <Scavenger options={options} />}</Load>;
  if (kind === 'mouse' || kind === 'loot')
    return (
      <Load<Choice[]> query={kind}>
        {(options) => (
          <Load<Choice[]> query="periods" fallback={[{ value: 'all_time', name: 'All time' }]}>
            {(periods) => <LookupForm kind={kind} options={options} periods={periods} />}
          </Load>
        )}
      </Load>
    );
  return <Load<Choice[]> query={kind}>{(options) => <LookupForm kind={kind} options={options} />}</Load>;
}
