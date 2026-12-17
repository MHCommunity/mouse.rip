import { Subheading } from '@/components/heading';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { pageMetadata } from '@/seo';

import React from 'react';

export const metadata = pageMetadata({
  title: 'About mouse.rip',
  description:
    'MouseHunt players share guides, calculators and hunting records on mouse.rip. Look up mice, minlucks, item drops and Marketplace prices.',
  path: '/about',
});

const features: { href: string; name: string; description: string }[] = [
  { href: '/guides', name: 'Guides', description: 'hunting strategies, game mechanics and crafting recipes.' },
  {
    href: '/mice',
    name: 'Mice',
    description: 'where to hunt each mouse, which cheese attracts it and how much luck you need.',
  },
  { href: '/items', name: 'Items', description: 'where items drop, plus Marketplace prices for tradable items.' },
  {
    href: '/minlucks',
    name: 'Minlucks',
    description: 'the luck needed to catch an attracted mouse every time, by power type.',
  },
  {
    href: '/essence-calculator',
    name: 'Essence calculator',
    description: 'how many higher-tier essences you can craft.',
  },
  {
    href: '/queso-pump-calculator',
    name: 'Queso pump calculator',
    description: 'the fastest cheese for collecting Nachore.',
  },
  {
    href: '/moussu-picchu-calculator',
    name: 'Moussu Picchu calculator',
    description: 'how many hunts and how much cheese you need for a Dragon Scale run.',
  },
  {
    href: '/floating-islands-calculator',
    name: 'Floating Islands calculator',
    description: 'hunts to reach the Warden or Paragon and expected loot from your board.',
  },
  {
    href: '/bristle-woods-sand-calculator',
    name: 'Bristle Woods Rift sand calculator',
    description: 'how much Time Sand to bring into the Acolyte Chamber.',
  },
  {
    href: '/fort-rox-calculator',
    name: 'Fort Rox calculator',
    description: 'how long your wall will hold and how many nights your next upgrades will take.',
  },
  {
    href: '/furoma-rift-calculator',
    name: 'Furoma Rift calculator',
    description: 'how long a Pagoda cycle takes, how many Battery Fragments you collect, and your Enerchi balance.',
  },
  { href: '/valour-rift-floors', name: 'Valour Rift floors', description: 'which floor types come next.' },
  {
    href: '/catch-rate-estimator',
    name: 'Catch rate estimator',
    description: 'your chance of attracting and catching each mouse.',
  },
  {
    href: '/best-setup',
    name: 'Best setup',
    description: 'trap combinations ranked by catches, gold or points.',
  },
  {
    href: '/map-planner',
    name: 'Treasure map planner',
    description: 'where to hunt for the most mice on your map.',
  },
  {
    href: '/rank-up-calculator',
    name: 'Rank-up calculator',
    description: 'how much wisdom you need to reach your target rank.',
  },
  { href: '/relic-hunter', name: 'Relic Hunter', description: 'her last reported location and a riddle lookup.' },
  { href: '/titles', name: 'Titles and ranks', description: 'what each title unlocks and the wisdom it takes.' },
  {
    href: '/trap-special-effects',
    name: 'Trap and base special effects',
    description: 'which bonuses apply where you hunt.',
  },
  { href: '/tools', name: 'Tools', description: 'calculators, hunt records and map planners.' },
  { href: '/extensions', name: 'Extensions', description: 'browser add-ons for the game.' },
  { href: '/userscripts', name: 'Userscripts', description: 'small scripts that tweak the game page.' },
  {
    href: '/spreadsheets',
    name: 'Spreadsheets',
    description: 'crown trackers and sheets for wisdom, minluck and trap effects.',
  },
];

export default async function About() {
  return (
    <div className="max-w-2xl">
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'About' }]} />
      <PageHeader
        title="About mouse.rip"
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
