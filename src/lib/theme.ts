/**
 * Where the footer's theme choice is kept: "light" or "dark", or nothing to follow the system. Read by
 * src/components/theme-script.tsx before the first paint, and written by src/components/theme-switch.tsx.
 */
export const THEME_KEY = 'mouse.rip:theme';

// Kept in sync with --paper in src/components/field-guide/tokens.module.css. tests/style-guide.test.ts checks it.
export const THEME_COLORS = { light: '#fff9f6', dark: '#1a1412' } as const;
