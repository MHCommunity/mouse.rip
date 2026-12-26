import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Place } from './place';
import { SectionHeading } from '@/components/section-heading';
import { compareCheeseOrder } from '@/lib/cheese-order';
import { useResultFocus } from '@/lib/use-result-focus';
import { groupDrops, indexChoices, matchItems, SMALL_SAMPLE, type Choice, type Drop } from '@/lib/hunt-data';
import { recordsUrl, toDrops } from '@/lib/mhct';
import { formatCount } from '@/utils';
import { action } from './results';

const list = new Intl.ListFormat('en', { type: 'conjunction' });

/** Locations shown before "Show more". Three common items can drop in nearly sixty places. */
const GROUPS = 10;

type ItemRecord = { name: string; drops: Drop[] };
type Plan = { groups: ReturnType<typeof groupDrops>; records: ItemRecord[]; missing: string[]; failed: string[] };

/**
 * The box shows at once. `options` is MHCT's list of item names, which arrives a moment later: until it does, pasted
 * names can't be matched, so the search waits for it. `failed` and `retry` are for a list that didn't arrive.
 */
export function Scavenger({
  options,
  failed = false,
  retry,
}: {
  options: Choice[] | undefined;
  failed?: boolean;
  retry?: () => void;
}) {
  const [text, setText] = useState('');
  const [plan, setPlan] = useState<Plan>();
  const [pending, setPending] = useState(false);
  const [shown, setShown] = useState(GROUPS);
  const { listRef, focusNext } = useResultFocus<HTMLDivElement>(shown, ':scope > details > summary');
  const input = useRef<HTMLTextAreaElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const lookup = useMemo(() => options && indexChoices(options), [options]);
  const { items, unknown } = useMemo(
    () => (lookup && text ? matchItems(text, lookup) : { items: [], unknown: [] }),
    [text, lookup],
  );
  const checked = items.filter((item) => !plan?.failed.includes(item.name));
  function edit(value: string) {
    request.current?.abort();
    setPending(false);
    setPlan(undefined);
    setText(value);
  }

  async function search(previous?: Plan) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    // On retry, keep the results already on screen and request only the items that failed.
    const queue = previous ? items.filter((item) => previous.failed.includes(item.name)) : [...items];
    const complete = new Map(previous?.records.map((record) => [record.name, record]));
    setPending(true);
    if (!previous) {
      setPlan(undefined);
      setShown(GROUPS);
    }
    // Share cached loot results with the item lookup. Never send the pasted text.
    async function worker() {
      while (!controller.signal.aborted) {
        const item = queue.shift();
        if (!item) return;
        try {
          const response = await fetch(recordsUrl('loot', item.value), { signal: controller.signal });
          if (!response.ok) throw new Error();
          complete.set(item.name, { name: item.name, drops: toDrops(await response.json()) });
        } catch {
          // An absent entry stays distinct from an empty, successful lookup.
        }
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    if (controller.signal.aborted) return;
    // Keep pasted order inside each location regardless of which request finished first.
    const records = items.flatMap((item) => complete.get(item.name) ?? []);
    setPlan({
      records,
      groups: groupDrops(records),
      missing: records.filter((r) => !r.drops.length).map((r) => r.name),
      failed: items.filter((item) => !complete.has(item.name)).map((item) => item.name),
    });
    setPending(false);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
      <div className="space-y-4 rounded-xl border border-(--line) bg-(--panel) p-4 shadow-(--lift)">
        <label className="block font-medium">
          Paste one item per line
          <Textarea
            ref={input}
            className="mt-1.5"
            rows={5}
            placeholder={'Scrap Metal\nRadioactive Sludge'}
            value={text}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            Couldn’t load item names from MHCT.{' '}
            <button
              type="button"
              className={action}
              onClick={() => {
                input.current?.focus();
                retry?.();
              }}
            >
              Try again
            </button>
          </p>
        )}
        {!options && !failed && text.trim() && (
          <p role="status" className="text-sm text-muted-foreground">
            Loading item names…
          </p>
        )}
        {unknown.length > 0 && (
          <p className="text-sm wrap-anywhere">
            Couldn’t match {list.format(unknown)}. Use the item name from your map.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button disabled={pending || !items.length} onClick={() => search()}>
            Find hunting spots{items.length > 0 ? ` (${items.length})` : ''}
          </Button>
          <button
            className={action}
            type="button"
            onClick={() => {
              edit('');
              input.current?.focus();
            }}
          >
            Clear
          </button>
        </div>
        {!text && (
          <button
            type="button"
            className={action + ' text-sm'}
            onClick={() => {
              edit('Scrap Metal\nRadioactive Sludge\nAncient Charm');
              input.current?.focus();
            }}
          >
            Try a three-item map
          </button>
        )}
      </div>
      <div className="space-y-4" ref={listRef}>
        {!pending && !plan && (
          <>
            <p className="text-(--muted)">
              Locations with the most matches come first. Quantities don’t affect the order.
            </p>
            {items.length > 0 && (
              <ul className="list-inside list-disc">
                {items.map((item) => (
                  <li key={item.value}>{item.name}</li>
                ))}
              </ul>
            )}
          </>
        )}
        {pending && (
          <p role="status" className="text-sm text-muted-foreground">
            Checking item drops…
          </p>
        )}
        {plan && (
          <>
            {plan.failed.length > 0 && !pending && (
              <p role="alert" className="text-sm text-destructive">
                Couldn’t load {list.format(plan.failed)}.{' '}
                <button type="button" className={action} onClick={() => search(plan)}>
                  Retry failed items
                </button>
              </p>
            )}
            {plan.missing.length > 0 && <p>No recorded drops for {list.format(plan.missing)}.</p>}
            {plan.groups.length > 0 && (
              <>
                <SectionHeading>Matching hunting spots</SectionHeading>
                <p className="text-sm">
                  Each percentage shows how often the item dropped when hunters caught a mouse with that cheese.
                </p>
                {plan.groups.slice(0, shown).map(({ location, stage, items: found }, index) => (
                  <details
                    key={JSON.stringify([location, stage])}
                    open={index === 0}
                    className="rounded-xl border border-(--line) bg-(--panel) p-4 shadow-(--lift)"
                  >
                    <summary className="cursor-pointer marker:text-(--plum)">
                      <span className="inline-flex w-[calc(100%-1.35rem)] items-center justify-between gap-2 align-middle">
                        <Place name={location} stage={stage} />
                        <strong className="shrink-0 text-(--plum)">
                          {found.size} of {formatCount(checked.length, 'item')}
                          {plan.failed.length > 0 && ' checked'}
                        </strong>
                      </span>
                      {found.size < checked.length && (
                        <span className="mt-1 block pl-5 text-sm text-(--muted)">
                          Missing{' '}
                          {checked
                            .filter((item) => !found.has(item.name))
                            .map((item) => item.name)
                            .join(', ')}
                        </span>
                      )}
                    </summary>
                    {[...found].map(([name, drops]) => {
                      // Match Loot drops: a tiny sample shouldn't displace a well-recorded cheese.
                      const [best, ...others] = drops.toSorted(
                        (a, b) =>
                          Number(a.total_hunts < SMALL_SAMPLE) - Number(b.total_hunts < SMALL_SAMPLE) ||
                          b.drop_pct - a.drop_pct ||
                          b.total_catches - a.total_catches,
                      );
                      others.sort((a, b) => compareCheeseOrder(a.cheese, b.cheese));
                      return (
                        <div key={name} className="mt-4 border-t border-(--line) pt-3">
                          <h3 className="font-semibold">{name}</h3>
                          <CheeseDrop drop={best} />
                          {others.length > 0 && (
                            <details className="mt-2 text-sm">
                              <summary className="cursor-pointer font-medium text-(--plum)">
                                Other cheeses ({others.length})
                              </summary>
                              {others.map((d, i) => (
                                <CheeseDrop key={i} drop={d} />
                              ))}
                            </details>
                          )}
                        </div>
                      );
                    })}
                  </details>
                ))}
                {plan.groups.length > shown && (
                  <button
                    type="button"
                    className={action}
                    onClick={(event) => {
                      if (event.detail === 0) focusNext();
                      setShown(shown + GROUPS);
                    }}
                  >
                    Show more ({shown} of {plan.groups.length} locations)
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function CheeseDrop({ drop }: { drop: Drop }) {
  return (
    <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
      <span>{drop.cheese}</span>
      <span className="text-(--muted)">
        <strong className="text-(--ink)">{drop.drop_pct}%</strong> across{' '}
        {formatCount(drop.total_catches, 'catch', 'catches')} in {formatCount(drop.total_hunts, 'hunt')}
        {drop.total_hunts < SMALL_SAMPLE && ' · small sample'}
      </span>
    </div>
  );
}
