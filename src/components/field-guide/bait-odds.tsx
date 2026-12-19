'use client';

import { useState } from 'react';
import { Announce } from '@/components/announce';
import { formatAttractionRate } from '@/lib/attraction';
import { formatNumber } from '@/utils';
import styles from './bait-odds.module.css';

function chanceLabel(rate: number, hunts: number) {
  const chance = 1 - (1 - rate / 10000) ** hunts;
  return chance > 0.999 && rate < 10000 ? '>99.9%' : formatAttractionRate(chance * 10000);
}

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
      <Announce>
        {`Over ${formatNumber(hunts)} ${hunts === 1 ? 'hunt' : 'hunts'}: ` +
          baits.map((bait) => `${bait.cheese.replace(/ Cheese$/, '')} ${chanceLabel(bait.rate, hunts)}`).join(', ')}
      </Announce>
      <div>
        {baits.map((bait) => {
          const chance = 1 - (1 - bait.rate / 10000) ** hunts;
          const label = chanceLabel(bait.rate, hunts);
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
