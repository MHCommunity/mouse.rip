import React from 'react';

import { toolArt } from '@/components/field-guide/tools';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';

import { itemSlug } from '@/lib/game-data';
import { itemImageUrl } from '@/lib/image-urls';
import { getLocations, getTrapEffects } from '@/lib/site-data';
import { ogCard, pageMetadata } from '@/seo';
import type { TrapEffect } from '@/types';
import { EffectsBrowser, type EffectItem, type EffectLocation, type SharedEffect } from './effects-browser';

export const metadata = pageMetadata({
  title: 'Trap and Base Special Effects',
  description:
    'Look up traps, bases and charms by MouseHunt location. Check where they grant bonus loot, trigger instacatches or change attraction rates.',
  path: '/trap-special-effects',
  image: ogCard({
    title: 'Trap and base special effects',
    icon: 'sparkles',
    accent: 'green',
  }),
});

/** An effect listed under this many locations or more is shown once, in its own section. */
const SHARED_MIN_LOCATIONS = 3;

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export default function TrapSpecialEffectsPage() {
  const locationIdByName = new Map<string, string>();
  for (const region of getLocations()) {
    for (const location of region.locations) {
      locationIdByName.set(location.name.toLowerCase(), location.id.toString());
    }
  }

  // api.mouse.rip matches the sheet's loose names to items.
  const withItems = (effect: TrapEffect) => ({
    ...effect,
    items: effect.items.map((item): EffectItem => ({
      name: item.name,
      href: `/items/${itemSlug(item.type)}`,
      image: itemImageUrl(item.type),
    })),
  });

  const locations: EffectLocation[] = getTrapEffects()
    .filter((entry) => entry.effects.length > 0)
    .map((entry) => {
      const id = locationIdByName.get(entry.location.toLowerCase());
      return {
        key: id ?? slugify(entry.location),
        name: entry.location,
        region: entry.region,
        href: id ? `/locations/${id}` : undefined,
        effects: entry.effects.map(withItems),
      };
    });

  const byEffect = new Map<string, SharedEffect>();
  for (const location of locations) {
    for (const effect of location.effects) {
      const key = `${effect.name}\n${effect.effect}`;
      const shared = byEffect.get(key) ?? { ...effect, key, locations: [] };
      shared.locations.push({ key: location.key, name: location.name, href: location.href });
      byEffect.set(key, shared);
    }
  }
  const shared = [...byEffect.values()]
    .filter((effect) => effect.locations.length >= SHARED_MIN_LOCATIONS)
    .sort((a, b) => b.locations.length - a.locations.length);

  const props = { locations, shared };

  return (
    <div>
      <Breadcrumbs
        items={[
          { name: 'Home', href: '/' },
          { name: 'Tools', href: '/tools' },
          { name: 'Trap and base special effects' },
        ]}
      />
      <PageHeader
        title="Trap and base special effects"
        description="Find where your trap, base or charm grants extra loot, triggers instacatches or changes attraction rates."
        image={toolArt['trap-special-effects']}
      />

      <EffectsBrowser {...props} />
      <footer className="mt-8 text-sm text-(--muted)">
        Adapted from the community{' '}
        <PageLink href="https://docs.google.com/spreadsheets/d/e/2PACX-1vRg_s_It1mDCefWgwc-7Gexr5Hc7lKBztFue9kYZidI76iodSUan3BoGsagLCI1M26U_zG7uVMe9kgK/pubhtml?gid=0&single=true">
          Location Trap Effects
        </PageLink>{' '}
        spreadsheet.
      </footer>
    </div>
  );
}
