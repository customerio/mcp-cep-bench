import { RUBRIC, VENDORS_BY_SLUG } from './_data.mjs';

const SITE_URL = 'https://engagementbench.com';

function stripHtml(str) {
  return String(str ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
}

function scoreText(text, terms) {
  const hay = text.toLowerCase();
  let score = 0;
  for (const t of terms) {
    if (!t) continue;
    const idx = hay.indexOf(t);
    if (idx !== -1) {
      score += 1;
      if (hay.includes(` ${t} `) || hay.startsWith(t)) score += 0.5;
    }
  }
  return score;
}

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Signal', 'ai-train=yes, search=yes, ai-input=yes');
  res.setHeader('Accept-Query', 'q');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD, OPTIONS');
    return res.status(405).json({
      error: {
        code: 'method_not_allowed',
        status: 405,
        message: `Method ${req.method} not allowed on /.well-known/search.`,
        hint: 'Send GET /.well-known/search?q=<query>.',
      },
    });
  }

  const rawQuery = String(req.query?.q ?? '').trim();
  const safeQuery = rawQuery.replace(/"/g, "'").slice(0, 200);

  const terms = safeQuery
    .toLowerCase()
    .split(/[^a-z0-9.+-]+/)
    .filter((t) => t.length >= 2);

  const docs = [];

  for (const v of Object.values(VENDORS_BY_SLUG)) {
    const receiptText = v.workflows.map((w) => `${w.note} ${w.receipt}`).join(' ');
    const fullBlob = `${v.name} ${v.slug} ${v.category} ${v.mcp.architecture} ${v.mcp.auth} ${v.summary.takeaway} ${receiptText}`;
    const relevance = terms.length === 0 ? v.computed.total / 12 : scoreText(fullBlob, terms) + (v.name.toLowerCase().includes(safeQuery.toLowerCase()) ? 4 : 0);

    if (terms.length === 0 || relevance > 0) {
      const matchedReceipts = terms.length
        ? v.workflows
            .filter((w) => scoreText(`${w.note} ${w.receipt}`, terms) > 0)
            .slice(0, 3)
            .map((w) => `  - Workflow ${String(w.id).padStart(2, '0')} (${w.score}/1, ${w.gap_type}): ${stripHtml(w.receipt)}`)
        : [];
      docs.push({
        relevance,
        title: `${v.name} — ${v.computed.pct}% (${v.computed.total.toFixed(1)}/12 CEP · ${v.computed.core_pct}% Msg Core)`,
        url: `${SITE_URL}/vendors/${v.slug}`,
        mdUrl: `${SITE_URL}/vendors/${v.slug}.md`,
        snippet: stripHtml(v.summary.takeaway),
        extras: matchedReceipts,
      });
    }
  }

  // Static pages
  const staticPages = [
    {
      title: 'Engagement Bench API & Developer Portal',
      url: `${SITE_URL}/developers`,
      mdUrl: `${SITE_URL}/developers.md`,
      blob: 'api developer portal sandbox openapi json rest curl quickstart keys',
      snippet: 'Open read-only JSON API, interactive sandbox, OpenAPI 3.1 contract, structured JSON errors, and quickstart guides.',
    },
    {
      title: 'Engagement Bench MCP Server (/api/mcp)',
      url: `${SITE_URL}/mcp`,
      mdUrl: `${SITE_URL}/mcp.md`,
      blob: 'mcp server streamable http claude cursor tools list_vendors get_vendor_scorecard compare_vendors server card sep-1649',
      snippet: 'Public read-only Streamable HTTP MCP server at https://engagementbench.com/api/mcp with 4 tools and SEP-1649 Server Card.',
    },
    {
      title: `Methodology & 12-Workflow Rubric v${RUBRIC.version}`,
      url: `${SITE_URL}/methodology`,
      mdUrl: `${SITE_URL}/methodology.md`,
      blob: `methodology rubric workflows criteria full partial none gap_type mcp_gap product_gap ${RUBRIC.workflows.map((w) => w.title).join(' ')}`,
      snippet: RUBRIC.description,
    },
  ];

  for (const p of staticPages) {
    const relevance = terms.length === 0 ? 0.5 : scoreText(`${p.title} ${p.blob} ${p.snippet}`, terms);
    if (terms.length === 0 || relevance > 0) {
      docs.push({ relevance, title: p.title, url: p.url, mdUrl: p.mdUrl, snippet: p.snippet, extras: [] });
    }
  }

  docs.sort((a, b) => b.relevance - a.relevance);
  const top = docs.slice(0, 8);

  const heading = `# Search results for: "${safeQuery || 'all platforms'}"`;
  const lines = [heading, ''];

  if (top.length === 0) {
    lines.push(
      `No matching platforms or benchmark pages found for \`${safeQuery}\`.`,
      '',
      `- Browse all evaluated platforms: ${SITE_URL}/index.md`,
      `- Read full benchmark dump: ${SITE_URL}/llms-full.txt`,
      `- Request a new vendor evaluation: ${SITE_URL}/#request`
    );
  } else {
    lines.push(`Found ${docs.length} matching resource(s) on Engagement Bench (\`engagementbench.com\`). Showing top ${top.length}:`, '');
    for (const item of top) {
      lines.push(`## [${item.title}](${item.url})`);
      lines.push(`- **Markdown:** ${item.mdUrl}`);
      lines.push(`- **Summary:** ${item.snippet}`);
      for (const ex of item.extras) lines.push(ex);
      lines.push('');
    }
  }

  const markdown = lines.join('\n') + '\n';
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('x-markdown-tokens', String(Math.max(1, Math.round(markdown.length / 4))));
  res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
  return res.status(200).send(markdown);
}
