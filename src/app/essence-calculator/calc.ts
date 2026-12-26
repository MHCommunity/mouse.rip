export const ESSENCES: string[] = ['Aleth', 'Ber', 'Cynd', 'Dol', 'Est', 'Fel', 'Gur', 'Hix', 'Icuri'];

/** Three essences and one prism make one of the next tier. Include earlier crafts in each tier's stock. */
export function craftEssences(base: number[]) {
  const finalCounts = [...base];
  const craftableFromLower: number[] = [0];
  let prisms = 0;
  for (let i = 0; i < ESSENCES.length - 1; i++) {
    const crafts = Math.floor(finalCounts[i] / 3);
    craftableFromLower.push(crafts);
    prisms += crafts;
    finalCounts[i] %= 3;
    finalCounts[i + 1] += crafts;
  }
  return { finalCounts, craftableFromLower, prisms };
}
