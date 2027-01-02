import type { LootMonth } from '@/lib/archive-trend';
const month = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', timeZone: 'UTC' });
export const monthLabel = (row: LootMonth) => month.format(new Date(row.month + '-01T00:00:00Z'));
export const formatRate = (n: number) =>
  n > 0 && n < 0.01 ? '<0.01%' : n > 99.99 && n < 100 ? '>99.99%' : Number(n.toFixed(2)) + '%';
