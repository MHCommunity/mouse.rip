'use client';

import clsx from 'clsx';
import React, { useEffect, useRef, useState } from 'react';

import animatedIcons from '@/data/generated/item-animated-icons.json';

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

const ANIMATED_ICONS = new Set<string>(animatedIcons);
/** Below this width an animation is too small to see, and not worth a few hundred kilobytes. */
const ANIMATE_FROM_PX = 40;

/**
 * The moving version of an item icon, for the few items whose animation is too big to be the icon itself
 * (scripts/item-icon.js keeps those as a still picture and saves the animation beside it).
 */
function movingIcon(src: GameImageProps['src']): string | undefined {
  if (typeof src !== 'string') return undefined;
  const match = /^https:\/\/i\.mouse\.rip\/images\/items\/icons\/((?:large|trap)\/[^/]+)\.webp$/.exec(src);
  return match && ANIMATED_ICONS.has(match[1]) ? src.replace('/items/icons/', '/items/icons-animated/') : undefined;
}

// A picker can switch items without remounting. Each new source gets a fresh attempt.
export function GameImage(props: GameImageProps) {
  return <Artwork key={typeof props.src === 'string' ? props.src : undefined} {...props} />;
}

function Artwork({ className, alt = '', fallback, src, onError, onLoad, ...props }: GameImageProps) {
  const [attempt, setAttempt] = useState(0);
  const sources = imageSources(src);

  // The still icon shows first. Once it has, the animation loads out of sight and takes its place when it's ready,
  // so a page never waits on it. Not for small icons, or for anyone who has asked for less motion or less data.
  const [moving, setMoving] = useState<string>();
  const started = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  function loadMoving(image: HTMLImageElement) {
    const animated = attempt === 0 ? movingIcon(src) : undefined;
    if (!animated || started.current || image.clientWidth < ANIMATE_FROM_PX) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    started.current = true;
    const loader = new Image();
    loader.addEventListener('load', () => {
      if (mounted.current) setMoving(animated);
    });
    loader.src = animated;
  }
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
        // And one that loaded before React was listening never fires its load event.
        if (image?.complete && image.naturalWidth) loadMoving(image);
      }}
      loading="lazy"
      decoding="async"
      {...props}
      src={moving ?? sources[attempt]}
      className={clsx(className, mouseThumbnail && 'rounded-none!')}
      onLoad={(event) => {
        onLoad?.(event);
        loadMoving(event.currentTarget);
      }}
      onError={(event) => {
        setAttempt(attempt + 1);
        if (attempt === sources.length - 1) onError?.(event);
      }}
    />
  );
}
