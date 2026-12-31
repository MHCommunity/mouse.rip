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

const TAGLINE = 'A browser extension for Chrome and Firefox';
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
    body: 'At Camp, check attraction rate, catch rate, and minluck for each mouse your bait attracts. The last row shows your overall catch rate. Mouse popups list minlucks and loot. Item popups show where the item drops and how often, with links to MHCT and MHWiki.',
    image: 'item-drop-rates',
    alt: 'The Rare Map Dust item popup with a table of drop rates by location and stage.',
  },
  {
    title: 'Sorted treasure maps',
    body: 'Maps get a Sorted tab that groups the remaining mice by location and cheese, with an attraction rate next to each mouse. The invite dialog lets you pick up to 60 hunters at once.',
    image: 'map-highlighting',
    alt: 'A treasure map on the Sorted tab, with mice grouped by cheese and an attraction rate beside each one.',
  },
  {
    title: 'A shorter journal',
    body: 'The extension shortens journal entries, lists loot with item icons, and collapses gift entries by default. It also saves your progress logs and counts down to the next one.',
    image: 'journal',
    alt: 'A journal with catches shown as short entries and loot as a list with item icons.',
  },
  {
    title: 'Marketplace price history',
    body: 'Check prices and trade volume on a Markethunt chart. Choose a time range from one month to all time. Sort items by value or use Quick Sell.',
    image: 'marketplace',
    alt: 'A Marketplace item with a one-year price history chart, trade volume, and a Quick Sell button.',
  },
  {
    title: 'Simple Travel',
    body: 'The Simple Travel tab lists every location on one page, so you can travel without dragging the map around. The Travel menu also lists the other locations in your current region, and the Relic Hunter’s location is highlighted.',
    image: 'simple-travel',
    alt: 'The Simple Travel tab listing every location in columns.',
  },
  {
    title: 'Location Dashboard',
    body: 'The Dashboard menu shows your progress in other locations, such as your wall HP in Fort Rox or your wave in Fiery Warpath, without travelling to them. There are also timers for Forbidden Grove, Balack’s Cove, Seasonal Garden, and Toxic Spill.',
    image: 'dashboard',
    alt: 'The Dashboard menu open at Camp, listing progress in Mousoleum, Toxic Spill, Fort Rox, Fiery Warpath, and more.',
  },
  {
    title: 'Dark mode and customization',
    body: 'Use dark mode throughout the game. Change your shield, horn, and backgrounds, including event backgrounds. Rearrange the top menu or hide the sidebar, ads, and news ticker.',
    image: 'settings',
    alt: 'MouseHunt Improved settings, with choices for page background, camp background, horn, HUD, and shield.',
  },
];

const smaller: { title: string; body: string }[] = [
  { title: 'Gifts', body: 'Accept and return all your gifts in one click, and pick random friends to send to.' },
  { title: 'Favorite setups', body: 'Save a trap setup for a location and arm it in one click.' },
  { title: 'Convertibles', body: 'One, All But One, and All buttons on convertibles in your inventory.' },
  { title: 'Item search', body: 'Search items by abbreviation. ESB finds Empowered SUPER|brie+.' },
  { title: 'Trap selector', body: 'Filters and sorting for your traps, with markers for special effects.' },
  { title: 'Item locking', body: 'Lock items so you can’t use them by mistake, and hide the ones you never arm.' },
  { title: 'Keyboard shortcuts', body: 'Press ? to see the shortcuts and edit them.' },
  { title: 'Data export', body: 'Export mouse stats, inventory, and Marketplace history as CSV or JSON.' },
  { title: 'Rank-up forecaster', body: 'Tracks your wisdom and estimates when you’ll reach your next rank.' },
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
          <p className={styles.tagline}>{TAGLINE}</p>
          <p className={styles.lede}>
            Check catch rates, minlucks, and drop rates in the game. Sort treasure maps, send gifts, and travel in fewer
            clicks. Choose which of the 150+ features to use in settings.
          </p>
          <InstallButtons install={install} />
          <p className={styles.fine}>
            On a phone or another browser? <Out href={USERSCRIPT}>Install the userscript</Out>.
          </p>
        </section>

        <section aria-labelledby="features-heading">
          <h2 id="features-heading">What it adds</h2>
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
          <h2 id="smaller-heading">Smaller features</h2>
          <div className={styles.cards}>
            {smaller.map(({ title, body }) => (
              <div key={title} className={styles.card}>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
          <p className={styles.more}>
            It also cleans up the inventory and shops, shows tournament rankings, adds mini profiles for friends and a
            Lucky Golden Shield timer, and fixes some small bugs in the game. The{' '}
            <Out href={`${REPOSITORY}#readme`}>README on GitHub</Out> has the full list.
          </p>
        </section>

        <section aria-labelledby="questions-heading">
          <h2 id="questions-heading">Questions</h2>
          <div className={styles.questions}>
            <details>
              <summary>Is it free?</summary>
              <p className={styles.answer}>
                Yes. It’s open source under the MIT License, and the code is on <Out href={REPOSITORY}>GitHub</Out>.
              </p>
            </details>
            <details>
              <summary>Can I turn features off?</summary>
              <p className={styles.answer}>
                Yes. Open the MH Improved tab in the game’s settings. Search for a feature by name and switch it off.
              </p>
            </details>
            <details>
              <summary>Does it work on my phone?</summary>
              <p className={styles.answer}>
                The extension is for Chrome and Firefox. On a phone, or in a browser the extension doesn’t support,
                install the <Out href={USERSCRIPT}>userscript from Greasy Fork</Out> with a userscript manager.
              </p>
            </details>
            <details>
              <summary>I already use userscripts. Do I need to remove them?</summary>
              <p className={styles.answer}>
                You can remove scripts that MouseHunt Improved already includes. Check the{' '}
                <Out href={`${REPOSITORY}/wiki/Superseded-Userscripts`}>Superseded Userscripts</Out> wiki page.
              </p>
            </details>
            <details>
              <summary>Can I use its exports on mouse.rip?</summary>
              <p className={styles.answer}>
                Yes. Paste its King’s Crowns export into the <Link href="/crown-planner">crown planner</Link>.{' '}
                <Link href="/best-setup">Best setup</Link> and the <Link href="/upgrade-planner">upgrade planner</Link>{' '}
                read its Inventory export.
              </p>
            </details>
            <details>
              <summary>Where do I ask for help or a new feature?</summary>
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
