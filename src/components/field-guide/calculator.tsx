import clsx from 'clsx';
import type { ReactNode } from 'react';
import { ArrowDownIcon, ArrowUpIcon } from '@heroicons/react/16/solid';
import { GameImage } from '@/components/game-image';
import { locationMapImageUrl } from '@/lib/image-urls';
import styles from './calculator.module.css';
import { buttonVariants } from '@/components/ui/button';

export const labelClasses = 'flex flex-col gap-1.5 text-sm font-medium text-zinc-950 dark:text-white';

export const checkboxClasses = 'size-4 shrink-0 accent-primary disabled:opacity-60';

export function GearPrompt({ required }: { required: Record<string, string> }) {
  const missing = Object.keys(required).filter((name) => !required[name]);
  return (
    <p>
      {missing.length
        ? `Choose ${new Intl.ListFormat('en', { style: 'long' }).format(missing)}.`
        : 'No estimate for this setup. Try a different weapon.'}
    </p>
  );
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

/** Only announce the primary figure. The full summary stays available at the results anchor. */
export function CalculatorWorkspace({
  children,
  title,
  location,
  summary,
  figure,
  breakdown,
  longForm = false,
}: {
  children: ReactNode;
  title: string;
  location: string;
  summary: ReactNode;
  figure: string | undefined;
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
            <p className="sr-only" role="status">
              {figure ? title + ', ' + figure + '.' : ''}
            </p>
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
