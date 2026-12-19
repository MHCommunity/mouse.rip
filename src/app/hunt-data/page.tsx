import { permanentRedirect } from 'next/navigation';
import { huntTools } from '@/lib/hunt-tools';

// Bookmarks from before each tool had its own address.
export default async function LegacyHuntData({ searchParams }: PageProps<'/hunt-data'>) {
  const { view, id, time } = await searchParams;
  const tool = Object.entries(huntTools).find(([key]) => key === view)?.[1];
  if (!tool) permanentRedirect('/tools');
  const selection = new URLSearchParams();
  if (typeof id === 'string') selection.set('id', id);
  if (typeof time === 'string') selection.set('time', time);
  permanentRedirect('/' + tool.slug + (selection.size ? '?' + selection : ''));
}
