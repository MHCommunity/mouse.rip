const commonCheeses = ['Cheddar', 'Marble', 'Swiss', 'Brie', 'Gouda', 'SUPER|brie+', 'Empowered SUPER|brie+'];

function cheeseRank(name: string) {
  const rank = commonCheeses.indexOf(name.replace(/ Cheese$/, ''));
  return rank === -1 ? commonCheeses.length : rank;
}

/** Common cheeses first. Let each list keep its own ordering for everything else. */
export function compareCheeseOrder(a: string, b: string) {
  return cheeseRank(a) - cheeseRank(b);
}

export function compareCheeseNames(a: { name: string }, b: { name: string }) {
  return compareCheeseOrder(a.name, b.name) || a.name.localeCompare(b.name);
}
