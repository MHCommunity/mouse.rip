'use client';

import type { ComponentProps } from 'react';
import * as Primitive from '@radix-ui/react-popover';
import { cn } from '@/lib/utils';

export const Popover = Primitive.Root;
export const PopoverTrigger = Primitive.Trigger;

export function PopoverContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        data-slot="popover-content"
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className={cn(
          'z-50 max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-1.5rem)] overflow-auto rounded-(--radius-panel) border border-border bg-popover p-4 text-popover-foreground shadow-(--overlay-shadow)',
          className,
        )}
        {...props}
      />
    </Primitive.Portal>
  );
}
