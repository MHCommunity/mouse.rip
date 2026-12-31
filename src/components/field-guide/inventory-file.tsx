'use client';
import { useState } from 'react';

import { MAX_GEAR_TEXT } from '@/lib/upgrade-gear-import';
import actions from './actions.module.css';

/**
 * A button to open MouseHunt Improved's Inventory export from disk, for Best Setup and the upgrade planner. The file
 * is read in the browser and never sent anywhere.
 */
export function InventoryFile({ onText }: { onText: (text: string, name: string) => void }) {
  const [error, setError] = useState('');
  return (
    <div className="space-y-1">
      {/* The input is hidden behind its label, which shows the focus ring for it. */}
      <label
        className={
          actions.action +
          ' inline-flex cursor-pointer items-center focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--plum)'
        }
      >
        Open an export file
        <input
          type="file"
          accept=".json,.csv,application/json,text/csv"
          className="sr-only"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            if (file.size > MAX_GEAR_TEXT) return setError('That file is too large to be an inventory export.');
            setError('');
            try {
              onText(await file.text(), file.name);
            } catch {
              setError('Couldn’t open that file.');
            }
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
