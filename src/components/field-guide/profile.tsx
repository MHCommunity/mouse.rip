import type { ReactNode } from 'react';
import { GameImage } from '@/components/game-image';
import { Heading } from '@/components/heading';
import { HEADLINE_PANEL } from '@/components/panel';
import styles from './profile.module.css';

/** Keep the title and stats readable even beside a landscape portrait. */
export function Profile({
  name,
  image,
  itemArt,
  landscape,
  compact,
  summary,
  children,
}: {
  name: string;
  image?: string;
  itemArt?: boolean;
  landscape?: boolean;
  compact?: boolean;
  summary: ReactNode;
  children: ReactNode;
}) {
  return (
    <header data-small-art={compact || undefined} className={`${HEADLINE_PANEL} ${styles.profile}`}>
      <Heading>{name}</Heading>
      {image && (
        <GameImage
          key={image}
          src={image}
          alt={name}
          loading="eager"
          className={styles.portrait}
          data-item-art={itemArt || undefined}
          data-landscape={landscape || undefined}
        />
      )}
      <div className={styles.summary}>{summary}</div>
      {children}
    </header>
  );
}
