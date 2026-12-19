import 'server-only';
import { getCatchRateData } from '@/lib/game-data';
import { pickerStage } from '@/lib/catch-rate/options';
import { preferOpen } from '@/lib/event-locations';

/** One estimator link per location, leaving out closed event areas when the cheese works anywhere else. Prefer an
 * ordinary hunt, then the largest sample. */
export function cheeseHunts(type: string) {
  const raw = getCatchRateData();
  const cheese = raw.cheeses.findIndex((row) => row.type === type);
  if (cheese < 0) return [];
  const places = new Map<number, number[]>();
  for (const row of raw.populations) {
    if (row[2] !== cheese) continue;
    const previous = places.get(row[0]);
    const plain = raw.populationCharms[row[3]] === '-';
    const wasPlain = previous && raw.populationCharms[previous[3]] === '-';
    if (!previous || (plain !== wasPlain ? plain : row[5] > previous[5])) places.set(row[0], row);
  }
  return preferOpen([...places], ([index]) => raw.locations[index].name)
    .map(([index, row]) => {
      const { id, name } = raw.locations[index];
      const stage = pickerStage(raw.stages[row[1]]);
      const charm = raw.populationCharms[row[3]];
      const params = new URLSearchParams({ location: id, cheese: type, stage });
      if (charm !== '-') params.set('charm', charm);
      return { name, href: '/catch-rate-estimator?' + params.toString() };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
