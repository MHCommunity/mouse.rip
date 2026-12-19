import type { ComponentProps } from 'react';
import { ChevronDownIcon } from '@heroicons/react/16/solid';
import { cn } from '@/lib/utils';
import { fieldClasses } from './input';

export function NativeSelect({ className, ...props }: Omit<ComponentProps<'select'>, 'size' | 'multiple'>) {
  return (
    <span className="relative block min-w-0" data-slot="native-select-wrapper">
      <select
        data-slot="native-select"
        className={cn(fieldClasses, 'appearance-none truncate pr-9', className)}
        {...props}
      />
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  );
}
