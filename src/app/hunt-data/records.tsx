'use client';

import { LoadFailed } from '@/components/load-failed';
import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LootYield } from './loot-yield';
import { ItemPicker } from '@/components/item-picker';
import { type View, indexChoices, lookups, lootTable, type Choice, type Lookup } from '@/lib/hunt-data';
import { choicesUrl, periodsUrl, recordsUrl, results, toChoices, toDrops, toPeriods } from '@/lib/mhct';
import { huntTools } from '@/lib/hunt-tools';
import { loadItemIndex, loadMouseIndex } from '@/lib/client-index';
import { Link } from '@/components/site-link';
import { Results, action } from './results';
import { LookupExamples } from './lookup-examples';
import { Scavenger } from './scavenger';

/** One request to api.mouse.rip, turned into what the page shows. `null` asks for nothing, for a list a lookup lacks. */
function useRecords<T>(url: string | null, convert: (data: unknown) => T) {
  const [attempt, setAttempt] = useState(0);
  const key = url + '#' + attempt;
  const [state, setState] = useState<{ key: string; data: T } | { key: string; failed: true }>();
  // The latest conversion, without asking again when only the function's identity changes.
  const converter = useRef(convert);
  useEffect(() => {
    converter.current = convert;
  });
  useEffect(() => {
    if (url === null) return;
    const controller = new AbortController();
    void fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = converter.current(await response.json());
        if (!controller.signal.aborted) setState({ key, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ key, failed: true });
      });
    return () => controller.abort();
  }, [url, key]);
  const current = state?.key === key ? state : undefined;
  return {
    loaded: current && 'data' in current ? { data: current.data } : undefined,
    failed: current !== undefined && 'failed' in current,
    retry: () => setAttempt((count) => count + 1),
  };
}

function Load<T>({
  url,
  convert,
  onRetry,
  children,
}: {
  url: string;
  convert: (data: unknown) => T;
  onRetry: () => void;
  children: (data: T) => React.ReactNode;
}) {
  const { loaded, failed, retry } = useRecords<T>(url, convert);
  if (failed)
    return (
      <LoadFailed
        retry={() => {
          onRetry();
          retry();
        }}
      >
        Couldn’t load records from MHCT.
      </LoadFailed>
    );
  if (!loaded)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Loading records…
      </p>
    );
  return children(loaded.data);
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
  const [lookup, setLookup] = useState<ReturnType<typeof indexChoices>>();
  useEffect(() => {
    if (!other) return;
    const controller = new AbortController();
    void fetch(choicesUrl(other), { signal: controller.signal })
      .then(async (response) => (response.ok ? toChoices(await response.json()) : []))
      .then((choices) => {
        if (controller.signal.aborted) return;
        const find = indexChoices(choices);
        setLookup(() => find);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [other]);
  if (!other || !lookup) return undefined;
  return (name: string) => {
    const id = lookup(name)?.value;
    return id ? '/' + huntTools[other].slug + '?id=' + encodeURIComponent(id) : undefined;
  };
}

/**
 * The site's own page for the chosen mouse or item, once the search indexes load. It goes by the game's type when
 * MHCT's list has one, and otherwise by name: MHCT names mice without the " Mouse" that the game adds, so "Glazy" is
 * Glazy Mouse. A name with no match gets no link.
 */
function useSitePage(kind: Lookup, choice: Choice | undefined) {
  const name = choice?.name;
  const type = choice?.type;
  const pageKind = choice?.kind;
  const [found, setFound] = useState<{ name: string; page?: { href: string; title: string } }>();
  useEffect(() => {
    if (!name) return;
    let alive = true;
    // A clue can be a mouse or an item. Only consult both indexes when MHCT doesn't tell us which.
    const mice =
      kind === 'mouse' || (kind === 'mousemaps' && pageKind !== 'item') ? loadMouseIndex() : Promise.resolve([]);
    const items = kind === 'mouse' || pageKind === 'mouse' ? Promise.resolve([]) : loadItemIndex();
    void Promise.all([mice, items])
      .then(([mouseList, itemList]) => {
        if (!alive) return;
        const mouse = type
          ? mouseList.find((entry) => entry.type === type)
          : mouseList.find((entry) => entry.name === name || entry.name === name + ' Mouse');
        const item = type
          ? itemList.find((entry) => entry.type === type)
          : itemList.find((entry) => entry.name === name);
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
  }, [kind, name, type, pageKind]);
  return found && found.name === name ? found.page : undefined;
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
  const choices = useRecords(choicesUrl(kind), toChoices);
  const periodChoices = useRecords(timed ? periodsUrl() : null, toPeriods);
  const options = choices.loaded?.data;
  // Without the list of periods, all time still works.
  const periods = periodChoices.loaded?.data ?? (periodChoices.failed ? ALL_TIME : undefined);
  const linked = kind === 'loot' ? params.get('item') : null;
  const id = params.get('id') ?? (linked ? options?.find((choice) => choice.type === linked)?.value : undefined) ?? '';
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
  // These buttons stay mounted during a retry. Focusing the field itself would open the list.
  function focusPicker(index = 0) {
    pickerRef.current?.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="listbox"]')[index]?.focus();
  }
  function update(name: string, value: string) {
    picked.current = true;
    setSpoken('');
    const url = new URL(window.location.href);
    if (name === 'id') {
      url.searchParams.delete('item');
      if (kind === 'loot' && (!value || options?.find((o) => o.value === value)?.type === 'bland_queso_cheese'))
        url.searchParams.delete('trap');
    }
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
    window.history.replaceState(null, '', url);
  }
  const url = recordsUrl(kind, id, timed ? time : undefined);
  const showAllTime =
    timed && time !== 'all_time'
      ? () => {
          focusPicker(periodChoices.failed ? 0 : 1);
          update('time', '');
        }
      : undefined;
  const linkFor = usePairedLinks(kind);
  const page = useSitePage(kind, valid ? options?.find((o) => o.value === id) : undefined);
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
        {timed && !periodChoices.failed && (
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
      {choices.failed && (
        <LoadFailed
          retry={() => {
            focusPicker();
            choices.retry();
          }}
        >
          Couldn’t load records from MHCT.
        </LoadFailed>
      )}
      {(periodChoices.failed || validTime === false) && (
        <div>
          {periodChoices.failed ? (
            <LoadFailed
              retry={() => {
                focusPicker();
                periodChoices.retry();
              }}
            >
              {time !== 'all_time' ? 'Couldn’t load time periods.' : 'Only all-time results are available.'}
            </LoadFailed>
          ) : (
            <p role="alert" className="text-sm text-destructive">
              Choose an available time period to see records.
            </p>
          )}
          {time !== 'all_time' && (
            <button type="button" className={action + ' min-h-10'} onClick={showAllTime}>
              Search all time
            </button>
          )}
        </div>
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
              focusPicker();
            }}
          />
        ) : (
          !choices.failed && <div className="h-9" />
        ))}
      {id && !options && !choices.failed && (
        <p role="status" className="text-sm text-muted-foreground">
          Loading records…
        </p>
      )}
      {linked && options && !id && <p role="alert">No matching item in the MHCT records.</p>}
      {kind === 'loot' && (
        <LootYield slug={page?.href.slice('/items/'.length)} initialTrap={params.get('trap') ?? ''} />
      )}
      {id && valid === false && (
        <p role="alert" className="text-sm text-destructive">
          MHCT has no match for this link. Choose another {lookups[kind].toLowerCase()}.
        </p>
      )}
      {valid &&
        validTime &&
        (kind === 'loot' ? (
          <Load url={url} onRetry={focusPicker} convert={toDrops}>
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
          <Load url={url} onRetry={focusPicker} convert={(data) => results(kind, data)}>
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

function ScavengerPlanner() {
  const names = useRecords(choicesUrl('loot'), toChoices);
  return <Scavenger options={names.loaded?.data} failed={names.failed} retry={names.retry} />;
}

export function Records({ kind }: { kind: View }) {
  if (kind === 'scavenger') return <ScavengerPlanner />;
  return <LookupForm kind={kind} timed={kind === 'mouse' || kind === 'loot'} />;
}
