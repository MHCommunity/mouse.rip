import data from '@/data/generated/item-availability.json';

export const availabilityLabels = {
  permanent: 'Permanent',
  seasonal: 'Seasonal',
  limited: 'Limited edition',
  retired: 'Retired',
  unknown: 'Unconfirmed',
};
export type Availability = keyof typeof availabilityLabels;
export const availabilityHelp: Record<Availability, string> = {
  permanent: 'Sold at a regular location. Some shops require a rank or a trade.',
  seasonal: 'These items come from events. The selection can change each year.',
  limited: 'The game marks these as limited editions.',
  retired: 'The original map season or crafting recipe has ended. Older copies can still exist.',
  unknown: 'We haven’t confirmed when these items are available.',
};
const byItem = new Map<number, Availability[]>();
for (const key of Object.keys(data) as (keyof typeof data)[]) {
  for (const id of data[key]) byItem.set(id, [...(byItem.get(id) ?? []), key]);
}
export const itemAvailability = (id: number): Availability[] => byItem.get(id) ?? ['unknown'];
export function availabilityFromUrl(value: string | null): Availability | '' {
  return value && Object.hasOwn(availabilityLabels, value) ? (value as Availability) : '';
}
