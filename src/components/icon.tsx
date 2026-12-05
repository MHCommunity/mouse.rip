import React, { type ComponentPropsWithoutRef } from 'react';

import type { IconName } from '@/components/icon-sprite';

/**
 * One of the icons on every page, drawn from the shared /icons.svg. Written out in full, the site's icons were
 * 14 KB of every page's HTML; the sprite is fetched once and cached. Its address carries the build ID, which
 * changes with any code change, so a new deploy's icons are fetched straight away.
 */
export function Icon({ name, ...props }: { name: IconName } & ComponentPropsWithoutRef<'svg'>) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" data-slot="icon" {...props}>
      <use href={`/icons.svg?v=${process.env.ICONS_VERSION}#${name}`} />
    </svg>
  );
}
