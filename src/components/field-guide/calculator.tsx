import clsx from 'clsx';
import type { ReactNode } from 'react';
import { ArrowDownIcon, ArrowUpIcon } from '@heroicons/react/16/solid';
import { Announce } from '@/components/announce';
import { GameImage } from '@/components/game-image';
import { locationMapImageUrl } from '@/lib/image-urls';
import styles from './calculator.module.css';
import { buttonVariants } from '@/components/ui/button-variants';
import { BONUS_LIMITS, EXTRA_LIMITS } from '@/lib/catch-rate/limits';

export const labelClasses = 'flex flex-col gap-1.5 text-sm font-medium text-zinc-950 dark:text-white';
/** A note beside a label or under a field. */
export const hintClasses = 'text-xs font-normal text-zinc-600 dark:text-zinc-400';

export { checkboxClasses } from '@/components/ui/checkbox-classes';

/** Cells of the calculators' breakdown tables: numbers on the right, with the row's subject in the first column. */
export const thClasses = 'px-3 py-3 text-right text-sm font-semibold text-zinc-950 dark:text-white';
export const leftThClasses = 'px-3 py-3 text-left text-sm font-semibold text-zinc-950 dark:text-white';
export const firstThClasses = 'py-3 pr-3 pl-4 text-left text-sm font-semibold text-zinc-950 sm:pl-6 dark:text-white';
export const tdClasses = 'whitespace-nowrap px-3 py-3 text-right text-sm tabular-nums text-zinc-600 dark:text-zinc-400';
export const firstTdClasses = 'py-3 pr-3 pl-4 text-sm text-zinc-950 sm:pl-6 dark:text-white';
/** A row's first cell, marked up as its header. */
export const rowHeaderClasses = `${firstTdClasses} text-left font-normal`;
export const totalRowClasses = 'border-t-2 border-zinc-300 font-semibold dark:border-zinc-700';
export const strongClasses = 'font-semibold text-zinc-950 dark:text-white';

/** The page for a mouse, as `itemPath` in `@/lib/crafting` is for an item. */
export const mousePath = (type: string) => '/mice/' + type.replaceAll('_', '-');

/** What a gear calculator says before it can estimate anything, for the page and for CalculatorWorkspace's `message`. */
export function gearPrompt(required: Record<string, string>) {
  const missing = Object.keys(required).filter((name) => !required[name]);
  return missing.length
    ? `Choose ${new Intl.ListFormat('en', { style: 'long' }).format(missing)}.`
    : 'No estimate for this setup. Try a different weapon.';
}

export function GearPrompt({ required }: { required: Record<string, string> }) {
  return <p>{gearPrompt(required)}</p>;
}

/**
 * A saved number held to its field's range. The field does this as it's typed in, but a link or an older visit can
 * carry a number the field would never have let through.
 */
export function withinRange(value: number | undefined, min: number, max: number) {
  return value === undefined ? undefined : Math.min(max, Math.max(min, value));
}

/** Ignore a fractional item count in a plan without losing its other fields. */
export function countWithinRange(value: number | undefined, max: number) {
  return Number.isInteger(value) ? withinRange(value, 0, max) : undefined;
}

/** Saved trap bonuses held to the ranges RegionalBonusFields allows. */
export function bonusesWithinRange<
  T extends { bonusPower: number | undefined; bonusLuck: number | undefined; umbraFloor: number | undefined },
>(entries: T): T {
  return {
    ...entries,
    bonusPower: withinRange(entries.bonusPower, BONUS_LIMITS.power.min, BONUS_LIMITS.power.max),
    bonusLuck: withinRange(entries.bonusLuck, BONUS_LIMITS.luck.min, BONUS_LIMITS.luck.max),
    umbraFloor: countWithinRange(entries.umbraFloor, EXTRA_LIMITS.umbra),
  };
}

export function Metrics({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className={styles.metrics}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Announces the primary figure, or `message` when there is none. The full summary stays available at the results
 * anchor.
 */
export function CalculatorWorkspace({
  children,
  title,
  location,
  summary,
  figure,
  message,
  breakdown,
  longForm = false,
}: {
  children: ReactNode;
  title: string;
  location: string;
  summary: ReactNode;
  figure: string | undefined;
  /** The outcome in a sentence when there is no figure, such as why there is no estimate. */
  message?: string;
  breakdown?: string;
  longForm?: boolean;
}) {
  const map = locationMapImageUrl(location);
  return (
    <>
      <div className={clsx(styles.workspace, longForm && styles.long)} id="setup" tabIndex={-1}>
        <div className={styles.fields}>
          {children}
          {figure && (
            <div className={styles.jumpBar}>
              <a className={buttonVariants()} href="#results">
                See results · {figure} <ArrowDownIcon width={16} aria-hidden />
              </a>
            </div>
          )}
        </div>
        <section className={styles.result} id="results" aria-labelledby="result-title" tabIndex={-1}>
          {map && <GameImage src={map} width={420} height={140} className={styles.map} />}
          <div className={styles.body}>
            <h2 id="result-title">{title}</h2>
            <Announce>{figure ? title + ', ' + figure + '.' : (message ?? '')}</Announce>
            <div>{summary}</div>
            <div className={styles.actions}>
              {breakdown && (
                <a href="#breakdown">
                  {breakdown} <ArrowDownIcon width={16} />
                </a>
              )}
              <a className={styles.jump} href="#setup">
                Edit setup <ArrowUpIcon width={16} />
              </a>
            </div>
          </div>
        </section>
      </div>
      {breakdown && (
        <div className={styles.breakdown} id="breakdown" tabIndex={-1}>
          <h2>{breakdown}</h2>
          <a href="#setup">
            Edit setup <ArrowUpIcon width={16} />
          </a>
        </div>
      )}
    </>
  );
}

export function CatchRateBadge({ rate }: { rate: number }) {
  const value = rate * 100;
  const tone = value >= 80 ? styles.positive : value >= 40 ? styles.caution : styles.negative;
  // Rounded down, so a catch that can still fail never reads as 100%.
  const shown = value >= 100 ? '100' : value < 10 ? value.toFixed(2) : (Math.floor(value * 10) / 10).toFixed(1);
  return <span className={clsx(styles.badge, tone)}>{shown}%</span>;
}

/** The focusable viewport lets keyboard users scroll wide breakdowns. */
export function TableRegion({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div tabIndex={0} role="region" aria-label={label} className={clsx(styles.table, className)}>
      {children}
    </div>
  );
}
