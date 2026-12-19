'use client';

import type { ComponentProps } from 'react';
import * as Primitive from '@radix-ui/react-dialog';
import { XMarkIcon } from '@heroicons/react/20/solid';
import { cn } from '@/lib/utils';

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

export function DialogContent({ className, children, ...props }: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="fixed inset-0 z-50 bg-(--overlay-scrim)" />
      <Primitive.Content
        data-slot="dialog-content"
        className={cn(
          'fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-1/2 gap-4 overflow-y-auto rounded-(--radius-panel) border border-border bg-popover p-5 text-popover-foreground shadow-(--overlay-shadow)',
          className,
        )}
        {...props}
      >
        {children}
        <DialogClose
          className="absolute top-2 right-2 grid size-11 place-items-center rounded-md hover:bg-accent focus-visible:outline-ring"
          aria-label="Close"
        >
          <XMarkIcon className="size-5" aria-hidden />
        </DialogClose>
      </Primitive.Content>
    </Primitive.Portal>
  );
}
export function DialogTitle({ className, ...props }: ComponentProps<typeof Primitive.Title>) {
  return (
    <Primitive.Title data-slot="dialog-title" className={cn('pr-9 text-lg font-semibold', className)} {...props} />
  );
}
export function DialogDescription({ className, ...props }: ComponentProps<typeof Primitive.Description>) {
  return (
    <Primitive.Description
      data-slot="dialog-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}
