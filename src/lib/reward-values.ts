import { formatNumber } from '@/utils';

export function formatQuantity(min: number, max: number): string {
  if (!min && !max) return '';
  if (min === max) return formatNumber(min);
  return `${formatNumber(min)}–${formatNumber(max)}`;
}

export function formatChance(chance: string | number) {
  return Number(chance) > 0 ? chance + '%' : '';
}
