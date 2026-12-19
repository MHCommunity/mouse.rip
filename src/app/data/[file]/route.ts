import catchRate from '@/data/generated/catch-rate.json';
import itemsSearch from '@/data/generated/game-items-search.json';
import mapPlanner from '@/data/generated/map-planner.json';
import miceSearch from '@/data/generated/mice-search.json';
import { cheeseEntries, currencyEntries } from '@/app/reference/directory-data';

/**
 * The data files the browser loads on demand (see src/lib/client-index.ts), each at a URL that never changes.
 *
 * Loaded with import() instead, each file became a chunk named after its content, and the chunk that loads it, which
 * every page links to, changed name with it. A data update then changed every page on the site. Fetched from here, a
 * data update changes these files and the pages that show the data, and nothing else.
 */
const FILES: Record<string, () => unknown> = {
  'catch-rate.json': () => catchRate,
  'game-items-search.json': () => itemsSearch,
  'map-planner.json': () => mapPlanner,
  'mice-search.json': () => miceSearch,
  // The long reference directories, whose pages only carry the first entries.
  'reference-cheese.json': cheeseEntries,
  'reference-currencies.json': currencyEntries,
};

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return Response.json(FILES[file]());
}
