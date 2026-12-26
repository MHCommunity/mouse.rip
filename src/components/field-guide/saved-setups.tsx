'use client';

import { Input } from '@/components/ui/input';
import { useLayoutEffect, useRef, useState } from 'react';
import { ItemPicker } from '@/components/item-picker';
import { itemImageUrl } from '@/lib/image-urls';
import { hasTrap } from '@/lib/catch-rate/options';
import { sameEntries } from '@/lib/saved-entries';
import type { Setup } from '@/lib/catch-rate/engine';
import { editSetup, readSetup, setupShortcut, useNotes, type SavedSetup } from '@/lib/field-notes';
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
  const latest = useRef<T | null>(entries);
  useLayoutEffect(() => {
    latest.current = entries;
    return () => {
      latest.current = null;
    };
  }, [entries]);

  // One of those fields no longer holds that: the form was started over, or the field was changed by hand. "Undo"
  // would then replace something other than the load, so it is removed with the message about the load.
  if (undo && Object.keys(undo.kept).some((key) => !sameEntries(entries[key as keyof T], undo.kept[key as keyof T]))) {
    setUndo(undefined);
    setMessage('');
  }

  function load(changes: Partial<T>, name: string) {
    const previous: Partial<T> = {};
    for (const key in changes) previous[key] = entries[key];
    // Repeating a preset should leave the last meaningful Undo intact.
    if (sameEntries(previous, changes)) {
      setMessage('This gear is already loaded.');
      return;
    }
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
            const current = latest.current;
            // Start over may have removed this loader while the catalog was in flight.
            if (!current) return;
            if (typeof changes === 'string') {
              setMessage(changes);
            } else {
              // Loading trap stats can wait on the catalog. Leave edits made during the request alone.
              const fields = [...(Object.keys(changes) as (keyof T)[]), ...(invalidatedBy ?? [])];
              if (fields.some((key) => !sameEntries(entries[key], current[key]))) {
                setMessage('Kept your edits. Load the gear again to replace them.');
              } else load(changes, name);
            }
          } catch {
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
  const toggle = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState('');
  const [undo, setUndo] = useState<{ previous?: SavedSetup; next: SavedSetup; index: number }>();
  const undoButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  useLayoutEffect(() => {
    if (!returnFocus.current) return;
    returnFocus.current = false;
    (toggle.current ?? undoButton.current)?.focus();
  });
  const existing = setups.find((item) => item.name === name.trim() && item.location === location);
  const canManage = Boolean(setups.length || (hasTrap(setup) && location));

  function change(previous: SavedSetup | undefined, next: SavedSetup | undefined, index?: number) {
    const result = editSetup({ previous, next, index });
    returnFocus.current = true;
    setUndo(undefined);
    if (result === 'changed') {
      setMessage('The saved setup changed. Your changes were not applied.');
      return false;
    }
    const restoring = index !== undefined;
    if (!restoring && previous && previous.href !== next?.href) {
      setUndo({ previous: next, next: previous, index: setups.indexOf(previous) });
    }
    if (result === 'temporary') setMessage('Storage blocked. Changes last until you reload.');
    else if (restoring) setMessage('Setup restored.');
    else if (!next) setMessage('Setup removed.');
    else setMessage(previous ? 'Setup replaced.' : 'Saved on this device');
    return true;
  }

  const save = () => {
    if (!name.trim()) return;
    if (!change(existing, setupShortcut(setup, name, location))) return;
    setName('');
    setOpen(false);
  };
  if (!canManage && !undo && !message) return null;
  return (
    <div className="space-y-2">
      <div className={styles.actions}>
        {canManage && (
          <button
            type="button"
            ref={toggle}
            aria-expanded={open}
            onClick={() => {
              setOpen(!open);
              if (!undo) setMessage('');
            }}
          >
            {open ? 'Close' : setups.length ? 'Save or manage setups' : 'Save setup'}
          </button>
        )}
        {children}
        <span className="empty:hidden" role="status">
          {message}
        </span>
        {undo && (
          <button
            type="button"
            ref={undoButton}
            aria-label={`Undo ${undo.previous ? 'replacing' : 'removing'} ${undo.next.name} in ${undo.next.location}`}
            onClick={() => change(undo.previous, undo.next, undo.index)}
          >
            Undo
          </button>
        )}
      </div>
      {open && canManage && (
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
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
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
          {setups.map((item) => (
            <div className="flex items-center justify-between gap-2" key={JSON.stringify([item.location, item.name])}>
              <button
                type="button"
                className="min-w-0 cursor-pointer text-left font-semibold wrap-anywhere text-(--plum) hover:underline"
                onClick={() => {
                  onPick(readSetup(item));
                  setOpen(false);
                  toggle.current?.focus();
                }}
              >
                {item.name}
                <span className="block text-xs text-(--muted)">{item.location}</span>
              </button>
              <button
                className="cursor-pointer text-xs underline"
                type="button"
                onClick={() => change(item, undefined)}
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
