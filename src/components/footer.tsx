import { ThemeSwitch } from '@/components/theme-switch';
import React from 'react';

import { Wordmark } from '@/components/field-guide/wordmark';
import { Link } from '@/components/site-link';
import snapshot from '@/data/generated/snapshot.json';

const dataDate = new Date(snapshot.date + 'T00:00:00Z').toLocaleDateString('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

const browse = [
  { href: '/mice', label: 'Mice' },
  { href: '/items', label: 'Items' },
  { href: '/locations', label: 'Locations' },
  { href: '/tools', label: 'Tools' },
  { href: '/guides', label: 'Guides' },
  { href: '/events', label: 'Events' },
  { href: '/minlucks', label: 'Minlucks' },
];

export function Footer() {
  return (
    <footer className="@container mt-16 border-t border-zinc-200 pt-8 text-sm dark:border-zinc-800">
      <div className="grid gap-6 @min-[39rem]:grid-cols-[1fr_2fr]">
        <div className="flex flex-wrap items-center justify-between gap-2 @min-[39rem]:flex-col @min-[39rem]:items-start">
          <Link href="/" aria-label="mouse.rip home" className="@max-[39rem]:[--mark-size:clamp(1.2rem,6vw,1.8rem)]">
            <Wordmark />
          </Link>
          <ThemeSwitch />
        </div>

        <div className="grid gap-4 @min-[18rem]:grid-cols-3">
          <div className="@min-[18rem]:col-span-2">
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Browse</div>
            <ul className="mt-3 grid gap-x-4 gap-y-1 @min-[11rem]:grid-flow-col @min-[11rem]:grid-cols-2 @min-[11rem]:grid-rows-4">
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
                  About and privacy
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-8 border-t border-zinc-100 py-6 text-xs text-zinc-600 dark:border-zinc-800/60 dark:text-zinc-400">
        Game data from{' '}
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
        . Prices from{' '}
        <a
          href="https://markethunt.win"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-zinc-400 underline-offset-2 hover:text-zinc-900 hover:decoration-zinc-600 dark:decoration-zinc-500 dark:hover:text-white dark:hover:decoration-zinc-300"
        >
          Markethunt
        </a>
        . Game data updated <time dateTime={snapshot.date}>{dataDate}</time>. MouseHunt and its artwork belong to
        HitGrab Inc.
      </div>
    </footer>
  );
}
