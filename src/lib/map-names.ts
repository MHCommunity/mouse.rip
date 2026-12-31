const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Elite Map (-09.2022)" is the version retired in September 2022: say so in words. */
export function mapName(name: string): string {
  return name
    .replace(
      /\(-(\d{2})\.(\d{4})\)$/,
      (_, month: string, year: string) => `(until ${MONTHS[Number(month) - 1] ?? month} ${year})`,
    )
    .replace(/\(-(\d{4})\)$/, '(until $1)');
}
