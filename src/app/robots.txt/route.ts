import { catalogPath, contentSignal, origin } from '@/lib/agents/http';

export const dynamic = 'force-static';
export function GET() {
  const allowed = [
    '*',
    'OAI-SearchBot',
    'ChatGPT-User',
    'Claude-SearchBot',
    'Claude-User',
    'PerplexityBot',
    'Perplexity-User',
  ];
  const restricted = [
    'GPTBot',
    'ClaudeBot',
    'Google-Extended',
    'Applebot-Extended',
    'CCBot',
    'Bytespider',
    'Amazonbot',
  ];
  const group = (agents: string[]) => agents.map((name) => 'User-agent: ' + name);
  return new Response(
    [
      ...group(allowed),
      'Content-Signal: ' + contentSignal,
      'Allow: /',
      '',
      ...group(restricted),
      'Disallow: /',
      '',
      'Sitemap: ' + origin + '/sitemap.xml',
      'Agentmap: ' + origin + catalogPath,
      '',
    ].join('\n'),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
}
