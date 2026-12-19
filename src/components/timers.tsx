'use client';

import { PowerTypeName } from '@/components/power-type';
import clsx from 'clsx';
import React, { createContext, useContext } from 'react';

import { POWER_TYPE_CHIP } from '@/lib/power-types';
import { formatCountdown, formatLocalTime, stageLabel, stagesAt, useTimers, type TimerStage } from '@/lib/timers';

type Timers = ReturnType<typeof useTimers>;

const TimersContext = createContext<Timers | null>(null);

/**
 * One timer fetch and clock for everything inside it. Location pages mount it
 * only for rotating locations, so static ones never ask for timers.
 */
export function TimersProvider({ children }: { children: React.ReactNode }) {
  const timers = useTimers();
  return <TimersContext.Provider value={timers}>{children}</TimersContext.Provider>;
}

/** The shared timers, or null outside a TimersProvider. */
export function useTimersContext(): Timers | null {
  return useContext(TimersContext);
}

function PowerChip({ type }: { type?: string }) {
  if (!type) return null;
  return (
    <span className={clsx('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', POWER_TYPE_CHIP[type])}>
      <PowerTypeName type={type} />
    </span>
  );
}

function EndsIn({ stage, now, prefix = 'ends in' }: { stage: TimerStage; now: number; prefix?: string }) {
  return (
    <time dateTime={stage.ends_at} title={formatLocalTime(stage.ends_at)} className="tabular-nums">
      {prefix} {formatCountdown(Date.parse(stage.ends_at) - now)}
      <span className="sr-only">, at {formatLocalTime(stage.ends_at)}</span>
    </time>
  );
}

/** The current stage of one rotating location and the next few, for its location page. Needs a TimersProvider. */
export function LocationTimerPanel({ locationName }: { locationName: string }) {
  const timers = useTimersContext();
  if (!timers) return null;
  const { state, now } = timers;
  const timer = state.status === 'ready' ? state.data.locations.find((entry) => entry.name === locationName) : null;
  const stages = timer ? stagesAt(timer, now) : null;

  return (
    <section
      aria-labelledby="timer-heading"
      className="mt-6 rounded-2xl bg-zinc-50 shadow-xs ring-1 ring-zinc-200 dark:bg-zinc-900/60 dark:ring-zinc-800"
    >
      <h2 id="timer-heading" className="sr-only">
        {locationName} timer
      </h2>
      {state.status === 'loading' && <div className="h-[104px] animate-pulse rounded-lg" aria-busy="true" />}
      {(state.status === 'error' || (state.status === 'ready' && !stages)) && (
        <p className="px-4 py-3 text-sm text-zinc-600 dark:text-zinc-400">
          This location's timer is unavailable right now.
        </p>
      )}
      {stages && (
        <div className="grid divide-y divide-zinc-200 sm:grid-cols-2 sm:divide-y-0 dark:divide-zinc-800">
          <div className="px-4 py-3">
            <p className="mt-1 flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold text-zinc-900 dark:text-white">{stageLabel(stages.current)}</span>
              <PowerChip type={stages.current.power_type} />
            </p>
            <p className="mt-0.5 text-sm text-zinc-700 dark:text-zinc-300">
              <EndsIn stage={stages.current} now={now} prefix="Ends in" />
            </p>
          </div>
          {stages.next.length > 0 && (
            <div className="px-4 py-3">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">Coming up</p>
              <ol className="mt-1 space-y-1 text-sm">
                {stages.next.slice(0, 3).map((stage) => (
                  <li key={stage.starts_at} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                    <span className="flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {stageLabel(stage)}
                      <PowerChip type={stage.power_type} />
                    </span>
                    {/* The clock time is written out: as a tooltip it was out of reach on a phone or a keyboard. */}
                    <time dateTime={stage.starts_at} className="text-zinc-600 tabular-nums dark:text-zinc-400">
                      in {formatCountdown(Date.parse(stage.starts_at) - now)}
                      <span className="text-zinc-500 dark:text-zinc-400"> ({formatLocalTime(stage.starts_at)})</span>
                    </time>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
