import { AgentTools } from '@/components/agent-tools';
import { THEME_KEY, THEME_COLORS } from '@/lib/theme';
import theme from '@/components/field-guide/theme.module.css';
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
  other: {
    'agent:instructions': 'Search guides, tools and game records by name or abbreviation.',
    'agent:endpoint': 'https://mouse.rip/.well-known/search?q={query}',
    'agent:method': 'GET',
    'agent:documentation': 'https://mouse.rip/.well-known/agent-skills/mousehunt/SKILL.md',
  },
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
      { url: '/images/logo-72.png', sizes: '72x72', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLORS.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLORS.dark },
  ],
};

interface RootLayoutProps {
  children: ReactNode;
}

export default async function RootLayout({ children }: RootLayoutProps) {
  let app = <ApplicationLayout>{children}</ApplicationLayout>;
  if (process.env.NODE_ENV === 'development') {
    const { DirectoryPreview } = await import('./style-guide/components/directory-preview');
    app = <DirectoryPreview>{children}</DirectoryPreview>;
  }
  return (
    <html
      lang="en"
      // Lets Next keep smooth scrolling for in-page links while jumping instantly between pages.
      data-scroll-behavior="smooth"
      className={`scroll-smooth antialiased ${theme.theme}`}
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
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-(--radius-control) focus:bg-popover focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-foreground focus:shadow-(--overlay-shadow) focus:ring-2 focus:ring-ring focus:outline-hidden"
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
        <AgentTools />
        {app}
      </body>
    </html>
  );
}
