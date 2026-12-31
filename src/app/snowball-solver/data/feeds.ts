export const DATA_VERSION = 5;
export const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_+*';

// Match snowball-tracking's publish windows and cache keys. Never forward a visitor's URL, headers or cookies.
export function feedUrl(feed: string, now = new Date()) {
  const base = 'https://api.mouse.rip/snowball-solver/data';
  const utc = now.toISOString();
  switch (feed) {
    case 'summary.json':
      return `${base}/summary.json?v=${DATA_VERSION}&hour=${utc.slice(0, 13)}`;
    case 'boards.json':
      return `${base}.json?v=${DATA_VERSION}&day=${utc.slice(0, 10)}`;
    case 'sample.json':
      return `${base}/sample.json`;
    default:
      return null;
  }
}
