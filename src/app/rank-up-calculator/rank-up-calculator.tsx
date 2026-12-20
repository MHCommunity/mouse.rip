'use client';

import { HEADLINE_PANEL } from '@/components/panel';
import { StartOver } from '@/components/field-guide/start-over';
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

import { Announce } from '@/components/announce';
import { JumpToResults } from '@/components/field-guide/jump-to-results';
import { GameImage } from '@/components/game-image';
import { Input } from '@/components/ui/input';
import { Link } from '@/components/site-link';
import { PageLink } from '@/components/page-link';
import { loadMouseIndex, type IndexedMouse } from '@/lib/client-index';
import { cleanNumber, findMouseByName, rankUp, type RankTitle } from '@/lib/rank-up';
import { WHOLE_NUMBERS_ONLY, useWholeNumbers } from '@/lib/whole-number';
import { WISDOM_ITEM_URL } from '@/lib/titles';
import { formatCount, formatNumber } from '@/utils';
import { hintClasses, labelClasses } from '@/components/field-guide/calculator';
import styles from '@/components/field-guide/calculator.module.css';
import { ItemPicker } from '@/components/item-picker';
import { mouseImageUrl } from '@/lib/image-urls';

export type { RankTitle } from '@/lib/rank-up';

/** What the hunter has entered, as it goes in the URL and in local storage. */
interface Entries {
  /** Title ids. */
  title: string;
  target: string;
  progress: string;
  wisdom: string;
  mouse: string;
  /** Wisdom a hunt earns on average, as the catch rate estimator shows it. */
  perhunt: string;
}

const KEYS = ['title', 'target', 'progress', 'wisdom', 'mouse', 'perhunt'] as const;
const STORAGE_KEY = 'mouse.rip:rank-up-calculator';

/** Stands in for local storage while the server renders, where there is none. */
const ON_SERVER = 'server';

function readStorage(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    // Storage is blocked (private browsing, say); start fresh.
    return '';
  }
}

const noSubscribe = () => () => {};

/** The last entries on this device, so a returning hunter doesn't type them again. */
function parseEntries(stored: string): Partial<Entries> {
  try {
    const saved: unknown = JSON.parse(stored || '{}');
    if (!saved || typeof saved !== 'object') return {};
    return Object.fromEntries(
      KEYS.flatMap((key) => {
        const value = (saved as Record<string, unknown>)[key];
        return typeof value === 'string' ? [[key, value]] : [];
      }),
    );
  } catch {
    // Something other than our JSON is stored under the key; start fresh.
    return {};
  }
}

function saveEntries(entries: Entries) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Blocked storage only means the next visit starts fresh.
  }
}

/** A shared link's entries win; without one, pick up where this device left off. */
export function RankUpCalculatorFromUrl({ titles }: { titles: RankTitle[] }) {
  const params = useSearchParams();
  // Read after hydration, so the first client render matches the server's.
  const stored = useSyncExternalStore(noSubscribe, readStorage, () => ON_SERVER);
  const fromLink: Partial<Entries> = Object.fromEntries(
    KEYS.flatMap((key) => (params.has(key) ? [[key, params.get(key) ?? '']] : [])),
  );
  // The catch rate estimator links here with only its wisdom per hunt, which goes on top of the saved entries.
  const overlay = Object.keys(fromLink).length > 0 && Object.keys(fromLink).every((key) => key === 'perhunt');
  const linked = Object.keys(fromLink).length > 0 && !overlay;
  const ready = linked || stored !== ON_SERVER;
  const initial = linked ? fromLink : { ...parseEntries(ready ? stored : ''), ...fromLink };
  // The calculator takes its entries once, so it mounts again when the saved ones arrive.
  return (
    <RankUpCalculator
      key={ready ? 'ready' : 'server'}
      titles={titles}
      initial={initial}
      restored={!linked && ready && Object.keys(initial).length > 0}
      syncUrl
    />
  );
}

export function RankUpCalculator({
  titles,
  initial = {},
  restored = false,
  syncUrl,
}: {
  titles: RankTitle[];
  initial?: Partial<Entries>;
  /** The entries came from the last visit, not from a link, so the address doesn't have them yet. */
  restored?: boolean;
  /** Off for the prerendered fallback, which mustn't rewrite a link it couldn't read. */
  syncUrl: boolean;
}) {
  const pathname = usePathname();
  const [entries, setEntries] = useState<Entries>(() => ({
    title: titles[0].id,
    target: titles[1]?.id ?? '',
    progress: '',
    wisdom: '',
    mouse: '',
    perhunt: '',
    ...initial,
  }));
  // Every mouse's wisdom comes from the shared mouse index, fetched only once someone wants catches.
  const [mice, setMice] = useState<IndexedMouse[] | null>(null);

  const titleIndex = (id: string) => titles.findIndex((title) => title.id === id);
  const currentIndex = Math.max(0, titleIndex(entries.title));
  const targetIndex = titleIndex(entries.target);
  const progress = cleanNumber(entries.progress, true, true);
  const progressTooHigh = Number(progress) > 100;
  const exactWisdom = cleanNumber(entries.wisdom);
  const { refused, accept } = useWholeNumbers();
  const mouseName = entries.mouse;
  const perHunt = Number(cleanNumber(entries.perhunt, true)) || 0;

  const [wantsMice, setWantsMice] = useState(false);
  // Which try at loading the list last failed, if one did. Using the field again makes a new try.
  const [tries, setTries] = useState(0);
  const [failedTry, setFailedTry] = useState<number | null>(null);
  const miceFailed = failedTry === tries;

  // A link or saved visit can supply a mouse before the hunter touches the field.
  useEffect(() => {
    if (mice || !(wantsMice || mouseName)) return;
    let current = true;
    loadMouseIndex()
      .then((index) => {
        if (current) {
          setMice(index.filter((m) => (m.wisdom ?? 0) > 0).sort((a, b) => a.name.localeCompare(b.name)));
        }
      })
      .catch(() => {
        // Without the list there's no catches answer. Say so, and let the next use of the field try again.
        if (current) setFailedTry(tries);
      });
    return () => {
      current = false;
    };
  }, [mice, wantsMice, mouseName, tries]);

  // Entries picked up from the last visit go into the address once, so it can be copied and shared as it is.
  const addressed = useRef(false);
  useEffect(() => {
    if (!syncUrl || !restored || addressed.current) return;
    addressed.current = true;
    const params = new URLSearchParams();
    for (const key of KEYS) if (entries[key]) params.set(key, entries[key]);
    const query = params.toString();
    if (query) window.history.replaceState(null, '', `${pathname}?${query}`);
  }, [syncUrl, restored, entries, pathname]);

  const startOver = () => {
    setEntries({ title: titles[0].id, target: titles[1]?.id ?? '', progress: '', wisdom: '', mouse: '', perhunt: '' });
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Blocked storage has nothing saved to remove.
    }
    if (syncUrl) window.history.replaceState(null, '', pathname);
  };
  const started =
    entries.title !== titles[0].id ||
    Boolean(entries.progress || entries.wisdom || entries.mouse || entries.perhunt) ||
    targetIndex > 1;

  const change = (patch: Partial<Entries>) => {
    const next = { ...entries, ...patch };
    // Keep the target above the current title.
    if (titleIndex(next.target) <= titleIndex(next.title)) next.target = titles[titleIndex(next.title) + 1]?.id ?? '';
    setEntries(next);
    saveEntries(next);
    if (!syncUrl) return;
    const params = new URLSearchParams();
    for (const key of KEYS) if (next[key]) params.set(key, next[key]);
    const query = params.toString();
    window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
  };

  const {
    current,
    currentIndex: fromIndex,
    next,
    target,
    wisdom,
    steps,
    needed,
  } = rankUp(titles, {
    currentIndex,
    targetIndex,
    progress,
    exactWisdom,
  });
  const mouse = findMouseByName(mice, mouseName);
  const titleOptions = titles.map(({ id, name, image }) => ({ value: id, name, image }));
  const mouseOptions = useMemo(
    () => (mice ?? []).map((m) => ({ value: m.name, name: m.name, image: mouseImageUrl(m.type) })),
    [mice],
  );

  return (
    <div className="space-y-8">
      <div className={styles.split}>
        <form
          className={`${styles.panel} space-y-5`}
          aria-label="Your title and wisdom"
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="grid gap-4">
            <h2 className={styles.subheading}>Your title</h2>
            <ItemPicker
              label="Current title"
              options={titleOptions}
              value={current.id}
              disabled={Boolean(exactWisdom)}
              required
              onChange={(title) => change({ title })}
            />

            <div className={labelClasses}>
              <label htmlFor="title-progress">Progress to the next title (%)</label>
              <Input
                id="title-progress"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="e.g. 42.5"
                value={progress}
                disabled={Boolean(exactWisdom) || !next}
                aria-invalid={progressTooHigh || undefined}
                aria-describedby={progressTooHigh ? 'title-progress-error' : undefined}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  change({ progress: cleanNumber(e.target.value, true, true) })
                }
              />
              {progressTooHigh && (
                <span id="title-progress-error" role="alert" className="text-xs font-normal text-destructive">
                  Enter a percentage from 0 to 100.
                </span>
              )}
            </div>

            <div className={labelClasses}>
              <span>
                <PageLink href={WISDOM_ITEM_URL}>Exact wisdom</PageLink>{' '}
                <label htmlFor="exact-wisdom" className={hintClasses}>
                  <span className="sr-only">Exact wisdom </span>(optional, replaces the title and progress)
                </label>
              </span>
              <Input
                id="exact-wisdom"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="e.g. 7,500,000"
                value={exactWisdom ? formatNumber(Number(exactWisdom)) : ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  accept(e.target.value, (wisdom) => change({ wisdom }))
                }
              />
              {refused && (
                <p role="alert" className="mt-1 text-xs text-destructive">
                  {WHOLE_NUMBERS_ONLY}
                </p>
              )}
            </div>

            <ItemPicker
              label="Target title"
              placeholder={next ? 'Type to search' : 'Top title reached'}
              options={titleOptions.slice(fromIndex + 1)}
              value={target?.id ?? ''}
              disabled={!next}
              required
              onChange={(target) => change({ target })}
            />
          </div>
          <StartOver value={entries} empty={!started} onClear={startOver} onRestore={change} />
          {target && needed > 0 && <JumpToResults target="results" label={formatNumber(needed) + ' wisdom'} />}
        </form>

        <Announce>
          {!target
            ? `${current.name} is the top title.`
            : needed === 0
              ? `You've already reached ${target.name}.`
              : `${formatNumber(needed)} wisdom needed for ${target.name}.${
                  mouse
                    ? ` ${formatCount(Math.ceil(needed / (mouse.wisdom ?? 1)), 'catch', 'catches')} of ${mouse.name}.`
                    : ''
                }${perHunt > 0 ? ` About ${formatCount(Math.ceil(needed / perHunt), 'hunt')}.` : ''}`}
        </Announce>
        <section aria-label="Result" id="results" className={styles.panel}>
          {!target ? (
            <p className="text-sm text-zinc-700 dark:text-zinc-300">{current.name} is the top title.</p>
          ) : needed === 0 ? (
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              With {formatNumber(Math.floor(wisdom))} wisdom you've already reached{' '}
              <strong className="font-semibold text-zinc-950 dark:text-white">{target.name}</strong>.
            </p>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <GameImage src={target.image} width={54} height={54} className="shrink-0" />
                <div>
                  <h2 className={styles.subheading}>Wisdom needed for {target.name}</h2>
                  <p className="mt-1 text-3xl font-semibold tracking-tight text-(--plum) tabular-nums">
                    {formatNumber(needed)}
                  </p>
                </div>
              </div>
              <progress
                aria-label={`Progress from ${current.name} to ${target.name}`}
                className={styles.progress}
                max={target.wisdom - current.wisdom}
                value={wisdom - current.wisdom}
              />
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                You have {formatNumber(Math.floor(wisdom))} of {formatNumber(target.wisdom)} wisdom.
              </p>

              <div className="mt-5 border-t border-zinc-200 pt-5 dark:border-zinc-800">
                <div className="max-w-sm">
                  <ItemPicker
                    label="Mouse to count catches for (optional)"
                    options={mouseOptions}
                    value={mouse?.name ?? ''}
                    onChange={(name) => change({ mouse: name })}
                    onUse={() => {
                      setWantsMice(true);
                      if (miceFailed) setTries(tries + 1);
                    }}
                    loading={!mice && !miceFailed}
                    failed={!mice && miceFailed}
                    placeholder="Type a mouse, e.g. Glazy"
                    clearable
                    clearLabel="No mouse"
                  />
                </div>
                {mouse && (
                  <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-300">
                    <strong className="font-semibold text-zinc-950 dark:text-white">
                      {formatNumber(Math.ceil(needed / (mouse.wisdom ?? 1)))}
                    </strong>{' '}
                    {Math.ceil(needed / (mouse.wisdom ?? 1)) === 1 ? 'catch' : 'catches'} of{' '}
                    <Link
                      href={`/mice/${mouse.type.replaceAll('_', '-')}`}
                      className="font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:text-pink-900 hover:decoration-current dark:text-pink-300 dark:decoration-pink-300/40"
                    >
                      {mouse.name}
                    </Link>
                    , at {formatNumber(mouse.wisdom ?? 0)} wisdom each.
                  </p>
                )}

                <label className={`${labelClasses} mt-5 max-w-sm`}>
                  <span>
                    Wisdom per hunt <span className={hintClasses}>(optional)</span>
                  </span>
                  <Input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="e.g. 450"
                    value={entries.perhunt}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      change({ perhunt: cleanNumber(e.target.value, true) })
                    }
                  />
                </label>
                {perHunt > 0 ? (
                  <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-300">
                    About{' '}
                    <strong className="font-semibold text-zinc-950 dark:text-white">
                      {formatNumber(Math.ceil(needed / perHunt))}
                    </strong>{' '}
                    {Math.ceil(needed / perHunt) === 1 ? 'hunt' : 'hunts'} at {formatNumber(perHunt)} wisdom per hunt.
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                    Open a setup in the{' '}
                    <Link
                      href="/catch-rate-estimator"
                      className="font-medium text-pink-700 underline decoration-pink-700/30 underline-offset-2 hover:text-pink-900 dark:text-pink-300 dark:decoration-pink-300/40 dark:hover:text-pink-200"
                    >
                      catch rate estimator
                    </Link>{' '}
                    and choose “Hunts to your next title with this setup” to use its estimate.
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {target && needed > 0 && steps.length > 1 && (
        <section aria-labelledby="rank-steps-heading">
          <h2 id="rank-steps-heading" className="text-base/7 font-semibold text-zinc-900 dark:text-white">
            Titles on the way
          </h2>
          <ol className={`mt-3 divide-y divide-zinc-100 dark:divide-zinc-800 ${HEADLINE_PANEL}`}>
            {steps.map((title) => (
              <li key={title.id} className="flex items-center gap-3 px-4 py-2.5">
                <GameImage src={title.image} width={28} height={28} className="size-7 shrink-0" />
                <span className="flex-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">{title.name}</span>
                <span className="text-right text-sm text-zinc-600 tabular-nums dark:text-zinc-400">
                  {formatNumber(Math.ceil(title.wisdom - wisdom))} more
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
