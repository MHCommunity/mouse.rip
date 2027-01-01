'use client';

import { useLayoutEffect, useSyncExternalStore } from 'react';

import { THEME_COLORS, THEME_KEY } from '@/lib/theme';

const CHOSEN_COLOR_ID = 'chosen-theme-color';
// Uppercase, so React can't take this tag for one of the layout's own theme-color tags: it matches those by content.
const CHOSEN_COLORS = { light: THEME_COLORS.light.toUpperCase(), dark: THEME_COLORS.dark.toUpperCase() };

/**
 * Colors the browser's toolbar for a theme chosen in the footer. The layout's theme-color tags follow the system,
 * and a browser takes the first tag that applies, so the chosen color goes in a tag ahead of them. An empty choice
 * removes it.
 */
export function showThemeColor(theme: 'light' | 'dark' | '') {
  let meta = document.getElementById(CHOSEN_COLOR_ID) as HTMLMetaElement | null;
  if (!theme) {
    meta?.remove();
    return;
  }
  if (!meta) {
    meta = document.createElement('meta');
    meta.id = CHOSEN_COLOR_ID;
    meta.name = 'theme-color';
    document.head.insertBefore(meta, document.head.firstChild);
  }
  meta.content = CHOSEN_COLORS[theme];
}

// Set the saved theme before paint. The content security policy disallows eval, so the inline script mirrors applySavedTheme.
const INLINE = `try{var d=document,h=d.documentElement,t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==='light'||t==='dark'){h.dataset.theme=t;var m=d.createElement('meta');m.id=${JSON.stringify(CHOSEN_COLOR_ID)};m.name='theme-color';m.content=${JSON.stringify(CHOSEN_COLORS)}[t];d.head.insertBefore(m,d.head.firstChild)}}catch(e){}`;

function applySavedTheme() {
  try {
    const theme = localStorage.getItem(THEME_KEY);
    if (theme === 'light' || theme === 'dark') {
      document.documentElement.dataset.theme = theme;
      showThemeColor(theme);
    }
  } catch {
    // Storage is blocked: the page follows the system.
  }
}

const subscribe = () => () => {};

/**
 * Applies a theme chosen in the footer before anything is painted, so the page doesn't flash the other one.
 *
 * In the server's HTML this is an inline script, which runs before the first paint. A mouse or item address that
 * doesn't exist gets no server HTML: Next.js sends an empty page and the browser draws the whole layout, and a
 * script React creates in the browser never runs (React logs an error about it in development). There the same
 * code runs from a layout effect instead, which is still before the first paint.
 */
export function ThemeScript() {
  const fromServer = useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );
  useLayoutEffect(applySavedTheme, []);
  return fromServer ? <script dangerouslySetInnerHTML={{ __html: INLINE }} /> : null;
}
