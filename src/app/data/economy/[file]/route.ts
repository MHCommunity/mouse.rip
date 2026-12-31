import { getFullEconomy, getProfitLoot } from '@/lib/economy-data';

/**
 * The cheese cost and profit tools' data, built from the shop, recipe, potion and loot files at build time and
 * fetched by the browser (see src/lib/economy-client.ts). Markethunt's prices are fetched separately, live.
 */
const FILES: Record<string, () => unknown> = {
  'costs.json': getFullEconomy,
  'loot.json': getProfitLoot,
};

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return Response.json(FILES[file]());
}
