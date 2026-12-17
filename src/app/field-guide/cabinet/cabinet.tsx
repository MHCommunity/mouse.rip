'use client';

import { useState, useSyncExternalStore } from 'react';
import { Link } from '@/components/site-link';
import { GameImage } from '@/components/game-image';
import { itemImageUrl, mouseImageUrl } from '@/lib/image-urls';
import { formatAttractionRate } from '@/lib/attraction';
import { ArrowRightIcon } from '@heroicons/react/20/solid';
import styles from './cabinet.module.css';

export type Study = {
  location: string;
  locationId?: string;
  stage: string | null;
  hunts: number;
  mice: { slug: string; name: string; rate: number }[];
};

type Cheese = { label: string; name: string; slug: string; studies: Study[] };

function Ledger({ cheese }: { cheese: Cheese }) {
  const [index, setIndex] = useState(0);
  const study = cheese.studies[index];
  const [first, ...rest] = study.mice;
  const [expanded, setExpanded] = useState(false);
  return (
    <section className={styles.ledger} aria-label="Attraction records">
      <div>
        <h2>
          <Link href={`/items/${cheese.slug}`}>
            {cheese.name} <ArrowRightIcon width={21} />
          </Link>
        </h2>
        <label>
          Where
          <select
            value={index}
            onChange={(event) => {
              setIndex(Number(event.target.value));
              setExpanded(false);
            }}
          >
            {cheese.studies.map(({ location, stage }, n) => (
              <option key={n} value={n}>
                {location}
                {stage && ' — ' + stage}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.portrait} aria-live="polite" aria-atomic="true">
          <Link href={`/mice/${first.slug}`}>
            <GameImage key={first.slug} src={mouseImageUrl(first.slug, 'large')} width={135} height={152} alt="" />
            <span>{first.name}</span>
          </Link>
          <strong>{formatAttractionRate(first.rate)}</strong>
          <span>attraction</span>
        </div>
        <ol start={2} className={styles.rows}>
          {rest.slice(0, expanded ? undefined : 2).map((mouse) => (
            <li key={mouse.slug}>
              <Link href={`/mice/${mouse.slug}`}>
                <GameImage src={mouseImageUrl(mouse.slug, 'square')} width={42} height={42} alt="" />
                {mouse.name}
              </Link>
              <strong>{formatAttractionRate(mouse.rate)}</strong>
            </li>
          ))}
        </ol>
      </div>
      {rest.length > 2 && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show top three' : 'Show all ' + study.mice.length + ' mice'}
        </button>
      )}
      <p>
        <a href="https://mhct.win/">MHCT</a> recorded {study.hunts.toLocaleString('en-US')} hunts in{' '}
        {study.locationId ? <Link href={`/locations/${study.locationId}`}>{study.location}</Link> : study.location}
        {study.stage && ' (' + study.stage + ')'}. Rates show attraction before the catch. The cabinet shows up to six
        of the largest samples with at least three mice and no special charm.
      </p>
    </section>
  );
}

const subscribeNoop = () => () => {};

export function Cabinet({ cheeses }: { cheeses: Cheese[] }) {
  // The comparison iframe can display the shelf before its click handlers are attached.
  const ready = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const [selected, setSelected] = useState(0);
  if (!cheeses.length)
    return (
      <p>
        No attraction records available. <Link href="/items">Browse all items</Link>
      </p>
    );
  const cheese = cheeses[selected];
  const sample = cheese.studies[0];
  return (
    <div className={styles.display}>
      <div className={styles.case} role="group" aria-label="Pick a cheese">
        {cheeses.map((item, index) => (
          <button
            type="button"
            key={item.slug}
            disabled={!ready}
            aria-pressed={selected === index}
            onClick={(event) => {
              setSelected(index);
              if (event.detail && window.matchMedia('(max-width: 50rem)').matches) {
                event.currentTarget.closest('[role="group"]')?.scrollIntoView({ block: 'start' });
              }
            }}
          >
            <GameImage
              className={styles.cheeseArt}
              src={itemImageUrl(item.slug, 'large')}
              alt=""
              width={110}
              height={110}
            />
            <span className={styles.plaque}>
              {item.label === 'SUPER|brie+' ? (
                <b>
                  SUPER|
                  <wbr />
                  brie+
                </b>
              ) : (
                item.label
              )}
            </span>
          </button>
        ))}
      </div>
      <span role="status" className="sr-only">
        {cheese.name} in {sample.location} {sample.stage}. {sample.mice[0].name} has{' '}
        {formatAttractionRate(sample.mice[0].rate)} attraction.
      </span>
      <Ledger cheese={cheese} key={cheese.slug} />
    </div>
  );
}
