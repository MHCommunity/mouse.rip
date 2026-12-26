export interface PricePoint {
  date: string;
  time: number;
  price: number;
  sb_price: number | null;
  volume: number | null;
}

export const DAY_MS = 86_400_000;

const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Markethunt reports UTC days. Date.parse alone rolls February 30 into March. */
function dayTime(date: string): number {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) return NaN;
  const time = Date.parse(date);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(date) ? time : NaN;
}

export function readPriceDate(date: unknown, now: number): string | undefined {
  return typeof date === 'string' && dayTime(date) <= now ? date : undefined;
}

export function formatPriceDate(date: string): string {
  const time = dayTime(date);
  return Number.isFinite(time) ? dateFormat.format(time) : date;
}

export function isCurrentPrice(date: string, now: number): boolean {
  const age = now - dayTime(date);
  return age >= 0 && age <= 14 * DAY_MS;
}

export function isPrice(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/** Keep a single quote per trading day, oldest first, even if the service changes its ordering. */
export function marketHistory(rows: unknown, now: number): PricePoint[] {
  if (!Array.isArray(rows)) throw new Error('Unexpected Markethunt response');
  const days = new Map<number, PricePoint>();
  for (const row of rows) {
    if (typeof row?.date !== 'string' || !isPrice(row.price)) continue;
    const time = dayTime(row.date);
    if (!Number.isFinite(time) || time > now) continue;
    days.set(time, {
      date: row.date,
      time,
      price: row.price,
      sb_price: isPrice(row.sb_price) ? row.sb_price : null,
      volume: Number.isSafeInteger(row.volume) && row.volume >= 0 ? row.volume : null,
    });
  }
  return [...days.values()].sort((a, b) => a.time - b.time);
}

/** Find the closest trading day, including when the pointer is over a gap in trading. */
export function nearestTrade(points: PricePoint[], time: number): number {
  let left = 0;
  let right = points.length - 1;
  while (left < right) {
    const middle = Math.floor((left + right) / 2);
    if (points[middle].time < time) left = middle + 1;
    else right = middle;
  }
  return left > 0 && time - points[left - 1].time < points[left].time - time ? left - 1 : left;
}
