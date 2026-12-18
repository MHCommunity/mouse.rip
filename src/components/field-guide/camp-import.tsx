'use client';
import { useState } from 'react';
import { formatCount } from '@/utils';
import { cheeseType } from '@/lib/catch-rate/options';
import { parseCamp, type OwnedItems } from '@/lib/catch-rate/camp';
import type { Catalog } from '@/lib/catch-rate/data';
import type { Setup } from '@/lib/catch-rate/engine';
import styles from './actions.module.css';

export function CampImport({
  catalog,
  onApply,
  rank = false,
}: {
  catalog: Catalog;
  onApply: (setup: Setup, items?: OwnedItems) => void;
  rank?: boolean;
}) {
  const [raw, setRaw] = useState('');
  const [message, setMessage] = useState('');
  const parsed = parseCamp(raw, catalog);
  return (
    <div className="space-y-1 text-sm">
      <details>
        <summary className="cursor-pointer font-semibold text-(--plum)">Import from MouseHunt Improved</summary>
        <div className={styles.box + ' mt-2'}>
          <p>
            At Camp, open the trap selector and choose mouse.rip → {rank ? 'Compare my gear' : 'Catch rates'} to load
            your {rank ? 'owned gear' : 'current setup'}. If you have an older export, paste it here.
          </p>
          <textarea
            value={raw}
            aria-label="Camp export"
            rows={2}
            maxLength={100000}
            placeholder="Paste your camp export"
            className="min-w-0 rounded-md border border-(--field-edge) bg-(--field) p-2"
            onChange={(event) => {
              setRaw(event.target.value);
              setMessage('');
            }}
          />
          {raw && !parsed && (
            <p role="alert">Couldn’t read this setup. Check the export, location and equipped trap.</p>
          )}
          {parsed && (
            <>
              <b>
                {catalog.locationName.get(parsed.setup.location)}
                {parsed.setup.stage !== '-' ? ' / ' + parsed.setup.stage : ''}
              </b>
              <p>
                {catalog.cheeseName.get(cheeseType(parsed.setup))}
                {!rank &&
                  ' with ' +
                    catalog.weapons.get(parsed.setup.weapon)?.name +
                    ' and ' +
                    catalog.bases.get(parsed.setup.base)?.name}
              </p>
              {parsed.adjusted && (
                <p>Some settings didn’t match the available data. Check the stage, cheese and charm.</p>
              )}
              <p>Check special effects and aura bonuses after importing.</p>
              {rank && parsed.owned && (
                <p>
                  Replace your item list with {formatCount(parsed.owned.weapons.length, 'weapon', 'weapons')},{' '}
                  {formatCount(parsed.owned.bases.length, 'base', 'bases')} and{' '}
                  {formatCount(parsed.owned.charms.length, 'charm', 'charms')}.
                </p>
              )}
              <div className={styles.actions}>
                <button
                  type="button"
                  onClick={(event) => {
                    onApply(parsed.setup, rank ? parsed.owned : undefined);
                    setRaw('');
                    setMessage('Camp imported');
                    event.currentTarget.closest('details')!.open = false;
                  }}
                >
                  {rank && parsed.owned ? 'Import and replace items' : rank ? 'Use camp conditions' : 'Use camp setup'}
                </button>
              </div>
            </>
          )}
        </div>
      </details>
      <p role="status">{message}</p>
    </div>
  );
}
