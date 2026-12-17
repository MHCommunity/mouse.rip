'use client';

import Image from 'next/image';
import { useState } from 'react';
import { BaitOdds, type Bait } from '@/components/field-guide/bait-odds';
import { ChoiceGroup } from '@/components/field-guide/choice-group';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { useTimersContext } from '@/components/timers';
import { formatCountdown, stagesAt } from '@/lib/timers';
import { powerTypeLabel } from '@/lib/power-types';
import { formatAttractionRate } from '@/lib/attraction';
import { SourceLink } from '@/components/source-link';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { cleanNumber, rankUp, type RankTitle } from '@/lib/rank-up';
import type { AttractionRow, FoundInConvertible, Mouse } from '@/types';
import { formatNumber } from '@/utils';
import styles from './preview.module.css';

export function BaitComparison({ stages }: { stages: { stage: string; baits: Bait[] }[] }) {
  const [index, setIndex] = useState(0);
  if (!stages.length) return <p>No comparable bait samples.</p>;
  return (
    <>
      <ChoiceGroup
        label="Garden stage"
        options={stages.map(({ stage }, i) => ({ label: stage, value: i }))}
        value={index}
        onChange={setIndex}
      />
      <BaitOdds baits={stages[index].baits} />
    </>
  );
}

type Source = FoundInConvertible & { min?: number; max?: number; chance?: number };

export function Containers({ sources }: { sources: Source[] }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name');
  const [limit, setLimit] = useState(8);
  const matches = sources
    .filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => {
      if (sort === 'quantity') return (b.min ?? 0) - (a.min ?? 0);
      if (sort === 'chance') return (b.chance ?? 0) - (a.chance ?? 0);
      return a.name.localeCompare(b.name);
    });
  return (
    <section id="containers">
      <h2>Inside containers</h2>
      <div className={styles.filters}>
        <input
          type="search"
          placeholder="Find a chest, basket, or pack"
          aria-label="Filter containers"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(8);
          }}
        />
        <select
          aria-label="Sort containers"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setLimit(8);
          }}
        >
          <option value="name">Name (A–Z)</option>
          <option value="quantity">Largest minimum</option>
          <option value="chance">Highest chance</option>
        </select>
      </div>
      {matches.length ? (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Container ({matches.length})</th>
              <th>Pieces</th>
              <th>Chance</th>
            </tr>
          </thead>
          <tbody>
            {matches.slice(0, limit).map((s) => (
              <tr key={s.id ?? s.name}>
                <td>
                  {s.slug ? (
                    <Link href={`/items/${s.slug}`}>
                      <GameImage src={itemImageUrl(s.slug)} width={36} height={36} />
                      {s.name}
                    </Link>
                  ) : (
                    s.name
                  )}
                </td>
                <td>{s.min === undefined ? '—' : s.min === s.max ? s.min : `${s.min}–${s.max}`}</td>
                <td>{s.chance ? `${s.chance}%` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p role="status">No matching containers. Try a shorter name.</p>
      )}
      {matches.length > limit && (
        <button className={styles.more} onClick={() => setLimit(limit + 20)}>
          Show {Math.min(20, matches.length - limit)} more
        </button>
      )}
    </section>
  );
}

// These three cheeses have attraction records for every season.
const gardenCheeses = ['Gouda Cheese', 'Brie Cheese', 'SUPER|brie+'];
const calendar = [
  { name: 'Spring', power: 'physical' },
  { name: 'Summer', power: 'tactical' },
  { name: 'Fall', power: 'shadow' },
  { name: 'Winter', power: 'hydro' },
] as const;

type GardenMouse = Pick<Mouse, 'name' | 'minlucks'> & {
  slug: string;
  rates: Pick<AttractionRow, 'stage' | 'cheese' | 'rate'>[];
};

export function Seasons({ mice }: { mice: GardenMouse[] }) {
  const [selected, setSelected] = useState<string>();
  const [cheese, setCheese] = useState(gardenCheeses[0]);
  const timers = useTimersContext();
  const state = timers?.state;
  const garden = state?.status === 'ready' && state.data.locations.find((t) => t.id === 'seasonal_garden');
  const stages = garden && timers ? stagesAt(garden, timers.now) : null;
  const start = Math.max(
    0,
    calendar.findIndex((s) => s.name === stages?.current.name),
  );
  const ordered = [...calendar.slice(start), ...calendar.slice(0, start)];
  const season = ordered.find((s) => s.name === selected) ?? ordered[0];
  const dateTime = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  const results = mice
    .flatMap((mouse) => {
      const baits = mouse.rates.filter((row) => row.stage === season.name && gardenCheeses.includes(row.cheese));
      if (!baits.length) return [];
      const rate = baits.find((row) => row.cheese === cheese)?.rate;
      return [{ mouse, rate, alternative: baits[0].cheese }];
    })
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));

  return (
    <section aria-label="Garden seasons">
      <div className={styles.calendar}>
        {ordered.map(({ name, power }) => {
          const current = stages?.current.name === name;
          const next = stages?.next.find((s) => s.name === name);
          return (
            <button
              key={name}
              aria-current={current ? 'time' : undefined}
              aria-pressed={season.name === name}
              onClick={() => setSelected(current ? undefined : name)}
            >
              <strong>{name}</strong>
              <span>
                <Image src={`/images/power-types/${power}.png`} width={26} height={26} alt="" />
                {powerTypeLabel(power)}
              </span>
              {current && timers ? (
                <time dateTime={stages.current.ends_at}>
                  Ends in {formatCountdown(Date.parse(stages.current.ends_at) - timers.now)}
                </time>
              ) : (
                next && <time dateTime={next.starts_at}>Starts {dateTime.format(Date.parse(next.starts_at))}</time>
              )}
            </button>
          );
        })}
      </div>
      {!stages && (
        <p className={styles.note}>
          {state?.status === 'loading' ? 'Checking the season…' : 'The garden clock is unavailable.'}
        </p>
      )}
      <div className={styles.seasonHead}>
        <h2>{season.name} mice</h2>
        <ChoiceGroup
          label="Garden cheese"
          options={gardenCheeses.map((bait) => ({ label: bait.replace(/ Cheese$/, ''), value: bait }))}
          value={cheese}
          onChange={setCheese}
        />
      </div>
      <ul className={styles.encounters} aria-live="polite">
        {results.map(({ mouse, rate, alternative }) => (
          <li key={mouse.slug}>
            <GameImage src={mouseImageUrl(mouse.slug, 'square')} width={64} height={64} />
            <div>
              <Link href={`/mice/${mouse.slug}`}>{mouse.name}</Link>
              <p>
                {powerTypeLabel(season.power)} minluck {mouse.minlucks?.[season.power] ?? 'unknown'}
              </p>
            </div>
            {rate === undefined ? (
              <button className={styles.more} onClick={() => setCheese(alternative)}>
                Try {alternative}
              </button>
            ) : (
              <strong>
                {formatAttractionRate(rate)}
                <small>attraction</small>
              </strong>
            )}
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        Attraction with {cheese} from <SourceLink source="mh-tools" /> and <SourceLink source="mhct" />. Select a
        different cheese to compare rates.
      </p>
    </section>
  );
}

export function TitlePlanner({ titles }: { titles: RankTitle[] }) {
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(3);
  const [progress, setProgress] = useState('0');
  const [exact, setExact] = useState('');
  const [perHunt, setPerHunt] = useState('');
  const { current, currentIndex, needed, reached, steps, target, wisdom } = rankUp(titles, {
    currentIndex: from,
    targetIndex: to,
    progress,
    exactWisdom: exact,
  });
  const query = new URLSearchParams({
    title: current.id,
    target: target?.id ?? '',
    progress,
    wisdom: exact,
    perhunt: perHunt,
  });
  return (
    <div className={styles.planner}>
      <div className={styles.inputs}>
        <label>
          Current title
          <select value={currentIndex} disabled={!!exact} onChange={(e) => setFrom(Number(e.target.value))}>
            {titles.map((t, i) => (
              <option key={t.id} value={i}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Progress to next title ({exact || !target ? '—' : progress + '%'})
          <input
            type="range"
            min="0"
            max="100"
            step=".1"
            disabled={!!exact || !target}
            value={progress}
            onChange={(e) => setProgress(e.target.value)}
          />
        </label>
        <label>
          Or enter exact wisdom
          <input
            type="text"
            inputMode="numeric"
            value={exact}
            placeholder="Overrides title and progress"
            onChange={(e) => setExact(cleanNumber(e.target.value).slice(0, 12))}
          />
        </label>
        <label>
          Target title
          <select
            value={target ? titles.indexOf(target) : ''}
            disabled={!target}
            onChange={(e) => setTo(Number(e.target.value))}
          >
            {titles.map(
              (t, i) =>
                i > currentIndex && (
                  <option key={t.id} value={i}>
                    {t.name}
                  </option>
                ),
            )}
          </select>
        </label>
        <label>
          Average wisdom per hunt
          <input
            type="text"
            inputMode="decimal"
            value={perHunt}
            placeholder="Optional"
            onChange={(e) => setPerHunt(cleanNumber(e.target.value, true).slice(0, 12))}
          />
        </label>
      </div>
      <section className={styles.plan} aria-label="Rank estimate">
        <div className={styles.goal} aria-live="polite">
          <Image src={(target ?? current).image} width={80} height={80} alt="" />
          <div>
            {target && !needed ? (
              <h2>You’ve reached {target.name}.</h2>
            ) : target ? (
              <>
                <h2>{formatNumber(needed)}</h2> wisdom left for {target.name}
                {Number(perHunt) > 0 && (
                  <p>About {formatNumber(Math.ceil(needed / Number(perHunt)))} hunts at that pace.</p>
                )}
              </>
            ) : (
              <h2>{current.name} is the highest title.</h2>
            )}
          </div>
        </div>
        <ol>
          {[titles[reached], ...steps].map((step, i) => (
            <li key={step.id}>
              <Image src={step.image} width={38} height={38} alt="" />
              <strong>{step.name}</strong>
              <span>
                {i === 0
                  ? `${formatNumber(Math.floor(wisdom))} wisdom`
                  : `${formatNumber(Math.ceil(step.wisdom - wisdom))} more`}
              </span>
            </li>
          ))}
        </ol>
        <Link className={styles.more} href={`/rank-up-calculator?${query}`}>
          Estimate catches by mouse
        </Link>
      </section>
    </div>
  );
}
