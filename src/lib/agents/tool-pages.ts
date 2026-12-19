import { getStaticSearchRecords } from '../search';
import { TOOL_PATHS } from '../tool-paths';
import { huntToolList } from '../hunt-tools';
import { calculators } from './tools';
import { origin } from './http';
import { list } from './catalog';
import type { Page } from './documents';

export function toolPages(): Page[] {
  const pages: Page[] = [];
  const links: string[] = [];
  for (const path of TOOL_PATHS) {
    const record = getStaticSearchRecords().find((r) => r.href === path);
    if (!record) throw new Error('Missing tool description ' + path);
    links.push('[' + record.title + '](' + path + ') — ' + record.subtitle);
    if (path.startsWith('/reference/') || path === '/titles') continue;
    const slug = path.slice(1);
    const spec = calculators.get(slug);
    const hunt = huntToolList.find((r) => r.slug === slug);
    const body = [
      hunt?.metaDescription ?? record.subtitle,
      spec && spec[1],
      spec && '[Run example](' + origin + path + '.md?' + spec[0] + ')',
      '[Open ' + record.title + '](' + origin + path + ')',
      '[Search the game catalog](https://api.mouse.rip/search?q=acolyte) for item and mouse types. See [API operations](https://api.mouse.rip/docs) for programmatic lookups.',
    ]
      .filter(Boolean)
      .join('\n\n');
    pages.push({ path, title: record.title, body });
  }
  pages.push({ path: '/tools', title: 'MouseHunt tools', body: list(links) });
  pages.push({
    path: '/agents',
    title: 'Data and agents',
    body:
      'Use [site search](/.well-known/search?q=valour+rift) or [the index](/llms.txt) to find public pages. Append .md, send Accept: text/markdown or use ?format=markdown. [Agent instructions](/.well-known/agent-skills/mousehunt/SKILL.md) explain how to use the [game API](https://api.mouse.rip/docs).\n\n## Calculations\n\n' +
      list(
        [...calculators].map(
          ([key, [query, help]]) => '[' + key.replaceAll('-', ' ') + '](/' + key + '.md?' + query + ') — ' + help,
        ),
      ),
  });
  return pages;
}
