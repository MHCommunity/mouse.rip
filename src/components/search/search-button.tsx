'use client';

import clsx from 'clsx';
import React, { useState, useSyncExternalStore } from 'react';

import searchField from '@/components/field-guide/search-field.module.css';
import { Icon } from '@/components/icon';

import { useSearch } from './search-context';

const subscribeNoop = () => () => {};

// The platform never changes, so there's nothing to subscribe to; the server
// snapshot keeps hydration matching before the client label takes over.
function useShortcutLabel() {
  return useSyncExternalStore(
    subscribeNoop,
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'),
    () => 'Ctrl K',
  );
}

/**
 * Search field for the home page.
 *
 * It's a real input, so a tap brings up the keyboard straight away; the first keystroke hands the text to the palette.
 * Closing the palette (Esc or the close button) leaves the text here, so a typo isn't a retype.
 * It doesn't take keystrokes from elsewhere on the page: Cmd/Ctrl+K opens search.
 */
export function SearchBar({ className }: { className?: string }) {
  const { open, preload, isOpen, closedQuery } = useSearch();
  const shortcut = useShortcutLabel();
  const [value, setValue] = useState('');

  // When the palette closes, take back whatever was typed in it.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (!isOpen) setValue(closedQuery);
  }

  return (
    <label className={clsx(searchField.field, 'group w-full cursor-text px-4 py-2 shadow-(--lift)', className)}>
      <Icon
        name="magnifying-glass"
        className="size-5 shrink-0 transition-colors group-focus-within:text-accent-foreground group-hover:text-accent-foreground"
      />
      <span className="sr-only">Search mice, items, locations, guides, and tools</span>
      <input
        type="search"
        value={value}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        aria-haspopup="dialog"
        placeholder="Search mice, items, guides…"
        onFocus={preload}
        onClick={() => {
          open(value);
        }}
        onChange={(event) => {
          setValue(event.target.value);
          if (event.target.value) open(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            open(value);
          }
        }}
        className="flex-1 [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd
        // Inside the label, so without this the shortcut is read out as part of the field's name.
        aria-hidden="true"
        className="hidden shrink-0 rounded-md border border-border bg-muted px-2 py-1 text-xs font-medium whitespace-nowrap text-muted-foreground pointer-fine:block"
      >
        {shortcut}
      </kbd>
    </label>
  );
}

/**
 * Real mice to try, so the in-place answer (minluck, best cheese, weaknesses)
 * can be seen before anyone knows to type for it.
 */
export function SearchExamples({
  examples,
  label = 'Try',
  className,
}: {
  examples: string[];
  label?: string;
  className?: string;
}) {
  const { open, preload } = useSearch();

  return (
    <p
      className={clsx(
        'flex flex-wrap items-center gap-x-1.5 gap-y-2 text-sm text-zinc-600 dark:text-zinc-400',
        className,
      )}
    >
      <span>{label}</span>
      {examples.map((name) => (
        <button
          key={name}
          type="button"
          onPointerEnter={preload}
          onFocus={preload}
          onClick={() => open(name)}
          className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-1 font-medium text-zinc-800 transition-colors hover:border-pink-300 hover:bg-pink-50/50 hover:text-pink-700 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-pink-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-pink-800 dark:hover:bg-pink-950/20 dark:hover:text-pink-300 pointer-coarse:min-h-11 pointer-coarse:px-3.5"
        >
          {name}
        </button>
      ))}
    </p>
  );
}

/** Compact search trigger for the sidebar / navbar. */
export function SearchButton({ className }: { className?: string }) {
  const { open, preload } = useSearch();
  const shortcut = useShortcutLabel();

  return (
    <button
      type="button"
      // Pointing at or tabbing to the button starts loading search, so it's ready by the click.
      onPointerEnter={preload}
      onFocus={preload}
      onClick={() => open()}
      // The outline button's classes, written out: this is in the header, and importing ui/button would put
      // tailwind-merge in every page's scripts.
      className={clsx(
        'inline-flex min-h-11 shrink-0 items-center justify-start gap-2.5 rounded-(--radius-control) border border-input bg-card px-3 py-2 text-left text-sm font-medium text-card-foreground transition-colors duration-(--speed) hover:border-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-accent disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:size-4',
        className,
      )}
    >
      <Icon name="magnifying-glass" className="size-4 shrink-0 text-muted-foreground" />
      <span className="flex-1 text-muted-foreground max-[359px]:sr-only">Search…</span>
      <kbd
        aria-hidden="true"
        // From 400px up: on a narrower window with a mouse, the hint pushed the button into the wordmark.
        className="hidden shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-muted-foreground pointer-fine:min-[400px]:block"
      >
        {shortcut}
      </kbd>
    </button>
  );
}
