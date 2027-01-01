import { pageIcons } from '@/components/page-icons';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { PageLink } from '@/components/page-link';
import { Subheading } from '@/components/heading';
import { pageMetadata } from '@/seo';
import { calculators } from '@/lib/agents/tools';
import { pageTitle } from '@/lib/search';

export const metadata = pageMetadata({
  title: 'Data and agents',
  description: 'Search mouse.rip, read guides in Markdown, and run MouseHunt calculations from a URL.',
  path: '/agents',
});

export default function Agents() {
  return (
    <div className="max-w-3xl space-y-6">
      <Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Data and agents' }]} />
      <PageHeader {...pageIcons['/agents']} title="Data and agents" />
      <section className="space-y-3">
        <Subheading>Read a page</Subheading>
        <p>
          Add <code>.md</code> to a page URL, as in{' '}
          <PageLink target="_blank" href="/mice/acolyte.md">
            Acolyte Mouse (Markdown)
          </PageLink>
          . Or use <code>?format=markdown</code> or <code>Accept: text/markdown</code>. Cite the HTML page in the
          frontmatter.
        </p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          <li>
            <PageLink target="_blank" href="/llms.txt">
              Site index
            </PageLink>
          </li>
          <li>
            <PageLink target="_blank" href="/guides/llms-full.txt">
              All guides in Markdown
            </PageLink>
          </li>
          <li>
            <PageLink target="_blank" href="/.well-known/agent-skills/mousehunt/SKILL.md">
              MouseHunt skill
            </PageLink>
          </li>
        </ul>
      </section>
      <section className="space-y-3">
        <Subheading>Connect an assistant</Subheading>
        <p>
          Connect to <code className="wrap-anywhere">https://api.mouse.rip/mcp</code> over Streamable HTTP without
          signing in.{' '}
          <PageLink href="https://api.mouse.rip/docs/mcp">MCP setup for Claude, ChatGPT, and other clients</PageLink>
        </p>
        <p>
          In Claude Code, run
          <code className="mt-1 block rounded-lg bg-muted p-3 text-sm wrap-anywhere select-all">
            claude mcp add --transport http mousehunt https://api.mouse.rip/mcp
          </code>
        </p>
        <p>WebMCP tools are read-only. They use public game records and the inputs you supply.</p>
      </section>
      <section className="space-y-3">
        <Subheading>Find records</Subheading>
        <p>
          <PageLink target="_blank" href="/.well-known/search?q=valour+rift">
            Search for Valour Rift
          </PageLink>
          . Replace <code>q</code> with your query. Add <code>&amp;format=json</code> for JSON.
        </p>
        <p>
          Check the <PageLink href="https://api.mouse.rip/docs">game API</PageLink> for IDs and item sources. Prices,
          event access, and hunt records can change between site updates.
        </p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          <li>
            <PageLink target="_blank" href="/.well-known/search/openapi.json">
              Search specification
            </PageLink>
          </li>
          <li>
            <PageLink target="_blank" href="/.well-known/api-catalog">
              API catalog
            </PageLink>
          </li>
        </ul>
      </section>
      <section className="space-y-3">
        <Subheading>Calculator examples</Subheading>
        <p>Change the query parameters to try another setup. Results are in Markdown.</p>
        <ul className="space-y-4">
          {[...calculators].map(([key, [query, description]]) => (
            <li key={key}>
              <PageLink target="_blank" href={'/' + key + '.md?' + query}>
                {pageTitle('/' + key) ?? key}
              </PageLink>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
