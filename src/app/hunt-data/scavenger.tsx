import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import React, { useEffect, useRef, useState } from 'react';
import { Place } from './place';
import { SectionHeading } from '@/components/section-heading';
import { compareCheeseOrder } from '@/lib/cheese-order';
import { groupDrops, matchItems, type Choice, type Drop } from '@/lib/hunt-data';
import { action } from './results';

const list = new Intl.ListFormat('en', { type: 'conjunction' });

/** Locations shown before "Show more". Three common items can drop in nearly sixty places. */
const GROUPS = 10;

type Plan = { groups: ReturnType<typeof groupDrops>; missing: string[]; failed: string[] };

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
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const { items, unknown } = options ? matchItems(text, options) : { items: [], unknown: [] };
  function edit(value: string) {
    request.current?.abort();
    setPending(false);
    setPlan(undefined);
    setText(value);
  }

  async function search() {
    const controller = new AbortController();
    request.current = controller;
    const queue = [...items];
    const records: { name: string; drops: Drop[] }[] = [];
    const failed: string[] = [];
    setPending(true);
    setPlan(undefined);
    setShown(GROUPS);
    // Share cached loot results with the item lookup. Never send the pasted text.
    async function worker() {
      while (!controller.signal.aborted) {
        const item = queue.shift();
        if (!item) return;
        try {
          const response = await fetch('/hunt-data/records?kind=loot&id=' + item.value + '&time=all_time', {
            signal: controller.signal,
          });
          if (!response.ok) throw new Error();
          records.push({ name: item.name, drops: await response.json() });
        } catch {
          failed.push(item.name);
        }
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    if (controller.signal.aborted) return;
    // Keep pasted order inside each location regardless of which request finished first.
    const positions = new Map(items.map((item, i) => [item.name, i]));
    records.sort((a, b) => positions.get(a.name)! - positions.get(b.name)!);
    setPlan({
      groups: groupDrops(records),
      missing: records.filter((r) => !r.drops.length).map((r) => r.name),
      failed,
    });
    setPending(false);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
      <div className="space-y-4 rounded-xl border border-(--line) bg-(--panel) p-4 shadow-(--lift)">
        <label className="block font-medium">
          Paste one item per line
          <Textarea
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
            <button type="button" className={action} onClick={retry}>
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
          <Button disabled={pending || !items.length} onClick={search}>
            Find hunting spots{items.length > 0 ? ` (${items.length})` : ''}
          </Button>
          <button className={action} type="button" onClick={() => edit('')}>
            Clear
          </button>
        </div>
        {!text && (
          <button
            type="button"
            className={action + ' text-sm'}
            onClick={() => edit('Scrap Metal\nRadioactive Sludge\nAncient Charm')}
          >
            Try a three-item map
          </button>
        )}
      </div>
      <div className="space-y-4">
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
            {plan.failed.length > 0 && (
              <p role="alert" className="text-sm text-destructive">
                Couldn’t load {list.format(plan.failed)}. Try the search again.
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
                          {found.size} of {items.length} items
                        </strong>
                      </span>
                      {found.size < items.length && (
                        <span className="mt-1 block pl-5 text-sm text-(--muted)">
                          Missing{' '}
                          {items
                            .filter((item) => !found.has(item.name))
                            .map((item) => item.name)
                            .join(', ')}
                        </span>
                      )}
                    </summary>
                    {[...found].map(([name, drops]) => {
                      const [best, ...others] = drops.toSorted((a, b) => b.drop_pct - a.drop_pct);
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
                  <button type="button" className={action} onClick={() => setShown(shown + GROUPS)}>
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
        <strong className="text-(--ink)">{drop.drop_pct}%</strong> across {drop.total_catches.toLocaleString('en-US')}{' '}
        catches in {drop.total_hunts.toLocaleString('en-US')} hunts
      </span>
    </div>
  );
}
