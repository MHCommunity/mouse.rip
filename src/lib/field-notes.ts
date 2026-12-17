'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { setupFromParams, setupToParams } from './catch-rate/options';
import type { Setup } from './catch-rate/engine';

export type Shortcut = { name: string; href: string };
export type SavedSetup = Shortcut & { location: string };
type Notes = { favorites: Shortcut[]; recent: Shortcut[]; setups: SavedSetup[]; compact: boolean; remember: boolean };
const defaults: Notes = { favorites: [], recent: [], setups: [], compact: false, remember: true };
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
function parse(raw: string): Notes {
  if (!raw) return defaults;
  try {
    const value = JSON.parse(raw);
    const links = (list: unknown): Shortcut[] =>
      Array.isArray(list)
        ? list.filter(
            (item) =>
              typeof item?.name === 'string' &&
              typeof item.href === 'string' &&
              /^\/(?!\/)[a-z0-9-][a-z0-9/-]*$/i.test(item.href),
          )
        : [];
    return {
      favorites: links(value.favorites),
      recent: links(value.recent),
      compact: value.compact === true,
      remember: value.remember !== false,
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
  const next = JSON.stringify(update(parse(raw)));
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
export function saveSetup(setup: Setup, name: string, location: string) {
  const entry = { name: name.trim(), location, href: '/catch-rate-estimator?' + setupToParams(setup) };
  return changeNotes((notes) => ({
    ...notes,
    setups: [entry, ...notes.setups.filter((item) => item.name !== entry.name || item.location !== location)],
  }));
}
export function deleteSetup(saved: SavedSetup) {
  changeNotes((notes) => ({
    ...notes,
    setups: notes.setups.filter((item) => item.name !== saved.name || item.location !== saved.location),
  }));
}
