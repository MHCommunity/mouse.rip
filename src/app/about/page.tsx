import { Subheading } from '@/components/heading';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { pageIcons } from '@/components/page-icons';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { pageMetadata } from '@/seo';

import React from 'react';

export const metadata = pageMetadata({
  title: 'About',
  description:
    'MouseHunt players share guides, calculators, and hunting records on mouse.rip. Look up mice, minlucks, item drops, and Marketplace prices.',
  path: '/about',
});

export default async function About() {
  return (
    <div className="max-w-2xl">
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'About' }]} />
      <PageHeader title="About mouse.rip" {...pageIcons['/about']} />

      <p className="mt-3 text-base/7 text-zinc-700 dark:text-zinc-300">
        MouseHunt players maintain this site. Our <PageLink href="/tools">tools</PageLink> use hunt records from MHCT
        and MH-Tools, and Marketplace prices from Markethunt. See <PageLink href="/agents">Data and agents</PageLink>{' '}
        for the API and Markdown pages.
      </p>

      <Subheading className="mt-10" id="privacy">
        What your browser saves
      </Subheading>
      <p className="mt-3 text-base/7 text-zinc-700 dark:text-zinc-300">
        Your browser saves recent pages, trap setups, imported gear, and preferences on this device. Clearing site data
        removes them. Calculator links can include your setup and inputs.
      </p>

      <Subheading className="mt-10">Get involved</Subheading>

      <p className="mt-3 text-base/7 text-zinc-700 dark:text-zinc-300">
        Share a tool or ask a question on the{' '}
        <PageLink href="https://discord.gg/mousehunt">MouseHunt Community Discord</PageLink>. Contribute on{' '}
        <PageLink href="https://github.com/MHCommunity">GitHub</PageLink>.
      </p>

      <div className="mt-10 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <p className="mt-3 text-sm/6 text-zinc-600 dark:text-zinc-400">
          mouse.rip is an independent fan site. Game content belongs to{' '}
          <PageLink href="https://hitgrab.com/">HitGrab</PageLink>, which doesn’t sponsor or endorse mouse.rip.
        </p>
      </div>
    </div>
  );
}
