'use client';

import { useEffect } from 'react';

type Input = Record<string, string>;
type Context = {
  registerTool: (
    tool: {
      name: string;
      description: string;
      inputSchema: object;
      annotations: object;
      execute: (input: Input, options?: { signal?: AbortSignal }) => Promise<string>;
    },
    options: { signal: AbortSignal },
  ) => void | Promise<void>;
};
type Host = { modelContext?: Context };

/** The one outside host a tool reads: the public game data API. */
const READABLE_ORIGINS = new Set(['https://api.mouse.rip']);

/** Only user-supplied public game identifiers go to the API. Never include saved setups or notes. */
export function AgentTools() {
  useEffect(() => {
    const context = (document as Host).modelContext ?? (navigator as Host).modelContext;
    if (!context?.registerTool) return;
    const controller = new AbortController();
    const register = (name: string, description: string, fields: Input, url: (input: Input) => string) => {
      const properties = Object.fromEntries(
        Object.entries(fields).map(([key, description]) => [key, { type: 'string', description }]),
      );
      try {
        const registration = context.registerTool(
          {
            name,
            description,
            inputSchema: { type: 'object', properties, required: Object.keys(fields), additionalProperties: false },
            annotations: { readOnlyHint: true, consequentialHint: false, untrustedContentHint: true },
            async execute(input, { signal } = {}) {
              // Every tool reads this site or the public API. A path starting "//" would otherwise name another host.
              const target = new URL(url(input), location.origin);
              if (!READABLE_ORIGINS.has(target.origin) && target.origin !== location.origin)
                throw new Error('No public result for that request.');
              const response = await fetch(target, { credentials: 'omit', signal, redirect: 'error' });
              if (
                !response.ok ||
                !/^(text\/markdown|application\/json)/i.test(response.headers.get('content-type') ?? '')
              )
                throw new Error('No public result for that request.');
              return response.text();
            },
          },
          { signal: controller.signal },
        );
        Promise.resolve(registration).catch(() => {});
      } catch {
        /* Browsers with an older draft of WebMCP can still use the public URLs. */
      }
    };
    const slug = (value: string) => {
      if (!/^[a-z0-9_-]+$/i.test(value)) throw new Error('Expected a game type or slug.');
      return value.replaceAll('_', '-');
    };
    register(
      'search_site',
      'Find MouseHunt guides, tools, and records.',
      { query: 'Name or abbreviation' },
      ({ query }) => '/.well-known/search?q=' + encodeURIComponent(query),
    );
    // During client navigation the previous page's metadata may still be in the document.
    // Only request the public path. Never forward query parameters or fragments from the tab.
    register('get_page_markdown', 'Read the current public page as Markdown.', {}, () => {
      if (location.pathname === '/catch-rate-estimator/s') return '/catch-rate-estimator.md';
      return location.pathname === '/' ? '/index.md' : location.pathname + '.md';
    });
    register(
      'get_mouse',
      'Read recorded hunts, loot, and minimum luck.',
      { mouse: 'Mouse type or slug' },
      ({ mouse }) => '/mice/' + slug(mouse) + '.md',
    );
    register(
      'get_item',
      'Read an item’s stats, sources, and uses.',
      { item: 'Item type or slug' },
      ({ item }) => '/items/' + slug(item) + '.md',
    );
    register(
      'find_item_sources',
      'Look up acquisition methods in the game API.',
      { id: 'Numeric item ID' },
      ({ id }) => {
        if (!/^\d+$/.test(id)) throw new Error('Expected a numeric item ID.');
        return 'https://api.mouse.rip/items/' + id + '/sources';
      },
    );
    register(
      'get_minimum_luck',
      'Get minimum luck by power type.',
      { mouse: 'Mouse type or slug' },
      ({ mouse }) => '/minlucks.md?mouse=' + slug(mouse),
    );
    const setup = { location: 'Location type', cheese: 'Cheese type' };
    register(
      'calculate_catch_rate',
      'Estimate overall catch rate from total stats at the default stage.',
      { ...setup, type: 'Power type', power: 'Total power', luck: 'Total luck' },
      (input) => '/catch-rate-estimator.md?' + new URLSearchParams(input),
    );
    register(
      'compare_setups',
      'Compare equipment by catch rate at the default stage.',
      { ...setup, weapons: 'Comma-separated weapon types', bases: 'Comma-separated base types' },
      (input) => '/best-setup.md?' + new URLSearchParams(input),
    );
    return () => controller.abort();
  }, []);
  return null;
}
