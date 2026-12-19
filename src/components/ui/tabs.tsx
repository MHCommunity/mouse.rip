'use client';

import type { ComponentProps } from 'react';
import * as Primitive from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

export function Tabs({ className, ...props }: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root data-slot="tabs" className={cn('grid min-w-0 gap-4', className)} {...props} />;
}
export function TabsList({ className, ...props }: ComponentProps<typeof Primitive.List>) {
  return (
    <Primitive.List data-slot="tabs-list" className={cn('flex gap-3 border-b border-border', className)} {...props} />
  );
}
export function TabsTrigger({ className, ...props }: ComponentProps<typeof Primitive.Trigger>) {
  return (
    <Primitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        'min-h-11 border-b-2 border-transparent px-1 text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-ring data-[state=active]:border-ring data-[state=active]:text-accent-foreground',
        className,
      )}
      {...props}
    />
  );
}
export function TabsContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Content
      data-slot="tabs-content"
      className={cn('min-w-0 focus-visible:outline-ring', className)}
      {...props}
    />
  );
}
