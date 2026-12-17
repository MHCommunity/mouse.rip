'use client';

import { useState } from 'react';
import { formatAttractionRate } from '@/lib/attraction';
import { formatNumber } from '@/utils';
import styles from './bait-odds.module.css';

export type Bait = { cheese: string; rate: number; hunts: number };

export function BaitOdds({ baits }: { baits: Bait[] }) {
  const [hunts, setHunts] = useState(1);
  return (
    <>
      <fieldset className={styles.hunts}>
        <legend>Chance to attract at least once</legend>
        {[1, 5, 10, 20].map((n) => (
          <button key={n} type="button" onClick={() => setHunts(n)} aria-pressed={hunts === n}>
            {n} {n === 1 ? 'hunt' : 'hunts'}
          </button>
        ))}
      </fieldset>
      <div className={styles.legend}>
        <span>Cheese</span>
        <span>Hunts</span>
        <span>Chance</span>
      </div>
      <div aria-live="polite" aria-atomic="true">
        {baits.map((bait) => {
          const chance = 1 - (1 - bait.rate / 10000) ** hunts;
          const label = chance > 0.999 && bait.rate < 10000 ? '>99.9%' : formatAttractionRate(chance * 10000);
          return (
            <div className={styles.bar} key={bait.cheese}>
              <span>{bait.cheese.replace(/ Cheese$/, '')}</span>
              <span>{formatNumber(bait.hunts)}</span>
              <strong>{label}</strong>
              <meter aria-label={`${bait.cheese} attraction`} value={chance} min={0} max={1} />
            </div>
          );
        })}
      </div>
      <small className={styles.sampleNote}>
        Sample sizes from <a href="https://mhct.win/">MHCT</a>.{' '}
        {hunts > 1 && 'Assumes independent hunts with the same odds.'}
      </small>
    </>
  );
}
