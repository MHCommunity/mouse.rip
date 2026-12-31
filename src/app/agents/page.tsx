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
      <PageHeader
        {...pageIcons['/agents']}
        title="Data and agents"
        description="Read guides, search game records, and run calculations without a MouseHunt account."
      />
      <section className="space-y-3">
        <Subheading>Read a page</Subheading>
        <p>
          Append <code>.md</code> to a page address, as in{' '}
          <PageLink target="_blank" rel="noopener noreferrer" href="/mice/acolyte.md">
            Acolyte Mouse
          </PageLink>
          . You can also use <code>?format=markdown</code> or send <code>Accept: text/markdown</code>. Cite the HTML
          page linked in the frontmatter.
        </p>
        <p>
          Browse the{' '}
          <PageLink target="_blank" rel="noopener noreferrer" href="/llms.txt">
            site index
          </PageLink>
          , read{' '}
          <PageLink target="_blank" rel="noopener noreferrer" href="/guides/llms-full.txt">
            all hosted guides
          </PageLink>{' '}
          together, or start with the{' '}
          <PageLink target="_blank" rel="noopener noreferrer" href="/.well-known/agent-skills/mousehunt/SKILL.md">
            MouseHunt skill
          </PageLink>
          .
        </p>
      </section>
      <section className="space-y-3">
        <Subheading>Connect an assistant</Subheading>
        <p>
          Add <code className="wrap-anywhere">https://api.mouse.rip/mcp</code> as a remote MCP server using Streamable
          HTTP. No sign-in is required. In Claude Code, run{' '}
          <code className="wrap-anywhere">claude mcp add --transport http mousehunt https://api.mouse.rip/mcp</code>.
          The{' '}
          <PageLink target="_blank" rel="noopener noreferrer" href="https://api.mouse.rip/docs/mcp">
            setup guide
          </PageLink>{' '}
          covers Claude, ChatGPT, and other clients.
        </p>
        <p>
          The server answers where to hunt a mouse, how to get an item, and what it sells for. It also ranks the gear a
          hunter owns for a location or mouse, works out catch rates from a weapon, base, and charm, runs the mouse.rip
          calculators, and searches the guides on this site.
        </p>
        <p>
          In browsers with WebMCP, this site also offers read-only tools for page content, search, game records, and
          trap comparisons. They use public data and the inputs you supply.
        </p>
      </section>
      <section className="space-y-3">
        <Subheading>Find records</Subheading>
        <p>
          Try{' '}
          <PageLink target="_blank" rel="noopener noreferrer" href="/.well-known/search?q=valour+rift">
            a search for Valour Rift
          </PageLink>
          . Change <code>q</code> to your query or add <code>&amp;format=json</code> for structured results. See the{' '}
          <PageLink target="_blank" rel="noopener noreferrer" href="/.well-known/search/openapi.json">
            search specification
          </PageLink>{' '}
          and{' '}
          <PageLink target="_blank" rel="noopener noreferrer" href="/.well-known/api-catalog">
            API catalog
          </PageLink>
          .
        </p>
        <p>
          For game IDs, current data, and item sources, use the{' '}
          <PageLink target="_blank" rel="noopener noreferrer" href="https://api.mouse.rip/docs">
            game API
          </PageLink>
          . Pages here use saved samples. Prices, event access, and hunt records can change between updates.
        </p>
      </section>
      <section className="space-y-3">
        <Subheading>Run an example</Subheading>
        <p>Each link returns a Markdown result. Edit its query parameters to try another setup.</p>
        <ul className="space-y-4">
          {[...calculators].map(([key, [query, description]]) => (
            <li key={key}>
              <PageLink target="_blank" rel="noopener noreferrer" href={'/' + key + '.md?' + query}>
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
