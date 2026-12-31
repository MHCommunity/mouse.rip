import { ArrowUpRightIcon } from '@heroicons/react/20/solid';
import React from 'react';
import { buttonVariants } from '@/components/ui/button';
import type { Resource } from '@/types';

export function OutLink({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className + ' max-w-full wrap-anywhere'}>
      {children}
      <ArrowUpRightIcon className="size-4" aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function InstallLinks({ install }: Pick<Resource, 'install'>) {
  return install?.map(({ browser, url }, index) => (
    <OutLink key={browser} href={url} className={buttonVariants({ variant: index === 0 ? 'default' : 'outline' })}>
      Add to {browser}
    </OutLink>
  ));
}
