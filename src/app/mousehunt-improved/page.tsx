import { buttonVariants } from '@/components/ui/button';
import { ArrowUpRightIcon } from '@heroicons/react/20/solid';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { JsonLd } from '@/components/json-ld';
import { Link } from '@/components/site-link';
import { getResourcesByCategory } from '@/lib/site-data';
import { ogCard, pageMetadata } from '@/seo';

import styles from './page.module.css';

const DESCRIPTION =
  'MouseHunt Improved adds catch rates, minlucks, drop rates, and sorted treasure maps to your browser. Turn each feature on or off in settings.';

const USERSCRIPT = 'https://greasyfork.org/en/scripts/465139-mousehunt-improved';
const REPOSITORY = 'https://github.com/MHCommunity/mousehunt-improved';

export const metadata = pageMetadata({
  title: 'MouseHunt Improved browser extension',
  description: DESCRIPTION,
  path: '/mousehunt-improved',
  image: ogCard({ title: 'MouseHunt Improved', icon: 'cog', accent: 'pink' }),
});

const features: { title: string; body: string; image: string; alt: string }[] = [
  {
    title: 'Catch rates and minlucks at Camp',
    body: 'Check attraction, catch rate, and minluck by mouse, plus your overall catch rate. Mouse popups list minlucks and loot. Item popups show drop rates by location and link to MHCT and MHWiki.',
    image: 'item-drop-rates',
    alt: 'The Rare Map Dust item popup with a table of drop rates by location and stage.',
  },
  {
    title: 'Sorted treasure maps',
    body: 'The Sorted tab groups uncaught mice by location and cheese and shows attraction rates. Invite up to 60 hunters at once.',
    image: 'map-highlighting',
    alt: 'A treasure map on the Sorted tab, with mice grouped by cheese and an attraction rate beside each one.',
  },
  {
    title: 'A shorter journal',
    body: 'Scan loot icons and collapsed gift entries. The journal saves your progress logs and counts down to the next one.',
    image: 'journal',
    alt: 'A journal with catches shown as short entries and loot as a list with item icons.',
  },
  {
    title: 'Marketplace price history',
    body: 'Chart prices and trade volume with Markethunt, from one month to all time. Sort by value or use Quick Sell.',
    image: 'marketplace',
    alt: 'A Marketplace item with a one-year price history chart, trade volume, and a Quick Sell button.',
  },
  {
    title: 'Simple Travel',
    body: 'Visit any location from one list. The Travel menu highlights the Relic Hunter and lists nearby areas in your region.',
    image: 'simple-travel',
    alt: 'The Simple Travel tab listing every location in columns.',
  },
  {
    title: 'Location Dashboard',
    body: 'Check your Fort Rox wall or Fiery Warpath wave without travelling. Track timers for Forbidden Grove, Balack’s Cove, Seasonal Garden, and Toxic Spill.',
    image: 'dashboard',
    alt: 'The Dashboard menu open at Camp, listing progress in Mousoleum, Toxic Spill, Fort Rox, Fiery Warpath, and more.',
  },
  {
    title: 'Dark mode and customization',
    body: 'Change your shield, horn, and backgrounds. Rearrange the menu or hide the sidebar, ads, and news ticker.',
    image: 'settings',
    alt: 'MouseHunt Improved settings, with choices for page background, camp background, horn, HUD, and shield.',
  },
];

const smaller: { title: string; body: string }[] = [
  { title: 'Gifts', body: 'Accept and return gifts in bulk or send them to random friends.' },
  { title: 'Favorite setups', body: 'Save a trap setup for a location and arm it in one click.' },
  { title: 'Convertibles', body: 'One, All But One, and All buttons on convertibles in your inventory.' },
  { title: 'Item search', body: 'Search items by abbreviation. ESB finds Empowered SUPER|brie+.' },
  { title: 'Trap selector', body: 'Filters and sorting for your traps, with markers for special effects.' },
  { title: 'Item locking', body: 'Lock items so you can’t use them by mistake, and hide the ones you never arm.' },
  { title: 'Keyboard shortcuts', body: 'Press ? to see the shortcuts and edit them.' },
  { title: 'Data export', body: 'Export mouse stats, inventory, and Marketplace history as CSV or JSON.' },
  { title: 'Rank-up forecaster', body: 'Estimate your next rank date from your wisdom gains.' },
];

function Out({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function InstallButtons({ install }: { install: { browser: string; url: string }[] }) {
  return (
    <div className={styles.actions}>
      {install.map(({ browser, url }, index) => (
        <Out key={browser} href={url} className={buttonVariants({ variant: index === 0 ? 'default' : 'outline' })}>
          Add to {browser}
          <ArrowUpRightIcon aria-hidden="true" />
        </Out>
      ))}
    </div>
  );
}

export default function MouseHuntImproved() {
  const extension = getResourcesByCategory('extension').find((item) => item.id === 'mousehunt-improved');
  if (!extension?.install?.length) notFound();
  const { install } = extension;

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'MouseHunt Improved',
          description: DESCRIPTION,
          applicationCategory: 'BrowserApplication',
          operatingSystem: 'Chrome, Firefox',
          url: 'https://mouse.rip/mousehunt-improved',
          downloadUrl: install.map(({ url }) => url),
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        }}
      />
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: 'Extensions', href: '/extensions' },
          { name: 'MouseHunt Improved' },
        ]}
      />

      <div className={styles.page}>
        <section className={styles.hero}>
          <h1>MouseHunt Improved</h1>
          <p className={styles.lede}>
            See catch rates, minlucks, and drops at Camp. Choose which features to turn on in the game’s settings.
          </p>
          <InstallButtons install={install} />
          <p className={styles.fine}>
            On a phone or another browser? <Out href={USERSCRIPT}>Install the userscript</Out>.
          </p>
        </section>

        <section aria-labelledby="features-heading">
          <h2 id="features-heading">Features</h2>
          <div className={styles.features}>
            {features.map(({ title, body, image, alt }) => (
              <article key={title} className={styles.feature}>
                <div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
                <Image
                  src={`/images/mousehunt-improved/${image}.webp`}
                  width={1280}
                  height={800}
                  sizes="(min-width: 60rem) 38rem, 88vw"
                  alt={alt}
                  className={styles.shot}
                />
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="smaller-heading">
          <h2 id="smaller-heading">Shortcuts and settings</h2>
          <div className={styles.cards}>
            {smaller.map(({ title, body }) => (
              <div key={title} className={styles.card}>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
          <p className={styles.more}>
            <Out href={`${REPOSITORY}#readme`}>Full feature list on GitHub</Out>
          </p>
        </section>

        <section aria-labelledby="questions-heading">
          <h2 id="questions-heading">Questions</h2>
          <div className={styles.questions}>
            <details>
              <summary>Is it free?</summary>
              <p className={styles.answer}>
                Yes. The MIT-licensed code is on <Out href={REPOSITORY}>GitHub</Out>.
              </p>
            </details>
            <details>
              <summary>Can I turn features off?</summary>
              <p className={styles.answer}>Yes. In Settings, open MH Improved, find the feature, and switch it off.</p>
            </details>
            <details>
              <summary>Does it work on my phone?</summary>
              <p className={styles.answer}>
                On a phone, install the <Out href={USERSCRIPT}>userscript from Greasy Fork</Out> with a userscript
                manager.
              </p>
            </details>
            <details>
              <summary>Which userscripts can I remove?</summary>
              <p className={styles.answer}>
                Check the <Out href={`${REPOSITORY}/wiki/Superseded-Userscripts`}>Superseded Userscripts</Out> wiki
                page.
              </p>
            </details>
            <details>
              <summary>Can I use its exports on mouse.rip?</summary>
              <p className={styles.answer}>
                Paste your King’s Crowns export into the <Link href="/crown-planner">crown planner</Link>.{' '}
                <Link href="/best-setup">Best setup</Link> reads its Inventory export.
              </p>
            </details>
            <details>
              <summary>Where can I get help or suggest a feature?</summary>
              <p className={styles.answer}>
                Open an issue on <Out href={`${REPOSITORY}/issues`}>GitHub</Out>, or ask on the{' '}
                <Out href="https://discord.gg/mousehunt">MouseHunt Community Discord</Out>.
              </p>
            </details>
          </div>
        </section>

        <section className={styles.closing} aria-labelledby="install-heading">
          <h2 id="install-heading">Install MouseHunt Improved</h2>
          <InstallButtons install={install} />
        </section>
      </div>
    </>
  );
}
