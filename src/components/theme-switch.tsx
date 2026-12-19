'use client';

import { useSyncExternalStore } from 'react';

import { THEME_KEY } from '@/lib/theme';

const CHOICES = [
  ['', 'System'],
  ['light', 'Light'],
  ['dark', 'Dark'],
] as const;
type Choice = (typeof CHOICES)[number][0];

const CHANGED = 'mouse.rip:theme-changed';

function current(): Choice {
  const theme = document.documentElement.dataset.theme;
  return theme === 'light' || theme === 'dark' ? theme : '';
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  // Another tab changed it.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_KEY) return;
    apply(event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : '');
  };
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

function apply(choice: Choice) {
  if (choice) document.documentElement.dataset.theme = choice;
  else delete document.documentElement.dataset.theme;
  window.dispatchEvent(new Event(CHANGED));
}

function choose(choice: Choice) {
  apply(choice);
  try {
    if (choice) window.localStorage.setItem(THEME_KEY, choice);
    else window.localStorage.removeItem(THEME_KEY);
  } catch {
    // Storage is blocked: the choice lasts until the page is reloaded.
  }
}

/** Light, dark, or whatever the system is set to. Styles read the data-theme this puts on <html>. */
export function ThemeSwitch() {
  // The server can't know the choice, so it renders "System" and the browser corrects it.
  const theme = useSyncExternalStore(subscribe, current, () => '' as Choice);
  return (
    <div role="group" aria-label="Theme" className="inline-flex rounded-lg ring-1 ring-zinc-300 dark:ring-zinc-700">
      {CHOICES.map(([value, label]) => (
        <button
          key={label}
          type="button"
          aria-pressed={theme === value}
          onClick={() => choose(value)}
          className="min-h-8 px-2.5 text-xs font-medium text-zinc-600 first:rounded-l-lg last:rounded-r-lg hover:bg-zinc-100 hover:text-zinc-900 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 aria-pressed:bg-zinc-200 aria-pressed:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white dark:aria-pressed:bg-zinc-700 dark:aria-pressed:text-white"
        >
          {label}
        </button>
      ))}
    </div>
  );
}
