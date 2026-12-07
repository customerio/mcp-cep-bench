export const config = {
  matcher: ['/', '/methodology', '/vendors/:path*'],
};

const LINK_HEADER =
  '<https://engagementbench.com/.well-known/api-catalog>; rel="api-catalog", <https://engagementbench.com/llms.txt>; rel="describedby"; type="text/markdown", <https://engagementbench.com/sitemap.xml>; rel="sitemap"';

export default async function middleware(request) {
  const accept = (request.headers.get('accept') || '').toLowerCase();
  if (!accept.includes('text/markdown')) {
    return;
  }

  const url = new URL(request.url);
  const p = url.pathname.replace(/\/+$/, '') || '/';

  let mdPath = null;
  if (p === '/' || p === '/index.html') {
    mdPath = '/index.md';
  } else if (p === '/methodology') {
    mdPath = '/methodology.md';
  } else if (/^\/vendors\/[a-z0-9-]+$/i.test(p)) {
    mdPath = `${p}.md`;
  }

  if (!mdPath) return;

  const target = new URL(mdPath, url.origin);
  const upstream = await fetch(target.toString(), {
    headers: { accept: 'text/markdown, text/plain;q=0.9, */*;q=0.8' },
  });

  if (!upstream.ok) return;

  const markdown = await upstream.text();
  const estTokens = Math.max(1, Math.round(markdown.length / 4));

  return new Response(markdown, {
    status: 200,
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      vary: 'Accept',
      'content-signal': 'ai-train=yes, search=yes, ai-input=yes',
      'x-markdown-tokens': String(estTokens),
      link: LINK_HEADER,
      'cache-control': 'public, max-age=300, stale-while-revalidate=3600',
    },
  });
}
