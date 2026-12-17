'use client';

import { useEffect, useState } from 'react';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { formatAttractionRate } from '@/lib/attraction';
import { mouseImageUrl } from '@/lib/image-urls';
import { powerTypeLabel } from '@/lib/power-types';
import { formatLocalTime, stageLabel, stagesAt, timerLocationHref, useTimers } from '@/lib/timers';
import { useRelicHunter } from '@/lib/use-relic-hunter';
import { formatNumber } from '@/utils';
import styles from './paper.module.css';

type Report = {
  slug: string;
  headline: string;
  lead: string;
  name: string;
  gold: number;
  place: string;
  locationId: string;
  stage: string | null;
  baits: { cheese: string; rate: number; sample: number }[];
};

export function IssueDate() {
  const [date, setDate] = useState('');
  useEffect(() => {
    const update = () =>
      setDate(
        new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
      );
    update();
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, []);
  return <span>{date || 'Town of Gnawnia'}</span>;
}

export function CrimeDesk({ reports }: { reports: Report[] }) {
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState(75);
  const story = reports[index];
  if (!story) return <Link href="/mice">Browse the mouse directory</Link>;
  return (
    <article className={styles.lead}>
      <div className={styles.pager}>
        <button onClick={() => setIndex((index + reports.length - 1) % reports.length)}>← Previous</button>
        <span>
          Crime desk &nbsp; {index + 1}/{reports.length}
        </span>
        <button onClick={() => setIndex((index + 1) % reports.length)}>Next story →</button>
      </div>
      <h2 aria-live="polite">{story.headline}</h2>
      <div className={styles.case}>
        <figure>
          <GameImage
            key={story.slug}
            src={mouseImageUrl(story.slug, 'large')}
            width={333}
            height={500}
            loading="eager"
            alt={story.name}
            className={styles.portrait}
          />
          <figcaption>
            <strong>{formatNumber(story.gold)} gold</strong>Reward per catch
          </figcaption>
        </figure>
        <div>
          <p className={styles.quote}>{story.lead}</p>
          <p>
            Look for the <Link href={`/mice/${story.slug}`}>{story.name}</Link> in{' '}
            <Link href={`/locations/${story.locationId}`}>{story.place}</Link>
            {story.stage && <> during “{story.stage}”</>}.
          </p>
          <div className={styles.odds}>
            <label htmlFor="chance">
              Hunts for a <strong>{target}%</strong> chance to attract at least once
            </label>
            <input
              type="range"
              id="chance"
              min="5"
              max="99"
              value={target}
              aria-valuetext={target + ' percent'}
              onChange={(e) => setTarget(Number(e.target.value))}
            />
            <table>
              <thead>
                <tr>
                  <th>Cheese</th>
                  <th>Per hunt</th>
                  <th>Hunts</th>
                </tr>
              </thead>
              <tbody>
                {story.baits.map(({ cheese, rate }) => {
                  const hunts = Math.max(1, Math.ceil(Math.log1p(-target / 100) / Math.log1p(-rate / 10000)));
                  return (
                    <tr key={cheese}>
                      <th scope="row">{cheese.replace(/ Cheese$/, '')}</th>
                      <td>{formatAttractionRate(rate)}</td>
                      <td>{formatNumber(hunts)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p>
              <a href="https://mhct.win/">MHCT</a> samples of{' '}
              {story.baits.map((b) => formatNumber(b.sample)).join(' and ')} hunts, respectively. Estimates assume
              independent hunts with unchanged odds.
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}

export function Forecast() {
  const [hours, setHours] = useState(0);
  const { state, now } = useTimers();
  const time = now + hours * 3600000;
  return (
    <section className={styles.weather}>
      <h2>Hunting forecast</h2>
      {state.status === 'ready' ? (
        <>
          <div role="group" aria-label="Forecast time">
            {[0, 3, 6, 12].map((h) => (
              <button key={h} aria-pressed={hours === h} onClick={() => setHours(h)}>
                {h ? '+' + h + 'h' : 'Now'}
              </button>
            ))}
          </div>
          <p>{formatLocalTime(new Date(time).toISOString())} in your time zone</p>
          <ul aria-live="polite">
            {state.data.locations.map((timer) => {
              const stage = stagesAt(timer, time)?.current;
              return (
                <li key={timer.id}>
                  <Link href={timerLocationHref(timer)}>{timer.name}</Link>
                  {stage ? (
                    <>
                      <strong>
                        {stageLabel(stage)}
                        {stage.power_type && ' — ' + powerTypeLabel(stage.power_type)}
                      </strong>
                      <small>Until {formatLocalTime(stage.ends_at)}</small>
                    </>
                  ) : (
                    <small>No forecast this far ahead</small>
                  )}
                </li>
              );
            })}
          </ul>
          <Link href="/#timers-heading">Live countdowns →</Link>
        </>
      ) : (
        <p role="status">
          {state.status === 'error' ? 'Forecast unavailable.' : 'Checking conditions…'}{' '}
          <Link href="/#timers-heading">View timers</Link>
        </p>
      )}
    </section>
  );
}

export function Wire() {
  const { state } = useRelicHunter();
  return (
    <section className={styles.wire}>
      <GameImage src="/images/relic-hunter.jpg" width={70} height={76} />
      <div>
        <h2>
          <Link href="/relic-hunter">Relic Hunter</Link>
        </h2>
        <p>
          {state.status === 'found' ? (
            <>
              Last seen in <strong>{state.sighting.name}</strong>
              {state.sighting.seen && ', ' + state.sighting.seen}.
            </>
          ) : (
            'Follow the trail of sightings and clues.'
          )}
        </p>
      </div>
    </section>
  );
}
