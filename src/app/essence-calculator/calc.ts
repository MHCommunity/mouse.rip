export const ESSENCES: string[] = ['Aleth', 'Ber', 'Cynd', 'Dol', 'Est', 'Fel', 'Gur', 'Hix', 'Icuri'];

/** Craft every 3 of an essence, with 1 Essence Prism, up into 1 of the next, all the way to Icuri. */
export function calculateFinalEssences(base: number[]): number[] {
  const result = [...base];

  for (let i = 0; i < ESSENCES.length - 1; i++) {
    const craftable = Math.floor(result[i] / 3);
    result[i] = result[i] % 3;
    result[i + 1] += craftable;
  }

  return result;
}

/** How many of each essence can be crafted from the ones below it. */
export function computeCraftables(base: number[]): number[] {
  const craftable = Array(ESSENCES.length).fill(0);
  const temp = [...base];

  for (let i = 0; i < ESSENCES.length - 1; i++) {
    craftable[i + 1] = Math.floor(temp[i] / 3);
    temp[i + 1] += craftable[i + 1];
    temp[i] = temp[i] % 3;
  }

  return craftable;
}
