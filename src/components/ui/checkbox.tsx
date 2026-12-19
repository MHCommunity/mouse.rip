'use client';

import type { ComponentProps } from 'react';
import * as Primitive from '@radix-ui/react-checkbox';
import { CheckIcon, MinusIcon } from '@heroicons/react/16/solid';
import { cn } from '@/lib/utils';

export function Checkbox({ className, ...props }: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      data-slot="checkbox"
      className={cn(
        'grid size-5 shrink-0 place-items-center rounded-sm border border-input bg-card text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:bg-primary',
        className,
      )}
      {...props}
    >
      <Primitive.Indicator className="group">
        <CheckIcon aria-hidden className="size-4 group-data-[state=indeterminate]:hidden" />
        <MinusIcon aria-hidden className="hidden size-4 group-data-[state=indeterminate]:block" />
      </Primitive.Indicator>
    </Primitive.Root>
  );
}
