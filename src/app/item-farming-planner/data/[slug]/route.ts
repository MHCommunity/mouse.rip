import { farmableItems, farmingData } from '@/lib/item-farming';

/**
 * One item's drop table and other sources for the planner, written at build time. The planner page is prerendered
 * and loads the item it's asked for from here, so no visit downloads every item's drops.
 */
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return farmableItems().map((item) => ({ slug: item.slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = farmingData(slug);
  if (!data) return Response.json({ error: 'Unknown item' }, { status: 404 });
  return Response.json(data);
}
