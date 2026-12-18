import 'server-only';
import { getCatchRateData } from '@/lib/game-data';
import { pickerStage } from '@/lib/catch-rate/options';
import { preferYearRound } from '@/lib/event-locations';

/** One estimator link per location, leaving out event areas when the cheese works anywhere else. Prefer an
 * ordinary hunt, then the largest sample.
 * The mouse list in the cheese guide covers all stages and charms at this location. */
export function cheeseHunts(type: string) {
  const raw = getCatchRateData();
  const cheese = raw.cheeses.findIndex((row) => row.type === type);
  if (cheese < 0) return [];
  const places = new Map<number, { mice: Set<string>; row: number[] }>();
  for (const row of raw.populations) {
    if (row[2] !== cheese) continue;
    const place = places.get(row[0]) ?? { mice: new Set<string>(), row };
    const plain = raw.populationCharms[row[3]] === '-';
    const wasPlain = raw.populationCharms[place.row[3]] === '-';
    if (plain !== wasPlain ? plain : row[5] > place.row[5]) place.row = row;
    for (let i = 6; i < row.length; i += 2) place.mice.add(String(raw.mice[row[i]][1]));
    places.set(row[0], place);
  }
  return preferYearRound([...places], ([index]) => raw.locations[index].name)
    .map(([index, { mice, row }]) => {
      const { id, name } = raw.locations[index];
      const stage = pickerStage(raw.stages[row[1]]);
      const charm = raw.populationCharms[row[3]];
      const params = new URLSearchParams({ location: id, cheese: type, stage });
      if (charm !== '-') params.set('charm', charm);
      return { name, href: '/catch-rate-estimator?' + params.toString(), mice: [...mice] };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
