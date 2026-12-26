'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

import { loadItemIndex, loadMouseIndex } from '@/lib/client-index';

// The dialog pulls in the search index (mice groups, titles, items), so it's
// only loaded once the user actually opens search.
const SearchDialog = dynamic(() => import('./search-dialog').then((mod) => mod.SearchDialog), {
  ssr: false,
});

interface SearchContextValue {
  /** Open the palette, optionally with text the user already started typing. */
  open: (initialQuery?: string) => void;
  /** Load the palette's code ahead of time (e.g. when a search field gains focus). */
  preload: () => void;
  /** The field and palette share a draft until a result is chosen. */
  query: string;
  setQuery: (query: string) => void;
}

const SearchContext = createContext<SearchContextValue | null>(null);

export function useSearch(): SearchContextValue {
  const value = useContext(SearchContext);
  if (!value) {
    throw new Error('useSearch must be used within a SearchProvider');
  }
  return value;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/** A button or link inside the palette (the close button, a "browse all" link), where Space is for the control. */
function isPaletteControl(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest('button, a[href]') !== null &&
    target.closest('[role="dialog"][aria-label="Search"]') !== null
  );
}

export function SearchProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  // Stays true once search has been opened, so the dialog keeps its loaded chunk.
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState('');

  // Mirrors isOpen, but is set the moment search opens, before React re-renders,
  // so keys pressed in that gap are still caught.
  const isOpenRef = useRef(isOpen);
  const close = useCallback(() => {
    isOpenRef.current = false;
    setIsOpen(false);
  }, []);

  // The first open mounts the dialog after focus has already moved, so it can't hand focus back on close.
  // Remember what had focus and return to it when the dialog leaves focus on <body>.
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const rememberFocus = useCallback(() => {
    if (isOpenRef.current) return;
    const active = document.activeElement;
    returnFocusRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }, []);

  // The palette asks for the mouse and item lists once it's on screen. Asking here as well starts those downloads
  // alongside the palette's own code instead of after it. A failure is the palette's to report when it asks.
  const warm = useCallback(() => {
    setMounted(true);
    loadMouseIndex().catch(() => {});
    loadItemIndex().catch(() => {});
  }, []);

  const open = useCallback(
    (initialQuery?: string) => {
      rememberFocus();
      isOpenRef.current = true;
      if (initialQuery !== undefined) setQuery(initialQuery);
      warm();
      setIsOpen(true);
    },
    [warm, rememberFocus],
  );

  // Pointing at a search button is a weaker signal than opening it, so that fetches the palette's code only.
  const preload = useCallback(() => setMounted(true), []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // Already handled by whatever has focus.
      if (event.defaultPrevented || event.isComposing) return;
      const toggle = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (toggle || (isOpenRef.current && event.key === 'Escape')) {
        event.preventDefault();
        if (isOpenRef.current) close();
        else open();
        return;
      }
      // The first open downloads the palette, and its input isn't focused until that
      // lands. Hold what's typed meanwhile and hand it over, instead of losing it.
      if (
        isOpenRef.current &&
        !isTypingTarget(event.target) &&
        !isPaletteControl(event.target) &&
        (event.key.length === 1 || event.key === 'Backspace') &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault();
        setQuery((previous) => (event.key === 'Backspace' ? previous.slice(0, -1) : previous + event.key));
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, close]);

  // The closing transition can keep focus inside the panel for several frames. Wait for its
  // ref to detach, then let the dialog restore focus first.
  const panelRef = useCallback((panel: HTMLElement | null) => {
    if (panel) return;
    requestAnimationFrame(() => {
      if (isOpenRef.current) return;
      const target = returnFocusRef.current;
      returnFocusRef.current = null;
      if (target?.isConnected && document.activeElement === document.body) target.focus({ preventScroll: true });
    });
  }, []);

  return (
    <SearchContext.Provider value={{ open, preload, query, setQuery }}>
      {children}
      {mounted && <SearchDialog panelRef={panelRef} open={isOpen} query={query} setQuery={setQuery} onClose={close} />}
    </SearchContext.Provider>
  );
}
