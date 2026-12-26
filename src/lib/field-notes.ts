'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { setupFromParams, setupToParams } from './catch-rate/options';
import type { Setup } from './catch-rate/engine';

export type Shortcut = { name: string; href: string };
export type SavedSetup = Shortcut & { location: string };
type Notes = { recent: Shortcut[]; setups: SavedSetup[] };
const defaults: Notes = { recent: [], setups: [] };
const key = 'mouse.rip:field-notes';
let temporary: string | undefined;
function read() {
  if (temporary !== undefined) return temporary;
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}
function subscribe(update: () => void) {
  window.addEventListener('storage', update);
  window.addEventListener(key, update);
  return () => {
    window.removeEventListener('storage', update);
    window.removeEventListener(key, update);
  };
}
/** Reads what's stored, keeping only links to pages on this site. Exported for tests. */
export function parse(raw: string): Notes {
  if (!raw) return defaults;
  try {
    const value = JSON.parse(raw);
    const links = (list: unknown): Shortcut[] =>
      Array.isArray(list)
        ? list.filter(
            (item) =>
              typeof item?.name === 'string' &&
              typeof item.href === 'string' &&
              // One leading slash, then letters, digits, hyphens, underscores, and slashes: /groups/rift_walkers.
              /^\/(?!\/)[\w-][\w/-]*$/.test(item.href),
          )
        : [];
    return {
      recent: links(value.recent),
      setups: Array.isArray(value.setups)
        ? value.setups.filter(
            (item: SavedSetup) =>
              typeof item?.location === 'string' &&
              typeof item.name === 'string' &&
              typeof item.href === 'string' &&
              item.href.startsWith('/catch-rate-estimator?'),
          )
        : [],
    };
  } catch {
    return defaults;
  }
}
export function useNotes() {
  const raw = useSyncExternalStore(subscribe, read, () => '');
  return useMemo(() => parse(raw), [raw]);
}
export function changeNotes(update: (notes: Notes) => Notes) {
  const raw = read();
  const current = parse(raw);
  const updated = update(current);
  if (updated === current) return temporary === undefined;
  const next = JSON.stringify(updated);
  if (next === raw) return temporary === undefined;
  try {
    localStorage.setItem(key, next);
    temporary = undefined;
  } catch {
    temporary = next;
  }
  window.dispatchEvent(new Event(key));
  return temporary === undefined;
}
export function readSetup(saved: SavedSetup) {
  return setupFromParams(new URLSearchParams(saved.href.split('?')[1]));
}
export function setupShortcut(setup: Setup, name: string, location: string): SavedSetup {
  return { name: name.trim(), location, href: '/catch-rate-estimator?' + setupToParams(setup) };
}

export type SetupEdit = {
  previous?: SavedSetup;
  next?: SavedSetup;
  index?: number;
};

/** Edit just one saved trap. Even an Undo must leave newer edits and recent pages from other tabs alone. */
export function editSetup({ previous, next, index = 0 }: SetupEdit) {
  const target = previous ?? next;
  if (!target) return;
  let applied = false;
  const stored = changeNotes((notes) => {
    const setups = [...notes.setups];
    const at = setups.findIndex((item) => item.name === target.name && item.location === target.location);
    if (setups[at]?.href !== previous?.href) return notes;
    applied = true;
    if (at !== -1) setups.splice(at, 1);
    if (next) setups.splice(index, 0, next);
    return { ...notes, setups };
  });
  if (!applied) return 'changed';
  return stored ? 'saved' : 'temporary';
}
