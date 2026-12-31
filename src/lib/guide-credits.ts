/** Where a guide first appeared, by name rather than as a long raw link. */
export function sourceName(url: string): string {
  try {
    // A Wayback Machine link is named for the site it archives.
    const archived = /^https?:\/\/web\.archive\.org\/web\/\d+[a-z_]*\/(.+)$/.exec(url)?.[1];
    const host = new URL(archived ?? url).hostname.replace(/^www\./, '');
    const names: Record<string, string> = {
      'docs.google.com': 'Google Docs',
      'reddit.com': 'Reddit',
      'old.reddit.com': 'Reddit',
      'mhwiki.hitgrab.com': 'MHWiki',
      'pastebin.com': 'Pastebin',
    };
    return names[host] ?? host;
  } catch {
    return url;
  }
}

/** "2026-11-26" or "2026-11" as "November 2026": the day doesn't matter to a reader. */
export function formatMonth(date: string): string {
  const [year, month] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
