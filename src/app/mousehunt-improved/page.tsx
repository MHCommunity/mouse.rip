import { InstallLinks } from '@/app/extensions/install-links';
import { PageLink } from '@/components/page-link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import React from 'react';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { JsonLd } from '@/components/json-ld';
import { getResourcesByCategory } from '@/lib/site-data';
import { ogCard, pageMetadata } from '@/seo';

import styles from './page.module.css';

const DESCRIPTION =
  'MouseHunt Improved adds catch rates, minlucks, drop rates, and sorted treasure maps to your browser. Turn each feature on or off in settings.';

const USERSCRIPT = 'https://greasyfork.org/en/scripts/465139-mousehunt-improved';

export const metadata = pageMetadata({
  title: 'MouseHunt Improved browser extension',
  description: DESCRIPTION,
  path: '/mousehunt-improved',
  image: ogCard({ title: 'MouseHunt Improved', icon: 'cog', accent: 'pink' }),
});

const features: { title: string; body: string; image: string; alt: string }[] = [
  {
    title: 'Catch rates and minlucks at Camp',
    body: 'Check your odds for each mouse. Open an item to see where it drops and how often.',
    image: 'item-drop-rates',
    alt: 'The Rare Map Dust item popup with a table of drop rates by location and stage.',
  },
  {
    title: 'Sorted treasure maps',
    body: 'Group uncaught mice by location and cheese, then compare attraction rates.',
    image: 'map-highlighting',
    alt: 'A treasure map on the Sorted tab, with mice grouped by cheese and an attraction rate beside each one.',
  },
  {
    title: 'A shorter journal',
    body: 'Collapse gift entries and scan your loot by icon.',
    image: 'journal',
    alt: 'A journal with catches shown as short entries and loot as a list with item icons.',
  },
  {
    title: 'Marketplace price history',
    body: 'See price history and trade volume from Markethunt before you sell.',
    image: 'marketplace',
    alt: 'A Marketplace item with a one-year price history chart, trade volume, and a Quick Sell button.',
  },
  {
    title: 'Simple Travel',
    body: 'Travel from one list, with the Relic Hunter’s location highlighted.',
    image: 'simple-travel',
    alt: 'The Simple Travel tab listing every location in columns.',
  },
  {
    title: 'Location Dashboard',
    body: 'Check your Fort Rox wall, Fiery Warpath wave, and location timers without travelling.',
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

export default function MouseHuntImproved() {
  const extension = getResourcesByCategory('extension').find((item) => item.id === 'mousehunt-improved');
  if (!extension?.install?.length) notFound();
  const { install, url: repository } = extension;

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
            A free browser extension for MouseHunt. Choose what to turn on in Settings → MH Improved.
          </p>
          <div id="install-heading" className={styles.actions}>
            <InstallLinks install={install} />
          </div>
          <p className={styles.fine}>
            On mobile or another browser, install the <PageLink href={USERSCRIPT}>userscript</PageLink> with a
            userscript manager.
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
          <h2 id="smaller-heading">Shortcuts and exports</h2>
          <ul className={styles.tips}>
            <li>
              Press <kbd>?</kbd> to view or edit keyboard shortcuts.
            </li>
            <li>
              Search by abbreviation. Try <strong>ESB</strong> for Empowered SUPER|brie+.
            </li>
            <li>Save a favorite trap setup for each location and arm it in one click.</li>
            <li>
              In the Kingdom menu, open Export Data. Use King’s Crowns in the{' '}
              <PageLink href="/crown-planner">crown planner</PageLink> or Inventory in{' '}
              <PageLink href="/best-setup">Best setup</PageLink>.
            </li>
          </ul>
        </section>

        <section aria-labelledby="questions-heading">
          <h2 id="questions-heading">Help</h2>
          <ul className={styles.tips}>
            <li>
              <PageLink href={`${repository}#readme`}>Full feature list</PageLink> and{' '}
              <PageLink href={`${repository}/wiki/Superseded-Userscripts`}>userscripts you can remove</PageLink>
            </li>
            <li>
              <PageLink href={`${repository}/issues`}>Report a bug or suggest a feature</PageLink> on GitHub
            </li>
            <li>
              Ask on the <PageLink href="https://discord.gg/mousehunt">MouseHunt Community Discord</PageLink>
            </li>
          </ul>
        </section>
      </div>
    </>
  );
}
