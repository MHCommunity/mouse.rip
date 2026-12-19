'use client';

import { ComputerDesktopIcon, MoonIcon, SunIcon } from '@heroicons/react/20/solid';
import { useSyncExternalStore } from 'react';

import { showThemeColor } from '@/components/theme-script';
import { THEME_KEY } from '@/lib/theme';

const CHOICES = [
  ['', 'System', ComputerDesktopIcon],
  ['light', 'Light', SunIcon],
  ['dark', 'Dark', MoonIcon],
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
  showThemeColor(choice);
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
    <div role="group" aria-label="Theme" className="inline-flex rounded-lg bg-(--wash) p-0.5 ring-1 ring-(--line)">
      {CHOICES.map(([value, label, Icon]) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          title={label === 'System' ? 'Use system theme' : `${label} theme`}
          aria-pressed={theme === value}
          onClick={() => choose(value)}
          className="grid size-9 place-items-center rounded-md text-(--muted) hover:text-(--ink) focus-visible:outline-2 focus-visible:outline-(--plum) aria-pressed:bg-(--panel) aria-pressed:text-(--plum) aria-pressed:shadow-sm aria-pressed:ring-1 aria-pressed:ring-(--line)"
        >
          <Icon className="size-5" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
