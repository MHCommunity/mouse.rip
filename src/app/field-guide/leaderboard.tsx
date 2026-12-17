'use client';

import { useMemo, useRef, useState } from 'react';
import { ArrowRightIcon } from '@heroicons/react/20/solid';
import controls from '@/components/field-guide/controls.module.css';
import { Link } from '@/components/site-link';
import { GameImage } from '@/components/game-image';
import { mouseImageUrl } from '@/lib/image-urls';
import { rankMice, type RankBy, type RankedMouse } from '@/lib/rankings';
import { formatNumber } from '@/utils';
import shared from './preview.module.css';
import styles from './leaderboard.module.css';

const rewards = [
  { key: 'gold', label: 'Gold' },
  { key: 'points', label: 'Points' },
  { key: 'wisdom', label: 'Wisdom' },
] as const;

type Pair = [RankedMouse, RankedMouse];

function Challenge({ mice }: { mice: RankedMouse[] }) {
  const [pair, setPair] = useState<Pair>(() => [
    mice.find((m) => m.slug === 'pirate') ?? mice[0],
    mice.find((m) => m.slug === 'ninja') ?? mice[1],
  ]);
  const [by, setBy] = useState<RankBy>('gold');
  const [guess, setGuess] = useState<number>();
  const [score, setScore] = useState(0);
  const [played, setPlayed] = useState(0);
  const firstChoice = useRef<HTMLButtonElement>(null);
  const [left, right] = pair;
  const answer = left[by] === right[by] ? 2 : left[by] > right[by] ? 0 : 1;
  const revealed = guess !== undefined;

  function choose(index: number) {
    if (revealed) return;
    setGuess(index);
    if (index === answer) setScore(score + 1);
    setPlayed(played + 1);
  }

  function next() {
    const stat = rewards[played % rewards.length].key;
    const pick = (list: RankedMouse[]) => list[Math.floor(Math.random() * list.length)];
    const pool = mice.filter((m) => m[stat] > 0 && !pair.includes(m));
    const first = pick(pool);
    // Keep the question close enough that a late-game mouse isn't always the obvious pick.
    const similar = pool.filter((m) => m !== first && m[stat] >= first[stat] / 2 && m[stat] <= first[stat] * 2);
    setPair([first, pick(similar.length ? similar : pool.filter((m) => m !== first))]);
    setBy(stat);
    setGuess(undefined);
    firstChoice.current?.focus();
  }

  return (
    <section className={styles.quiz} aria-label="Reward quiz">
      <h2 aria-live="polite">Which gives more {by}?</h2>
      <div className={styles.duel}>
        {pair.map((mouse, i) => (
          <button
            key={i}
            ref={i === 0 ? firstChoice : undefined}
            aria-disabled={revealed}
            onClick={() => choose(i)}
            data-correct={(revealed && (answer === i || answer === 2)) || undefined}
          >
            <GameImage
              key={mouse.slug}
              src={mouseImageUrl(mouse.slug, 'large')}
              width={170}
              height={190}
              loading="eager"
            />
            {mouse.name}
          </button>
        ))}
      </div>
      <div className={styles.answer} aria-live="polite">
        {revealed ? (
          <>
            <p>
              <strong>{guess === answer ? 'Correct!' : 'Not quite.'}</strong>{' '}
              {answer === 2
                ? `Both give ${formatNumber(left[by])} ${by}.`
                : `${pair[answer].name} gives ${formatNumber(Math.abs(left[by] - right[by]))} more ${by}.`}
            </p>
            <dl>
              {rewards.map(({ key, label }) => (
                <div key={key} data-question={key === by || undefined}>
                  <dt>{label}</dt>
                  <dd>
                    <span className="sr-only">{left.name} </span>
                    {formatNumber(left[key])}
                  </dd>
                  <dd>
                    <span className="sr-only">{right.name} </span>
                    {formatNumber(right[key])}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        ) : null}
      </div>
      <div className={styles.actions}>
        <span>{played ? `${score} of ${played} correct` : 'Pick a mouse'}</span>
        <button className={revealed ? controls.cta : styles.draw} onClick={() => (revealed ? next() : choose(2))}>
          {revealed ? (
            <>
              Next pair <ArrowRightIcon width={18} />
            </>
          ) : (
            'It’s a tie'
          )}
        </button>
      </div>
    </section>
  );
}

export function Leaderboard({ mice }: { mice: RankedMouse[] }) {
  const [by, setBy] = useState<RankBy>('gold');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [limit, setLimit] = useState(20);
  const ranked = useMemo(() => rankMice(mice, by), [mice, by]);
  const groups = useMemo(() => [...new Set(mice.map((m) => m.group))].sort(), [mice]);
  const needle = query.trim().toLowerCase();
  const matches = ranked.filter(
    ({ mouse }) => (!group || mouse.group === group) && mouse.name.toLowerCase().includes(needle),
  );
  const maximum = matches[0]?.mouse[by] || 1;
  const label = rewards.find((r) => r.key === by)?.label;
  return (
    <>
      <h1>Mouse rankings</h1>
      <div className={styles.columns}>
        <section aria-label="Rankings">
          <div className={styles.tools}>
            <div role="group" aria-label="Rank by" className={styles.sort}>
              {rewards.map(({ key, label }) => (
                <button
                  key={key}
                  aria-pressed={key === by}
                  onClick={() => {
                    setBy(key);
                    setLimit(20);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <a className={styles.jump} href="#quiz">
              Play the quiz
            </a>
          </div>
          <div className={shared.filters}>
            <input
              aria-label="Find a mouse"
              type="search"
              value={query}
              placeholder="Find a mouse"
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(20);
              }}
            />
            <select
              aria-label="Mouse group"
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                setLimit(20);
              }}
            >
              <option value="">All groups</option>
              {groups.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </div>
          <p className={styles.meta} role="status">
            {formatNumber(matches.length)} {matches.length === 1 ? 'mouse' : 'mice'}. Ranks include all groups. Ties
            share a rank.
          </p>
          {matches.length ? (
            <table className={styles.ledger}>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Mouse</th>
                  <th>{label} per catch</th>
                </tr>
              </thead>
              <tbody>
                {matches.slice(0, limit).map(({ mouse, rank }) => (
                  <tr key={mouse.slug}>
                    <td>{formatNumber(rank)}</td>
                    <td>
                      <Link href={`/mice/${mouse.slug}`}>
                        <GameImage src={mouseImageUrl(mouse.slug, 'square')} width={52} height={52} />
                        <span>
                          {mouse.name}
                          <small>{mouse.group}</small>
                        </span>
                      </Link>
                    </td>
                    <td>
                      {formatNumber(mouse[by])}
                      <span aria-hidden="true">
                        <i style={{ width: `${(100 * mouse[by]) / maximum}%` }} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <button
              className={shared.more}
              onClick={() => {
                setGroup('');
                setQuery('');
              }}
            >
              Clear filters
            </button>
          )}
          {matches.length > limit && (
            <button className={shared.more} onClick={() => setLimit(limit + 40)}>
              Show {Math.min(matches.length - limit, 40)} more
            </button>
          )}
        </section>
        <div id="quiz" tabIndex={-1} className={styles.side}>
          <Challenge mice={mice} />
          <a className={styles.jump} href="#main-content">
            Back to rankings
          </a>
        </div>
      </div>
    </>
  );
}
