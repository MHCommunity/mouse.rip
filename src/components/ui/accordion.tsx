'use client';

import type { ComponentProps } from 'react';
import * as Primitive from '@radix-ui/react-accordion';
import { ChevronDownIcon } from '@heroicons/react/16/solid';
import { cn } from '@/lib/utils';

export const Accordion = Primitive.Root;
export function AccordionItem({ className, ...props }: ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item
      data-slot="accordion-item"
      className={cn('border-b border-border last:border-b-0', className)}
      {...props}
    />
  );
}
export function AccordionTrigger({ className, children, ...props }: ComponentProps<typeof Primitive.Trigger>) {
  return (
    <Primitive.Header>
      <Primitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          'flex min-h-11 w-full items-center gap-3 py-3 text-left text-base font-semibold focus-visible:outline-ring [&[data-state=open]>svg]:rotate-180',
          className,
        )}
        {...props}
      >
        {children}
        <ChevronDownIcon
          aria-hidden
          className="ml-auto size-4 shrink-0 text-accent-foreground motion-safe:transition-transform"
        />
      </Primitive.Trigger>
    </Primitive.Header>
  );
}
export function AccordionContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return <Primitive.Content data-slot="accordion-content" className={cn('pb-4 text-sm', className)} {...props} />;
}
