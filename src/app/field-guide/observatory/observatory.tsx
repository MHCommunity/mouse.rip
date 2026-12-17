'use client';

import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import { Link } from '@/components/site-link';
import { powerTypeLabel } from '@/lib/power-types';
import { formatCountdown, formatLocalTime, stageLabel, stagesAt, useTimers, type TimerStage } from '@/lib/timers';
import styles from './sky.module.css';

const orbits = [
  { id: 'forbidden_grove', name: 'Forbidden Grove', slug: 'forbidden-grove', color: '#d8acff' },
  { id: 'balacks_cove', name: 'Balack’s Cove', slug: 'balacks-cove', color: '#89dcff' },
  { id: 'seasonal_garden', name: 'Seasonal Garden', slug: 'seasonal-garden', color: '#ffaac7' },
  { id: 'pollution_outbreak', name: 'Toxic Spill', slug: 'toxic-spill', color: '#bfde89' },
];

const day = 86400000;

function progress(stage: TimerStage | undefined, at: number) {
  if (!stage) return 0;
  const start = Date.parse(stage.starts_at);
  return Math.max(0, Math.min(1, (at - start) / (Date.parse(stage.ends_at) - start)));
}

function Dial() {
  return (
    <svg viewBox="-250 -250 500 500" className={styles.dial} aria-hidden="true">
      <defs>
        <linearGradient id="brass" x1="0" y1="0" x2=".66" y2="1">
          <stop stopColor="#b5724c" />
          <stop offset=".25" stopColor="#ffdf99" />
          <stop offset=".5" stopColor="#975732" />
          <stop offset=".85" stopColor="#efbc75" />
          <stop offset="1" stopColor="#703e28" />
        </linearGradient>
        <path id="needle" d="M0 -65 L-5 -52 L0 0 L5 -52 Z" />
        <path id="star" d="M0 -7L1.6 -1.6L7 0L1.6 1.6L0 7L-1.6 1.6L-7 0L-1.6 -1.6Z" />
      </defs>
      <g fill="none" stroke="url(#brass)">
        <circle r="237" strokeWidth="6" />
        <circle r="231" />
        <circle r="213" strokeWidth="2" />
        <circle r="210" />
      </g>
      {Array.from({ length: 120 }, (_, i) => (
        <path
          key={i}
          d={i % 5 ? 'M0 -230v5' : 'M0 -230v14'}
          transform={`rotate(${i * 3})`}
          stroke="#efc18d"
          opacity={i % 5 ? 0.55 : 1}
        />
      ))}
      {Array.from({ length: 16 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 22.5})`}>
          <use href="#needle" fill="url(#brass)" transform={i % 2 ? 'scale(.7 .78)' : undefined} />
          <path d="M0 -70V-207" stroke="#f7c68d" strokeOpacity=".19" strokeDasharray="3 3" />
          <use href="#star" y={i % 2 ? -108 : -148} fill="#ffdaa4" opacity=".62" />
        </g>
      ))}
      {['0', '¼', '½', '¾'].map((text, i) => (
        <g key={text} transform={`rotate(${i * 90}) translate(0 -226) rotate(${-i * 90})`}>
          <circle r="17" stroke="url(#brass)" strokeWidth="2" fill="#271c3b" />
          <text textAnchor="middle" y="6" fontSize="19" fill="#ffe1b0">
            {text}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function Observatory() {
  const { state, now } = useTimers();
  const [preview, setPreview] = useState(0);
  const data = state.status === 'ready' ? state.data : undefined;
  const at = Math.max(now, preview);
  const offset = at - now;
  const time = data && formatLocalTime(new Date(at).toISOString());
  const readings = orbits.map((orbit, index) => {
    const timer = data?.locations.find((entry) => entry.id === orbit.id);
    const stages = timer && stagesAt(timer, at);
    const stage = stages?.current;
    return { ...orbit, stage, upcoming: stages?.next[0], radius: 190 - index * 40, turn: progress(stage, at) };
  });
  const next = Math.min(...readings.flatMap(({ upcoming }) => (upcoming ? [Date.parse(upcoming.starts_at)] : [])));
  const canSkip = next > at && next <= now + day;
  const reset = data && Date.parse(data.daily_reset.at);
  const advance = () => setPreview(canSkip ? next : 0);
  return (
    <div className={styles.deck}>
      <div className={styles.heading}>
        <h1>
          Gnawnia <em>Observatory</em>
        </h1>
        <p>Wind the clock forward to see when the tides, seasons and gates line up.</p>
      </div>
      <div className={styles.controls}>
        <div>
          <strong aria-live="polite">
            {time
              ? offset
                ? `${time} (+${formatCountdown(offset)})`
                : `Now, ${time}`
              : state.status === 'loading'
                ? 'Checking the clock…'
                : 'Timers unavailable'}
          </strong>
          <button disabled={!offset} onClick={() => setPreview(0)}>
            Back to now
          </button>
        </div>
        <input
          type="range"
          aria-label="Look ahead up to 24 hours"
          aria-valuetext={time}
          value={Math.round(offset / 60000)}
          min={0}
          max={1440}
          disabled={!data}
          onChange={(e) => setPreview(now + Number(e.target.value) * 60000)}
        />
        <div>
          <button disabled={!canSkip} onClick={advance}>
            Next change →
          </button>
          <span>+24 hours</span>
        </div>
      </div>
      <figure className={styles.figure}>
        <div className={styles.clock}>
          <Dial />
          <svg viewBox="-250 -250 500 500" aria-hidden="true" className={styles.dial}>
            {readings.map(({ radius, color, turn, id }) => (
              <g key={id} stroke={color} fill="none">
                <circle r={radius} opacity=".42" strokeWidth="1.4" />
                <circle
                  r={radius}
                  pathLength="1"
                  strokeDasharray={`${turn} 1`}
                  transform="rotate(-90)"
                  strokeWidth="4"
                />
              </g>
            ))}
          </svg>
          <button
            className={styles.sun}
            title={canSkip ? 'Advance to the next stage' : 'Return to the present'}
            aria-label={canSkip ? 'Advance to the next stage' : 'Return to the present'}
            disabled={!canSkip && !offset}
            onClick={advance}
          >
            <Image src="/favicon.svg" width={50} height={50} alt="" />
          </button>
          {readings.map(
            ({ id, name, color, radius, turn, stage, slug }) =>
              stage && (
                <span
                  key={id}
                  className={styles.planet}
                  style={{ '--ray': color, '--turn': `${turn}turn`, '--radius': `${-radius / 5}cqw` } as CSSProperties}
                >
                  <Image src={`/images/locations/${slug}.png`} width={48} height={48} alt="" />
                  <Link href={`/locations/${slug}`} title={`${name} — ${stageLabel(stage)}`} aria-label={name} />
                </span>
              ),
          )}
        </div>
        <figcaption>One lap per stage, clockwise from the top.</figcaption>
      </figure>
      <div className={styles.readings}>
        <ul>
          {readings.map(({ id, slug, name, color, stage, upcoming }) => (
            <li key={id}>
              <Link href={`/locations/${slug}`} style={{ '--ray': color } as CSSProperties}>
                <Image src={`/images/locations/${slug}.png`} width={44} height={44} alt="" />
                <span>
                  <strong>{name}</strong>
                  <span>
                    {stage ? stageLabel(stage) : state.status === 'loading' ? 'Checking…' : 'No reading'}{' '}
                    {stage?.power_type && `(${powerTypeLabel(stage.power_type)})`}
                  </span>
                </span>
                {stage && (
                  <time dateTime={stage.ends_at}>
                    {formatCountdown(Date.parse(stage.ends_at) - at)} left
                    <span>Until {formatLocalTime(stage.ends_at)}</span>
                    {upcoming && <span>Then {stageLabel(upcoming)}</span>}
                  </time>
                )}
              </Link>
            </li>
          ))}
        </ul>
        <p>
          {data && reset && reset > now && <span>Daily reset {formatLocalTime(data.daily_reset.at)} local time</span>}
          <a href="https://api.mouse.rip/timers">Location timers</a>
        </p>
      </div>
    </div>
  );
}
