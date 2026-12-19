import clsx from 'clsx';
import React from 'react';

import { Heading } from '@/components/heading';

type PageIconProps = {
  icon: React.ComponentType<React.ComponentPropsWithoutRef<'svg'>>;
};

export function PageIcon({ icon: Icon, small, className }: PageIconProps & { small?: boolean; className?: string }) {
  return (
    <span
      className={clsx(
        'flex shrink-0 items-center justify-center bg-accent text-accent-foreground ring-1 ring-black/5 ring-inset dark:ring-white/10',
        small ? 'size-8 rounded-lg' : 'size-11 rounded-xl sm:size-12',
        className,
      )}
    >
      <Icon className={small ? 'size-5' : 'size-7'} aria-hidden="true" />
    </span>
  );
}

type PageHeaderProps = PageIconProps & {
  title: string;
  description?: React.ReactNode;
};

export function PageHeader({ title, description, icon }: PageHeaderProps) {
  return (
    <header className="mb-5 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 pb-4 sm:mb-6 sm:gap-x-5 sm:pb-5">
      <PageIcon icon={icon} />
      <Heading className="min-w-0">{title}</Heading>
      {description && (
        <p className="col-span-full max-w-[76ch] text-[0.95rem]/6 text-pretty text-(--muted) sm:col-start-2">
          {description}
        </p>
      )}
    </header>
  );
}
