import { feedUrl } from '../feeds';

// The API serves these feeds without CORS. Stream the full archive only when a view or download asks for it.
export async function GET(_request: Request, { params }: { params: Promise<{ feed: string }> }) {
  const url = feedUrl((await params).feed);
  if (!url) return new Response(null, { status: 404 });

  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(60000) }).catch(() => null);
  if (!response?.ok || !response.headers.get('Content-Type')?.startsWith('application/json')) {
    return new Response(null, { status: 502 });
  }
  return new Response(response.body, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300, s-maxage=900',
    },
  });
}
