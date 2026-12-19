import { markdownPath, origin } from './http';

export interface Page {
  path: string;
  title: string;
  body: string;
  meta?: Record<string, unknown>;
}

export function render(page: Page, paths: Set<string>) {
  const fields = { title: page.title, url: origin + page.path, ...page.meta };
  const frontmatter = Object.entries(fields)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => k + ': ' + JSON.stringify(v))
    .join('\n');
  const content = page.body
    .replace(/\[([^\]\n]*)\]\((\/items\/[^\s/)#?]+)\)/g, (full, label, path) => (paths.has(path) ? full : label))
    .replace(
      /\]\((\/(?!\/)[^\s)#?]*)([?#][^\s)]*)?\)/g,
      (_, path, suffix) => '](' + origin + (paths.has(path) ? markdownPath(path) : path) + (suffix ?? '') + ')',
    );
  return ['---', frontmatter, '---', '', '# ' + page.title, '', content.trim(), ''].join('\n');
}
