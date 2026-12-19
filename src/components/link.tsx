'use client';

// Client-only: Headless UI's DataInteractive passes props to its child, which it
// can't do across the server/client boundary (prerendering fails with
// "Passing props on Fragment").
import * as Headless from '@headlessui/react';
import React, { forwardRef } from 'react';
import NextLink, { type LinkProps } from 'next/link';

export const Link = forwardRef(function Link(
  // No prefetching on sight; see site-link.tsx.
  { prefetch = false, ...props }: LinkProps & React.ComponentPropsWithoutRef<'a'>,
  ref: React.ForwardedRef<HTMLAnchorElement>,
) {
  return (
    <Headless.DataInteractive>
      <NextLink prefetch={prefetch} {...props} ref={ref} />
    </Headless.DataInteractive>
  );
});
