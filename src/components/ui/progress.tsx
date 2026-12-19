'use client';

import type { ComponentProps } from 'react';
import * as Primitive from '@radix-ui/react-progress';
import { cn } from '@/lib/utils';

export function Progress({ className, value, max = 100, ...props }: ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      data-slot="progress"
      value={value}
      max={max}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-muted', className)}
      {...props}
    >
      <Primitive.Indicator
        className="h-full bg-primary motion-safe:transition-transform"
        style={{ transform: `translateX(-${100 - ((value ?? 0) / max) * 100}%)` }}
      />
    </Primitive.Root>
  );
}
