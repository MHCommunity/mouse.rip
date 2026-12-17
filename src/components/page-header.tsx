import { GameImage } from '@/components/game-image';
import React from 'react';

import { Heading } from '@/components/heading';
import { formatNumber } from '@/utils';

type PageHeaderProps = {
  title: string;
  description?: React.ReactNode;
  count?: number;
  countLabel?: string;
  image?: string;
};

export function PageHeader({ title, description, count, countLabel = 'items', image }: PageHeaderProps) {
  return (
    <header className="mb-5 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 border-b border-(--line) pb-4 sm:mb-6 sm:gap-x-5 sm:pb-5">
      {image && (
        <GameImage
          src={image}
          width={72}
          height={72}
          loading="eager"
          className={'size-11 rounded-md object-contain sm:size-18' + (description ? ' sm:row-span-2' : '')}
        />
      )}
      <div className={image ? 'min-w-0' : 'col-span-full min-w-0'}>
        <Heading>{title}</Heading>
        {typeof count === 'number' && (
          <p className="mt-1 text-sm font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
            {formatNumber(count)} {countLabel}
          </p>
        )}
      </div>
      {description && (
        <p
          className={
            'col-span-full max-w-[76ch] text-[0.95rem]/6 text-pretty text-(--muted)' + (image ? ' sm:col-start-2' : '')
          }
        >
          {description}
        </p>
      )}
    </header>
  );
}
