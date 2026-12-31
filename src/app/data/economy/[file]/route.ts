import { getFullEconomy } from '@/lib/economy-data';

/**
 * The crafting costs' data, built from the shop, recipe, and potion files at build time and
 * fetched by the browser (see src/lib/economy-client.ts). Markethunt's prices are fetched separately, live.
 */
const FILES: Record<string, () => unknown> = {
  'costs.json': getFullEconomy,
};

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return Response.json(FILES[file]());
}
