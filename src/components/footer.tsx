import React from 'react';

import { Wordmark } from '@/components/field-guide/wordmark';
import { Link } from '@/components/site-link';
import { DisplaySettings } from '@/components/display-settings';

const browse = [
  { href: '/mice', label: 'Mice' },
  { href: '/items', label: 'Items' },
  { href: '/locations', label: 'Locations' },
  { href: '/tools', label: 'Tools' },
  { href: '/guides', label: 'Guides' },
  { href: '/minlucks', label: 'Minlucks' },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-zinc-200 pt-8 text-sm dark:border-zinc-800">
      <div className="flex flex-col gap-8 sm:flex-row sm:justify-between">
        <div className="max-w-sm">
          <Link href="/" aria-label="mouse.rip home">
            <Wordmark />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-8">
          <div>
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Browse</div>
            <ul className="mt-3 space-y-1">
              {browse.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-block py-0.5 text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Community</div>
            <ul className="mt-3 space-y-1">
              <li>
                <a
                  href="https://github.com/MHCommunity"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block py-0.5 text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                >
                  GitHub
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
              <li>
                <a
                  href="https://discord.gg/mousehunt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block py-0.5 text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                >
                  Discord
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
              <li>
                <Link
                  href="/about"
                  className="inline-block py-0.5 text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                >
                  About
                </Link>
              </li>
              <li>
                <DisplaySettings />
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-8 border-t border-zinc-100 py-6 text-xs text-zinc-600 dark:border-zinc-800/60 dark:text-zinc-400">
        Mouse, item, and catch data from{' '}
        <a
          href="https://mhct.win"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-zinc-400 underline-offset-2 hover:text-zinc-900 hover:decoration-zinc-600 dark:decoration-zinc-500 dark:hover:text-white dark:hover:decoration-zinc-300"
        >
          MHCT
        </a>{' '}
        and{' '}
        <a
          href="https://tsitu.github.io/MH-Tools/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-zinc-400 underline-offset-2 hover:text-zinc-900 hover:decoration-zinc-600 dark:decoration-zinc-500 dark:hover:text-white dark:hover:decoration-zinc-300"
        >
          MH-Tools
        </a>
        . Marketplace prices from{' '}
        <a
          href="https://markethunt.win"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-zinc-400 underline-offset-2 hover:text-zinc-900 hover:decoration-zinc-600 dark:decoration-zinc-500 dark:hover:text-white dark:hover:decoration-zinc-300"
        >
          Markethunt
        </a>
        . MouseHunt and its artwork belong to HitGrab Inc.
      </div>
    </footer>
  );
}
