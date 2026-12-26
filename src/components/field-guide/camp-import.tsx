'use client';
import { Textarea } from '@/components/ui/input';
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
            your {rank ? 'owned gear' : 'current setup'}.
          </p>
          <Textarea
            value={raw}
            aria-label="Camp export"
            rows={2}
            maxLength={100000}
            placeholder="Or paste a saved camp export"
            onChange={(event) => {
              setRaw(event.target.value);
              setMessage('');
            }}
          />
          {raw && !parsed && (
            <p role="alert" className="text-destructive">
              Couldn’t read that. Paste the whole export from MouseHunt Improved.
            </p>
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
                <p>Some settings didn’t match the available data. Check the stage, cheese, and charm.</p>
              )}
              <p>Auras and special effects aren’t imported. Set them below.</p>
              {rank && parsed.owned && (
                <p>
                  Replace your item list with {formatCount(parsed.owned.weapons.length, 'weapon', 'weapons')},{' '}
                  {formatCount(parsed.owned.bases.length, 'base', 'bases')}, and{' '}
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
                    const details = event.currentTarget.closest('details')!;
                    details.open = false;
                    details.querySelector('summary')?.focus();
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
