'use client';

import { useState } from 'react';
import { ChevronRightIcon, ChevronLeftIcon, MapPinIcon } from '@heroicons/react/20/solid';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { BaitOdds, type Bait } from '@/components/field-guide/bait-odds';
import { mouseImageUrl } from '@/lib/image-urls';
import { formatNumber } from '@/utils';
import styles from './home.module.css';

type Profile = {
  slug: string;
  name: string;
  points: number;
  gold: number;
  location: string;
  locationId?: string;
  stage: string | null;
  baits: Bait[];
};

export function Spotlight({ mice }: { mice: Profile[] }) {
  const [index, setIndex] = useState(0);

  const mouse = mice[index];
  if (!mouse) return null;
  const href = `/mice/${mouse.slug}`;
  return (
    <section aria-labelledby="spotlight-heading">
      <div className={styles.sectionHead}>
        <h2 id="spotlight-heading">Mouse spotlight</h2>
        {mice.length > 1 && (
          <div className={styles.pager}>
            <button
              type="button"
              aria-label="Previous mouse"
              onClick={() => setIndex((index + mice.length - 1) % mice.length)}
            >
              <ChevronLeftIcon width={18} />
            </button>
            <button type="button" aria-label="Next mouse" onClick={() => setIndex((index + 1) % mice.length)}>
              <ChevronRightIcon width={18} />
            </button>
          </div>
        )}
      </div>
      <article className={styles.profile}>
        <Link href={href} className={styles.portrait}>
          <GameImage key={mouse.slug} src={mouseImageUrl(mouse.slug, 'square')} width={104} height={104} />
          <div>
            <h3 aria-live="polite">
              {mouse.name} <ChevronRightIcon width={18} />
            </h3>
            <p>
              <b>{formatNumber(mouse.gold)}</b> gold
            </p>
            <p>
              <b>{formatNumber(mouse.points)}</b> points
            </p>
          </div>
        </Link>
        <div className={styles.baits}>
          <p>
            <MapPinIcon width={17} />
            {mouse.locationId ? <Link href={`/locations/${mouse.locationId}`}>{mouse.location}</Link> : mouse.location}
            {mouse.stage && ` (${mouse.stage})`}
          </p>
          <BaitOdds baits={mouse.baits} />
        </div>
      </article>
    </section>
  );
}
