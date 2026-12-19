'use client';

import type { ComponentProps } from 'react';
import { Command as Primitive } from 'cmdk';
import { MagnifyingGlassIcon } from '@heroicons/react/20/solid';
import { cn } from '@/lib/utils';

export function Command({ className, ...props }: ComponentProps<typeof Primitive>) {
  return (
    <Primitive
      data-slot="command"
      className={cn('flex min-w-0 flex-col bg-popover text-popover-foreground', className)}
      {...props}
    />
  );
}

export function CommandInput({ className, ...props }: ComponentProps<typeof Primitive.Input>) {
  return (
    <div className="flex items-center gap-2 border-b border-border px-3 focus-within:border-ring">
      <MagnifyingGlassIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <Primitive.Input
        data-slot="command-input"
        className={cn('h-11 min-w-0 flex-1 text-base outline-hidden placeholder:text-muted-foreground', className)}
        {...props}
      />
    </div>
  );
}

export function CommandList({ className, ...props }: ComponentProps<typeof Primitive.List>) {
  return (
    <Primitive.List data-slot="command-list" className={cn('max-h-64 overflow-y-auto p-1', className)} {...props} />
  );
}
export function CommandEmpty({ className, ...props }: ComponentProps<typeof Primitive.Empty>) {
  return (
    <Primitive.Empty
      data-slot="command-empty"
      className={cn('p-3 text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}
export function CommandItem({ className, ...props }: ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item
      data-slot="command-item"
      className={cn(
        'flex min-h-11 cursor-default items-center gap-2 rounded-sm p-2 text-sm data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground data-[selected=true]:outline-2 data-[selected=true]:-outline-offset-2 data-[selected=true]:outline-ring',
        className,
      )}
      {...props}
    />
  );
}
