import { getMouseAttraction } from '@/lib/game-data';
import { compareCheeseOrder } from '@/lib/cheese-order';
import { MIN_SAMPLE } from '@/lib/attraction';

export function gardenBaits(attraction: ReturnType<typeof getMouseAttraction>) {
  const garden = attraction.filter(
    (row) => row.location === 'Living Garden' && row.stage && !row.charm && (row.total_hunts ?? 0) >= MIN_SAMPLE,
  );
  return Array.from(new Set(garden.map((row) => row.stage!))).map((stage) => ({
    stage,
    baits: garden
      .filter((row) => row.stage === stage)
      .sort((a, b) => compareCheeseOrder(a.cheese, b.cheese))
      .map((row) => ({ cheese: row.cheese, rate: row.rate, hunts: row.total_hunts! })),
  }));
}
