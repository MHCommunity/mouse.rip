'use client';

import clsx from 'clsx';
import React, { useState } from 'react';

type GameImageProps = React.ComponentPropsWithoutRef<'img'> & {
  /** Shown if all sources for the game artwork fail. */
  fallback?: React.ReactNode;
};

function imageSources(src: GameImageProps['src']) {
  if (typeof src !== 'string') return [src];
  const match =
    /^(?:https:\/\/i\.mouse\.rip)?\/images\/(items|mice)\/(?:icons\/)?(large|square|card|thumbnail|trap)(\/[^/]+)\.(?:png|webp)$/.exec(
      src,
    );
  if (!match) return [src];

  const [, kind, size, name] = match;
  const file = name + '.png';
  const root = 'https://i.mouse.rip/images/' + kind + '/';
  // A new mouse may not have its 160px card yet; the full square picture is the same crop.
  if (kind === 'mice')
    return [src, root + (size === 'thumbnail' ? 'large' : size === 'card' ? 'square' : 'thumbnail') + file];

  // A newly added item may reach the game data before its icon has been published.
  return [...new Set([src, root + size + file, root + 'large' + file, root + 'thumbnail' + file])];
}

// A picker can switch items without remounting. Each new source gets a fresh attempt.
export function GameImage(props: GameImageProps) {
  return <Artwork key={typeof props.src === 'string' ? props.src : undefined} {...props} />;
}

function Artwork({ className, alt = '', fallback, src, onError, ...props }: GameImageProps) {
  const [attempt, setAttempt] = useState(0);
  const sources = imageSources(src);
  // Mouse thumbnails have their own square frame. Keep it even when we retry with the large artwork.
  const mouseThumbnail = typeof src === 'string' && /\/images\/mice\/(thumbnail|square|card)\//.test(src);

  if (attempt >= sources.length) {
    if (fallback) return <>{fallback}</>;
    return <span aria-hidden="true" className={clsx('inline-block bg-zinc-200 dark:bg-zinc-700', className)} />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={attempt}
      alt={alt}
      ref={(image) => {
        // A server-rendered image can fail before React attaches the error listener.
        if (image?.complete && !image.naturalWidth && image.currentSrc) {
          setAttempt(attempt + 1);
        }
      }}
      loading="lazy"
      decoding="async"
      {...props}
      src={sources[attempt]}
      className={clsx(className, mouseThumbnail && 'rounded-none!')}
      onError={(event) => {
        setAttempt(attempt + 1);
        if (attempt === sources.length - 1) onError?.(event);
      }}
    />
  );
}
