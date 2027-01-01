'use client';

import { PageIcon } from '@/components/page-header';
import { relicHunterIcon } from '@/components/page-icons';
import { PowerTypeName } from '@/components/power-type';
import Image from 'next/image';
import { useRelicHunter } from '@/lib/use-relic-hunter';
import { ArrowPathIcon, ArrowRightIcon } from '@heroicons/react/20/solid';
import { Link } from '@/components/site-link';
import {
  formatCountdown,
  formatLocalTime,
  stageLabel,
  stagesAt,
  timerLocationHref,
  useTimers,
  type LocationTimer,
} from '@/lib/timers';

import styles from './home.module.css';

const landscapes: Record<string, string> = {
  forbidden_grove: 'forbidden-grove',
  balacks_cove: 'balacks-cove',
  seasonal_garden: 'seasonal-garden',
  pollution_outbreak: 'toxic-spill',
};

function Rotation({ timer, now }: { timer: LocationTimer; now: number }) {
  const stages = stagesAt(timer, now);
  if (!stages) return null;
  const { current, next } = stages;
  const start = Date.parse(current.starts_at);
  const end = Date.parse(current.ends_at);
  const elapsed = Math.min(1, Math.max(0, (now - start) / (end - start)));
  const art = landscapes[timer.id];
  return (
    <li data-location={timer.id}>
      <Link href={timerLocationHref(timer)}>
        <div className={styles.place}>
          {art && <Image alt="" src={`/images/locations/${art}.png`} width={54} height={54} />}
          <div>
            <h3>{timer.name}</h3>
            <p data-paired-rank={current.name.includes('/') || undefined}>
              {stageLabel(current)}
              {current.power_type && (
                <>
                  {' '}
                  <span className="whitespace-nowrap">
                    (<PowerTypeName type={current.power_type} size={16} />)
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
        <div className={styles.timing}>
          <progress value={elapsed} max={1} aria-label={`${current.name} elapsed`} />
          <div className={styles.end}>
            ends in <b>{formatCountdown(end - now)}</b>{' '}
            <time dateTime={current.ends_at}>({formatLocalTime(current.ends_at)})</time>
          </div>
        </div>
        {next[0] && (
          <p className={styles.next} data-paired-rank={next[0].name.includes('/') || undefined}>
            Next: {stageLabel(next[0])}
          </p>
        )}
      </Link>
    </li>
  );
}

export function TimersStrip() {
  const { state, now } = useTimers();
  const reset = state.status === 'ready' ? state.data.daily_reset.at : null;
  return (
    <section aria-labelledby="timers-heading" className={styles.timers}>
      <div className={styles.sectionHead}>
        <h2 id="timers-heading">Location timers</h2>
        {reset && Date.parse(reset) > now && (
          <p className={styles.reset}>
            <ArrowPathIcon width={16} />{' '}
            <span>
              Daily reset in{' '}
              <time dateTime={reset}>
                <b>{formatCountdown(Date.parse(reset) - now)}</b> ({formatLocalTime(reset)})
              </time>
            </span>
          </p>
        )}
      </div>
      {state.status === 'error' ||
      (state.status === 'ready' && !state.data.locations.some((timer) => stagesAt(timer, now))) ? (
        <p role="status">Location timers are unavailable right now.</p>
      ) : (
        <ul aria-busy={state.status === 'loading'} className={styles.rotations}>
          {state.status === 'loading'
            ? Object.keys(landscapes).map((id) => <li key={id} className={styles.pending} />)
            : state.data.locations.map((timer) => <Rotation key={timer.id} timer={timer} now={now} />)}
        </ul>
      )}
    </section>
  );
}

export function RelicTracker() {
  const { state } = useRelicHunter();
  return (
    <Link href="/relic-hunter" className={styles.tracker}>
      <PageIcon {...relicHunterIcon} className={styles.cardIcon} />
      <div>
        <strong>Relic Hunter</strong>
        {state.status === 'found' ? (
          <p>
            Last seen in <b>{state.sighting.name}</b>
            {state.sighting.seen && ', ' + state.sighting.seen}
            {state.beforeReset ? ' (before the daily reset)' : state.refreshFailed && ' (refresh failed)'}
          </p>
        ) : (
          <p>{state.status === 'loading' ? 'Checking sightings…' : 'Check sightings and riddles'}</p>
        )}
      </div>
      <ArrowRightIcon width={19} />
    </Link>
  );
}
