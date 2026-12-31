import { ArrowUpRightIcon } from '@heroicons/react/16/solid';
import React from 'react';

import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';

export function ToolCard({
  href,
  title,
  description,
  image,
  imageLabel,
  icon,
  external,
  headingLevel = 3,
}: {
  href: string;
  title: string;
  description?: string;
  image?: string;
  /** Keep details from the artwork available when the card is too narrow to show it. */
  imageLabel?: string;
  icon?: React.ReactNode;
  /** Where an off-site link goes. */
  external?: string;
  headingLevel?: 2 | 3 | 4;
}) {
  const Title = `h${headingLevel}` as const;
  // group: the title's group-hover colour keys off it. The rest of the card's styles are in styles.css.
  const className = 'group tool-card';
  const body = (
    <>
      {icon ??
        (image && (
          <GameImage src={image} width={52} height={52} className="size-13 shrink-0 rounded-md object-contain" />
        ))}
      <span className="min-w-0 flex-1">
        <Title className="group-hover:text-(--plum)">{title}</Title>
        {description && <span className="mt-1 block text-sm/5 text-pretty text-(--muted)">{description}</span>}
        {imageLabel && (
          <span className="sr-only text-sm/5 text-(--muted) @max-[14rem]:not-sr-only @max-[14rem]:mt-1 @max-[14rem]:block">
            {imageLabel}
          </span>
        )}
        {external && (
          <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-(--muted)">
            {external}
            <ArrowUpRightIcon className="size-3" aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </span>
        )}
      </span>
    </>
  );
  // Another site opens in a new tab, outside the app's router.
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {body}
    </a>
  ) : (
    <Link href={href} className={className}>
      {body}
    </Link>
  );
}
