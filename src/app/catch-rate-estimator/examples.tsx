import React from 'react';
import { GameImage } from '@/components/game-image';
import { SectionHeading } from '@/components/section-heading';
import { locationMapImageUrl } from '@/lib/image-urls';
import type { Catalog } from '@/lib/catch-rate/data';
import type { Setup } from '@/lib/catch-rate/engine';
import { applyChanges } from '@/lib/catch-rate/options';
import styles from './setup.module.css';

const examples = [
  {
    location: 'meadow',
    stage: '-',
    cheese: 'cheddar_cheese',
    weapon: 'high_tension_spring_weapon',
    base: 'wooden_base_with_target',
  },
  {
    location: 'fort_rox',
    stage: 'Midnight',
    cheese: 'crescent_cheese',
    weapon: 'dark_magic_mirror_weapon',
    base: 'clockwork_base',
  },
  { location: 'catacombs', stage: '-', cheese: 'radioactive_blue_cheese', weapon: 'acronym_weapon', base: 'rift_base' },
];

export function Examples({
  catalog,
  setup,
  rank,
  onChange,
}: {
  catalog: Catalog;
  setup: Setup;
  rank: boolean;
  onChange: (setup: Setup) => void;
}) {
  function tryExample(next: Setup) {
    onChange(next);
    // On phones the chosen example moves below the form when it becomes a result.
    requestAnimationFrame(() => {
      const results = document.getElementById('results');
      results?.focus({ preventScroll: true });
      if (window.matchMedia('(width < 64rem)').matches) results?.scrollIntoView({ block: 'start' });
    });
  }
  return (
    <div>
      <SectionHeading>{rank ? 'Pick where you’re hunting' : 'Pick a location, weapon, and base'}</SectionHeading>
      <p className="mt-1 text-sm text-(--muted)">
        {rank
          ? 'Try a location and cheese to see the top setups.'
          : 'Try an example setup, then swap any of its parts.'}
      </p>
      <div className={styles.places}>
        {examples.map(({ location, stage, cheese, weapon, base }) => {
          const place = catalog.locations.find((entry) => entry.id === location);
          if (!place) return null;
          const next = applyChanges(
            catalog,
            { ...setup, location, stage, cheese, ...(rank ? {} : { weapon, base }) },
            {},
          );
          return (
            <button type="button" key={location} onClick={() => tryExample(next)}>
              <GameImage
                src={locationMapImageUrl(location.replaceAll('_', '-'))}
                width={280}
                height={144}
                className={styles.map}
              />
              <span>
                <strong>{place.name}</strong>
                <span>
                  {catalog.cheeseName.get(next.cheese)}
                  {stage !== '-' ? ' at ' + stage : ''}
                </span>
                {!rank && (
                  <span>
                    {catalog.weapons.get(weapon)?.name} with {catalog.bases.get(base)?.name}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
