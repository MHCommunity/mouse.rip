import { Subheading } from '@/components/heading';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { pageMetadata } from '@/seo';
import { mouseImageUrl } from '@/lib/image-urls';

import React from 'react';

export const metadata = pageMetadata({
  title: 'About mouse.rip',
  description:
    'MouseHunt players share guides, calculators and hunting records on mouse.rip. Look up mice, minlucks, item drops and Marketplace prices.',
  path: '/about',
});

const features: { href: string; name: string; description: string }[] = [
  {
    href: '/mice',
    name: 'Mice',
    description: 'where to hunt each mouse, which cheese attracts it and the luck you need.',
  },
  { href: '/items', name: 'Items', description: 'where items come from, what they do and Marketplace prices.' },
  { href: '/locations', name: 'Locations', description: 'the mice, loot and shop in each hunting area.' },
  { href: '/tools', name: 'Tools', description: 'calculators, map planners and lookups of MHCT hunt records.' },
  {
    href: '/guides',
    name: 'Guides',
    description: 'strategy from other hunters and reference pages on how the game works.',
  },
  { href: '/extensions', name: 'Extensions', description: 'browser add-ons for the game.' },
  { href: '/userscripts', name: 'Userscripts', description: 'small scripts that change the game page.' },
  { href: '/spreadsheets', name: 'Spreadsheets', description: 'sheets for crowns, wisdom, minlucks and trap effects.' },
];

export default async function About() {
  return (
    <div className="max-w-2xl">
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'About' }]} />
      <PageHeader
        title="About mouse.rip"
        image={mouseImageUrl('glazed')}
        description="MouseHunt players share their guides and tools on mouse.rip. Mouse and item pages link to MHWiki and MHCT. For tradable items, you can also check prices on Markethunt."
      />

      <Subheading className="mt-10">What's here</Subheading>

      <ul className="mt-3 list-disc space-y-2 pl-5 text-base/7 text-zinc-700 marker:text-zinc-400 dark:text-zinc-300 dark:marker:text-zinc-600">
        {features.map(({ href, name, description }) => (
          <li key={href}>
            <PageLink href={href} className="font-medium">
              {name}
            </PageLink>
            : {description}
          </li>
        ))}
      </ul>

      <Subheading className="mt-10">Get involved</Subheading>

      <p className="mt-3 text-base/7 text-zinc-700 dark:text-zinc-300">
        Ask a question, suggest a change or share a tool on the{' '}
        <PageLink href="https://discord.gg/mousehunt">MouseHunt Community Discord</PageLink>. The code is on{' '}
        <PageLink href="https://github.com/MHCommunity">GitHub</PageLink>, and pull requests are welcome.
      </p>

      <div className="mt-10 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <Subheading>Disclaimer</Subheading>
        <p className="mt-3 text-sm/6 text-zinc-600 dark:text-zinc-400">
          mouse.rip is a fan-made site created by and for the MouseHunt community. It is not affiliated with, endorsed
          by, or sponsored by HitGrab. All game content and materials belong to{' '}
          <PageLink href="https://hitgrab.com/">HitGrab</PageLink>.
        </p>
      </div>
    </div>
  );
}
