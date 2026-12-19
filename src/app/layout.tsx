import { THEME_KEY } from '@/lib/theme';
import React, { type ReactNode } from 'react';

import { ApplicationLayout } from './application-layout';

import './styles.css';

import type { Metadata, Viewport } from 'next';
import { scriptJson } from '@/components/json-ld';

const SITE_DESCRIPTION =
  'Look up MouseHunt minlucks, drops, and item prices. Compare traps and bait, check location timers, and find guides from other hunters.';

export const metadata: Metadata = {
  metadataBase: new URL('https://mouse.rip'),
  title: {
    template: '%s | mouse.rip',
    default: 'MouseHunt Resources & Tools | mouse.rip',
  },
  description: SITE_DESCRIPTION,
  applicationName: 'mouse.rip',
  keywords: [
    'MouseHunt',
    'MouseHunt guides',
    'MouseHunt tools',
    'MouseHunt calculators',
    'MouseHunt extensions',
    'MouseHunt userscripts',
    'MouseHunt spreadsheets',
  ],
  openGraph: {
    type: 'website',
    siteName: 'mouse.rip',
    title: 'MouseHunt Resources & Tools | mouse.rip',
    description: SITE_DESCRIPTION,
    url: 'https://mouse.rip',
    locale: 'en_US',
    images: [{ url: '/og', width: 1200, height: 630, alt: 'mouse.rip: MouseHunt guides, tools, and resources' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MouseHunt Resources & Tools | mouse.rip',
    description: SITE_DESCRIPTION,
    images: ['/og'],
  },
  icons: {
    icon: [
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fcf6e9' },
    { media: '(prefers-color-scheme: dark)', color: '#1c1722' },
  ],
};

interface RootLayoutProps {
  children: ReactNode;
}

export default async function RootLayout({ children }: RootLayoutProps) {
  let app = <ApplicationLayout>{children}</ApplicationLayout>;
  if (process.env.NODE_ENV === 'development') {
    const { DirectoryPreview } = await import('./style-guide/components/directory-preview');
    const { readTokens } = await import('./style-guide/tokens');
    app = <DirectoryPreview css={readTokens().wild.css}>{children}</DirectoryPreview>;
  }
  return (
    <html
      lang="en"
      // Lets Next keep smooth scrolling for in-page links while jumping instantly between pages.
      data-scroll-behavior="smooth"
      className="scroll-smooth bg-white text-zinc-950 antialiased transition-colors duration-300 dark:bg-zinc-900 dark:text-zinc-50"
      // The script below sets data-theme before React starts, which the server's HTML doesn't have.
      suppressHydrationWarning
    >
      <head>
        {/* Applies a theme chosen in the footer before anything is painted, so the page doesn't flash the other one. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
      </head>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-pink-700 focus:shadow-lg focus:ring-2 focus:ring-pink-500 focus:outline-hidden dark:focus:bg-zinc-900 dark:focus:text-pink-300"
        >
          Skip to content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: scriptJson({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'mouse.rip',
              url: 'https://mouse.rip',
              description: SITE_DESCRIPTION,
              publisher: {
                '@type': 'Organization',
                name: 'mouse.rip',
                url: 'https://mouse.rip',
                sameAs: ['https://discord.gg/mousehunt', 'https://github.com/MHCommunity'],
              },
            }),
          }}
        />
        {app}
      </body>
    </html>
  );
}
