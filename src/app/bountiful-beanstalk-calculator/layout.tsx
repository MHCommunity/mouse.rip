import React, { type ReactNode } from 'react';

import { ToolJsonLd } from '@/components/json-ld';

import { tool } from './metadata';

export { metadata } from './metadata';

// Structured data for the tool, kept out of the page.
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <ToolJsonLd name={tool.title} description={tool.description} path={tool.path} />
      {children}
    </>
  );
}
