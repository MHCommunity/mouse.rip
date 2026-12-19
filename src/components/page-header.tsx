import clsx from 'clsx';
import React from 'react';

import { Heading } from '@/components/heading';
import { formatNumber } from '@/utils';

const iconColors = {
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  cyan: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  green: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
  orange: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
  pink: 'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300',
  purple: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  sky: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-950 dark:text-slate-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
};

type PageIconProps = {
  icon: React.ComponentType<React.ComponentPropsWithoutRef<'svg'>>;
  iconColor: keyof typeof iconColors;
};

export function PageIcon({
  icon: Icon,
  iconColor,
  small,
  className,
}: PageIconProps & { small?: boolean; className?: string }) {
  return (
    <span
      className={clsx(
        'flex shrink-0 items-center justify-center ring-1 ring-black/5 ring-inset dark:ring-white/10',
        small ? 'size-8 rounded-lg' : 'size-11 rounded-xl sm:size-12',
        iconColors[iconColor],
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
  count?: number;
  countLabel?: string;
};

export function PageHeader({ title, description, count, countLabel = 'items', icon, iconColor }: PageHeaderProps) {
  return (
    <header className="mb-5 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 border-b border-(--line) pb-4 sm:mb-6 sm:gap-x-5 sm:pb-5">
      <PageIcon icon={icon} iconColor={iconColor} />
      <div className="min-w-0">
        <Heading>{title}</Heading>
        {typeof count === 'number' && (
          <p className="mt-1 text-sm font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
            {formatNumber(count)} {countLabel}
          </p>
        )}
      </div>
      {description && (
        <p className="col-span-full max-w-[76ch] text-[0.95rem]/6 text-pretty text-(--muted) sm:col-start-2">
          {description}
        </p>
      )}
    </header>
  );
}
