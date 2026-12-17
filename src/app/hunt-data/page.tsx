import { redirect } from 'next/navigation';
import { huntTools } from '@/lib/hunt-tools';

// Bookmarks from before each tool had its own address.
export default async function LegacyHuntData({ searchParams }: PageProps<'/hunt-data'>) {
  const { view, id, time } = await searchParams;
  const tool = Object.entries(huntTools).find(([key]) => key === view)?.[1];
  if (!tool) redirect('/tools');
  const selection = new URLSearchParams();
  if (typeof id === 'string') selection.set('id', id);
  if (typeof time === 'string') selection.set('time', time);
  redirect('/' + tool.slug + (selection.size ? '?' + selection : ''));
}
