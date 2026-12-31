import React from 'react';

import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';

/** An item a trap effect names, matched from the sheet's wording. */
export interface TrapEffectItemLink {
  name: string;
  href: string;
  image: string;
}

/** More pictures than this don't fit beside the name in a narrow column, so they go on their own line. */
const INLINE_ITEMS = 3;

/** The trap, base, or charm with its picture; the name links to its page when it's one item. */
export function TrapEffectName({ name, items = [] }: { name: string; items?: TrapEffectItemLink[] }) {
  const single = items.length === 1 ? items[0] : undefined;
  const stacked = items.length > INLINE_ITEMS;
  return (
    <span
      className={`flex ${stacked ? 'flex-col gap-1' : 'items-start gap-2'} text-sm font-semibold text-zinc-900 dark:text-zinc-100`}
    >
      {items.length > 0 && (
        <span className={`flex gap-1 ${stacked ? 'flex-wrap' : 'shrink-0'}`}>
          {items.map((item) => (
            <Link key={item.href} href={item.href} title={item.name} className="shrink-0">
              <GameImage src={item.image} width={24} height={24} className="size-6 object-contain" />
              <span className="sr-only">{item.name}</span>
            </Link>
          ))}
        </span>
      )}
      {single ? (
        <Link href={single.href} className="pt-0.5 hover:text-pink-700 dark:hover:text-pink-300">
          {name}
        </Link>
      ) : (
        <span className="pt-0.5">{name}</span>
      )}
    </span>
  );
}
