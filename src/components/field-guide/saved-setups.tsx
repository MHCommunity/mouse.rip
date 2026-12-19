'use client';

import { Input } from '@/components/ui/input';
import { useRef, useState } from 'react';
import { ItemPicker } from '@/components/item-picker';
import { itemImageUrl } from '@/lib/image-urls';
import { hasTrap } from '@/lib/catch-rate/options';
import { sameEntries } from '@/lib/saved-entries';
import type { Setup } from '@/lib/catch-rate/engine';
import { deleteSetup, readSetup, saveSetup, useNotes } from '@/lib/field-notes';
import styles from './actions.module.css';

export function SavedPicker({
  onPick,
  accepts,
  recent,
  label = 'Load saved setup',
  placeholder,
}: {
  onPick: (setup: Setup, name: string) => void;
  recent?: { setup: Setup; location: string };
  accepts?: (setup: Setup) => boolean;
  label?: string;
  placeholder?: string;
}) {
  const { setups } = useNotes();
  const options = setups
    .map((item) => ({ name: item.name, location: item.location, setup: readSetup(item) }))
    .filter((item) => !accepts || accepts(item.setup));
  if (recent) options.unshift({ ...recent, name: 'Last estimate' });
  if (!options.length) return null;
  return (
    <ItemPicker
      label={label}
      placeholder={placeholder}
      value=""
      options={options.map(({ setup, name, location }, index) => ({
        value: String(index),
        name: name + ' (' + location + ')',
        image: setup.manual ? '/images/power-types/' + setup.manual.powerType + '.png' : itemImageUrl(setup.weapon),
      }))}
      onChange={(index) => {
        if (!index) return;
        const { setup, name } = options[Number(index)];
        onPick(setup, name);
      }}
    />
  );
}

/** Undo only the fields a load replaced, so later edits to a hunt plan survive. */
export function GearLoader<T extends object>({
  entries,
  example,
  onChange,
  fromSetup,
  accepts,
  label = 'Load saved gear',
  note,
  invalidatedBy,
}: {
  entries: T;
  example: Partial<T>;
  onChange: (changes: Partial<T>) => void;
  fromSetup: (setup: Setup) => Partial<T> | Promise<Partial<T> | string>;
  accepts?: (setup: Setup) => boolean;
  label?: string;
  note?: string;
  /**
   * Fields a load may leave alone, but whose later change makes what "Undo" would put back out of date. Furoma's
   * measured Enerchi rate was measured with one trap, so any change to the trap is one.
   */
  invalidatedBy?: readonly (keyof T)[];
}) {
  const [message, setMessage] = useState('');
  // `kept` is what the loaded fields, and the `invalidatedBy` ones, held once the load was done.
  const [undo, setUndo] = useState<{ previous: Partial<T>; kept: Partial<T> }>();
  const exampleButton = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);

  // One of those fields no longer holds that: the form was started over, or the field was changed by hand. "Undo"
  // would then replace something other than the load, so it is removed with the message about the load.
  if (undo && Object.keys(undo.kept).some((key) => !sameEntries(entries[key as keyof T], undo.kept[key as keyof T]))) {
    setUndo(undefined);
    setMessage('');
  }

  function load(changes: Partial<T>, name: string) {
    const previous: Partial<T> = {};
    for (const key in changes) previous[key] = entries[key];
    const kept: Partial<T> = { ...changes };
    for (const key of invalidatedBy ?? []) if (!(key in changes)) kept[key] = entries[key];
    setUndo({ previous, kept });
    onChange(changes);
    setMessage('Loaded ' + name + '.' + (note ? ' ' + note : ''));
  }

  return (
    <fieldset disabled={busy} aria-label="Gear presets" className="min-w-0 space-y-2">
      <SavedPicker
        label={label}
        accepts={accepts}
        onPick={async (setup, name) => {
          setBusy(true);
          try {
            const changes = await fromSetup(setup);
            if (typeof changes === 'string') {
              setUndo(undefined);
              setMessage(changes);
            } else load(changes, name);
          } catch {
            setUndo(undefined);
            setMessage('Couldn’t load gear. Try again.');
          } finally {
            setBusy(false);
          }
        }}
      />
      <div className={styles.actions}>
        <button ref={exampleButton} type="button" onClick={() => load(example, 'example gear')}>
          Try an example
        </button>
        <span role="status" className="wrap-anywhere">
          {message}
        </span>
        {undo && (
          <button
            type="button"
            onClick={() => {
              onChange(undo.previous);
              setUndo(undefined);
              setMessage('Restored previous gear.');
              exampleButton.current?.focus();
            }}
          >
            Undo
          </button>
        )}
      </div>
    </fieldset>
  );
}

export function SetupLibrary({
  setup,
  location,
  onPick,
  children,
}: {
  children?: React.ReactNode;
  setup: Setup;
  location: string;
  onPick: (setup: Setup) => void;
}) {
  const { setups } = useNotes();
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const existing = setups.some((item) => item.name === name.trim() && item.location === location);
  const save = () => {
    if (!name.trim()) return;
    const stored = saveSetup(setup, name, location);
    setName('');
    setOpen(false);
    setMessage(stored ? 'Saved on this device' : 'Storage blocked. Saved for this tab only.');
  };
  if (!setups.length && !(hasTrap(setup) && location)) return null;
  return (
    <div className="space-y-2">
      <div className={styles.actions}>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
            setMessage('');
          }}
        >
          {open ? 'Close' : setups.length ? 'Save or manage setups' : 'Save setup'}
        </button>
        {children}
        <span className="empty:hidden" role="status">
          {message}
        </span>
      </div>
      {open && (
        <div className={styles.box}>
          {hasTrap(setup) && location && (
            <>
              <strong>Save for {location}</strong>
              <div className={styles.actions}>
                <Input
                  aria-label="Setup name"
                  maxLength={48}
                  placeholder="Setup name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      save();
                    }
                  }}
                />
                <button type="button" disabled={!name.trim()} onClick={save}>
                  {existing ? 'Replace' : 'Save'}
                </button>
              </div>
            </>
          )}
          {setups.map((item, i) => (
            <div className="flex items-center justify-between gap-2" key={i}>
              <button
                type="button"
                className="cursor-pointer text-left font-semibold text-(--plum) hover:underline"
                onClick={() => {
                  onPick(readSetup(item));
                  setOpen(false);
                }}
              >
                {item.name}
                <span className="block text-xs text-(--muted)">{item.location}</span>
              </button>
              <button
                className="cursor-pointer text-xs underline"
                type="button"
                onClick={() => deleteSetup(item)}
                aria-label={'Remove ' + item.name + ' in ' + item.location}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
