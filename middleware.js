import { VALID_STATIC_PATHS, VALID_VENDOR_SLUGS } from './api/_routes.mjs';

export const config = {
  matcher: '/((?!cards/|badges/|favicon\\.ico).*)',
};

const SITE_URL = 'https://engagementbench.com';
const LINK_HEADER =
  '<https://engagementbench.com/.well-known/api-catalog>; rel="api-catalog", <https://engagementbench.com/.well-known/ai-catalog.json>; rel="ai-catalog", <https://engagementbench.com/llms.txt>; rel="describedby"; type="text/markdown", <https://engagementbench.com/sitemap.xml>; rel="sitemap"';

const VENDOR_SET = new Set(VALID_VENDOR_SLUGS);
const STATIC_SET = new Set(VALID_STATIC_PATHS);

const COMMON_HEADERS = {
  vary: 'Accept',
  'content-signal': 'ai-train=yes, search=yes, ai-input=yes',
  link: LINK_HEADER,
};

function jsonError(status, code, message, hint, extra = {}) {
  return new Response(
    JSON.stringify(
      {
        error: {
          code,
          status,
          message,
          hint,
          docs_url: `${SITE_URL}/developers`,
          openapi_url: `${SITE_URL}/openapi.json`,
          llms_txt_url: `${SITE_URL}/llms.txt`,
          ...extra,
        },
      },
      null,
      2
    ) + '\n',
    {
      status,
      headers: {
        ...COMMON_HEADERS,
        'content-type': 'application/json; charset=utf-8',
        'access-control-allow-origin': '*',
        'cache-control': 'no-store',
      },
    }
  );
}

function markdownNotFound(pathname) {
  const body = `# 404 — Page Not Found

The requested path \`${pathname}\` does not exist on Engagement Bench (\`engagementbench.com\`).

## Useful Links for Agents & Developers

- **LLM Site Index:** ${SITE_URL}/llms.txt
- **One-Shot Complete Benchmark:** ${SITE_URL}/llms-full.txt
- **Developer Portal & API Docs:** ${SITE_URL}/developers
- **MCP Server Docs & Endpoint:** ${SITE_URL}/mcp
- **Leaderboard (Markdown):** ${SITE_URL}/index.md
- **Leaderboard (JSON API):** ${SITE_URL}/api/leaderboard.json
- **OpenAPI 3.1 Spec:** ${SITE_URL}/openapi.json
- **Sitemap:** ${SITE_URL}/sitemap.xml
`;
  const estTokens = Math.max(1, Math.round(body.length / 4));
  return new Response(body, {
    status: 404,
    headers: {
      ...COMMON_HEADERS,
      'content-type': 'text/markdown; charset=utf-8',
      'x-markdown-tokens': String(estTokens),
      'cache-control': 'no-store',
    },
  });
}

function resolveMarkdownTwin(pathname) {
  if (pathname === '/' || pathname === '/index.html') return '/index.md';
  if (pathname === '/methodology') return '/methodology.md';
  if (pathname === '/developers' || pathname === '/docs') return '/developers.md';
  if (pathname === '/mcp') return '/mcp.md';
  const m = pathname.match(/^\/vendors\/([a-z0-9-]+)$/i);
  if (m && VENDOR_SET.has(m[1].toLowerCase())) {
    return `/vendors/${m[1].toLowerCase()}.md`;
  }
  return null;
}

function isKnownPath(pathname) {
  if (STATIC_SET.has(pathname)) return true;
  if (pathname === '/api/mcp') return true;
  const vendorHtml = pathname.match(/^\/vendors\/([a-z0-9-]+)(\/index\.html)?$/i);
  if (vendorHtml && VENDOR_SET.has(vendorHtml[1].toLowerCase())) return true;
  const vendorMd = pathname.match(/^\/vendors\/([a-z0-9-]+)\.md$/i);
  if (vendorMd && VENDOR_SET.has(vendorMd[1].toLowerCase())) return true;
  const vendorJson = pathname.match(/^\/api\/vendors\/([a-z0-9-]+)\.json$/i);
  if (vendorJson && VENDOR_SET.has(vendorJson[1].toLowerCase())) return true;
  return false;
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const accept = (request.headers.get('accept') || '').toLowerCase();
  const method = request.method.toUpperCase();

  // Pass /api/mcp and /.well-known/search straight to serverless functions
  if (pathname === '/api/mcp' || pathname === '/api/search' || pathname === '/.well-known/search') {
    return;
  }

  // Handle /api/* requests with strict JSON error responses
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    if (!isKnownPath(pathname)) {
      return jsonError(
        404,
        'not_found',
        `No API endpoint exists at ${pathname}.`,
        'Check /openapi.json or /api/leaderboard.json for valid endpoints and vendor slugs.',
        {
          available_endpoints: [
            '/api/leaderboard.json',
            '/api/rubric.json',
            '/api/vendors/{slug}.json',
            '/api/mcp',
          ],
          available_vendor_slugs: VALID_VENDOR_SLUGS,
        }
      );
    }
    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
      const res = jsonError(
        405,
        'method_not_allowed',
        `Method ${method} is not allowed on read-only endpoint ${pathname}.`,
        'Use GET or HEAD for static JSON data endpoints, or POST /api/mcp for JSON-RPC 2.0 MCP calls.'
      );
      res.headers.set('Allow', 'GET, HEAD, OPTIONS');
      return res;
    }
    return;
  }

  // Markdown content negotiation on known HTML routes
  const mdTwin = resolveMarkdownTwin(pathname);
  if (mdTwin && accept.includes('text/markdown')) {
    const target = new URL(mdTwin, url.origin);
    const upstream = await fetch(target.toString(), {
      headers: { accept: 'text/markdown, text/plain;q=0.9, */*;q=0.8' },
    });
    if (upstream.ok) {
      const markdown = await upstream.text();
      const estTokens = Math.max(1, Math.round(markdown.length / 4));
      return new Response(markdown, {
        status: 200,
        headers: {
          ...COMMON_HEADERS,
          'content-type': 'text/markdown; charset=utf-8',
          'x-markdown-tokens': String(estTokens),
          'cache-control': 'public, max-age=300, stale-while-revalidate=3600',
        },
      });
    }
  }

  // Known valid route — let Vercel static hosting serve it
  if (isKnownPath(pathname)) {
    return;
  }

  // Nonexistent route -> agent-friendly 404 (Markdown, JSON, or HTML)
  if (accept.includes('text/markdown')) {
    return markdownNotFound(pathname);
  }
  if (accept.includes('application/json') && !accept.includes('text/html')) {
    return jsonError(
      404,
      'not_found',
      `The requested resource ${pathname} was not found on engagementbench.com.`,
      'Start from /llms.txt, /api/leaderboard.json, or /developers.'
    );
  }

  // Human browser 404 -> serve branded 404.html with HTTP 404
  const notFoundRes = await fetch(new URL('/404.html', url.origin).toString());
  const html = notFoundRes.ok
    ? await notFoundRes.text()
    : '<!doctype html><title>404 Not Found</title><h1>404 — Page Not Found</h1><p><a href="/">Return to Engagement Bench</a></p>';

  return new Response(html, {
    status: 404,
    headers: {
      ...COMMON_HEADERS,
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}
