'use client';

import { useEffect } from 'react';

/**
 * Shown when the root layout itself fails, which error.tsx can't catch. It replaces the whole document, so it carries
 * its own styles: the site's stylesheet, fonts, and saved theme aren't there. Colours follow the system's light or
 * dark setting.
 */
const STYLES = `
  :root { color-scheme: light dark; }
  body {
    margin: 0;
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 1.5rem;
    background: #fff9f6;
    color: #5c4b43;
    font: 1rem/1.6 system-ui, sans-serif;
  }
  h1 { margin: 0 0 0.5rem; color: #2a1f1b; font-size: 1.55rem; font-weight: 600; line-height: 1.25; }
  p { margin: 0 0 1.5rem; }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1.25rem; }
  button {
    min-height: 2.75rem;
    padding: 0.5rem 1rem;
    border: 0;
    border-radius: 0.5rem;
    background: #ca3b63;
    color: #fff;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  button:hover { background: #ac2d51; }
  a { color: inherit; font-weight: 600; text-underline-offset: 4px; }
  :focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
  @media (prefers-color-scheme: dark) {
    body { background: #1a1412; color: #eae0dc; }
    h1 { color: #fbf6f3; }
    button { background: #f57498; color: #271015; }
    button:hover { background: #ff9bb4; }
  }
`;

export default function GlobalError({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <title>Something went wrong | mouse.rip</title>
        <style>{STYLES}</style>
        <main>
          <h1>Something went wrong</h1>
          <p>mouse.rip couldn’t load this page. Reloading usually fixes it.</p>
          <div className="actions">
            <button type="button" onClick={() => window.location.reload()}>
              Reload the page
            </button>
            {/* A plain link: the app's router may be what failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">Back to home</a>
          </div>
        </main>
      </body>
    </html>
  );
}
