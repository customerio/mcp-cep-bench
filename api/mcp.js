import { LEADERBOARD, RUBRIC, VENDORS_BY_SLUG } from './_data.mjs';

const SERVER_INFO = {
  name: 'engagement-bench',
  title: 'Engagement Bench MCP Server',
  version: RUBRIC.version,
};

const TOOLS = [
  {
    name: 'list_vendors',
    description:
      'List all evaluated Customer Engagement & Messaging Platforms ranked by MCP readiness score (Full CEP 12-workflow and Messaging Core 10-workflow).',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          description: 'Optional category filter (e.g. Full CEP, Notification Infra, Email + SMS, Email-only).',
        },
        verification_tier: {
          type: 'string',
          enum: ['openapi_verified', 'docs_audited', 'live_verified'],
          description: 'Optional filter by audit verification tier.',
        },
        agentic_signup: {
          type: 'boolean',
          description: 'Optional filter for platforms supporting agentic self-signup.',
        },
      },
    },
  },
  {
    name: 'get_vendor_scorecard',
    description:
      'Return the complete 12-workflow MCP readiness scorecard, strengths, gaps, and verifiable OpenAPI/documentation receipts for a single vendor.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      required: ['slug'],
      properties: {
        slug: {
          type: 'string',
          enum: Object.keys(VENDORS_BY_SLUG),
          description: 'Vendor slug (e.g. customerio, knock, unitpost, loops, braze, klaviyo).',
        },
      },
    },
  },
  {
    name: 'compare_vendors',
    description: 'Compare 2 or more vendors side-by-side across all 12 lifecycle workflows with scores and gap types.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      required: ['slugs'],
      properties: {
        slugs: {
          type: 'array',
          minItems: 2,
          items: { type: 'string', enum: Object.keys(VENDORS_BY_SLUG) },
          description: 'Two or more vendor slugs to compare.',
        },
      },
    },
  },
  {
    name: 'get_rubric',
    description: 'Return the canonical Engagement Bench Rubric v1.0.0 criteria, scoring values, and gap-type definitions.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: 'object', properties: {} },
  },
];

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id');
  res.setHeader('Content-Signal', 'ai-train=yes, search=yes, ai-input=yes');
}

function runTool(name, args = {}) {
  if (name === 'list_vendors') {
    let items = LEADERBOARD.vendors.slice();
    if (args.category) {
      const cat = String(args.category).toLowerCase();
      items = items.filter((v) => v.category.toLowerCase() === cat);
    }
    if (args.verification_tier) {
      items = items.filter((v) => v.verification_tier === args.verification_tier);
    }
    if (typeof args.agentic_signup === 'boolean') {
      items = items.filter((v) => v.agentic_signup === args.agentic_signup);
    }
    return {
      rubric_version: RUBRIC.version,
      count: items.length,
      vendors: items,
    };
  }

  if (name === 'get_vendor_scorecard') {
    const vendor = VENDORS_BY_SLUG[args.slug];
    if (!vendor) {
      return {
        isError: true,
        error: {
          code: 'vendor_not_found',
          message: `Unknown vendor slug "${args.slug}".`,
          available_slugs: Object.keys(VENDORS_BY_SLUG),
        },
      };
    }
    return vendor;
  }

  if (name === 'compare_vendors') {
    const slugs = Array.isArray(args.slugs) ? args.slugs : [];
    const selected = slugs.map((s) => VENDORS_BY_SLUG[s]).filter(Boolean);
    if (selected.length < 2) {
      return {
        isError: true,
        error: {
          code: 'invalid_arguments',
          message: 'Provide at least 2 valid vendor slugs to compare.',
          available_slugs: Object.keys(VENDORS_BY_SLUG),
        },
      };
    }
    return {
      rubric_version: RUBRIC.version,
      vendors: selected.map((v) => ({
        slug: v.slug,
        name: v.name,
        category: v.category,
        percentage: v.computed.pct,
        score: v.computed.total,
        messaging_core_percentage: v.computed.core_pct,
        verification_tier: v.verification_tier,
      })),
      workflows: RUBRIC.workflows.map((w) => ({
        id: w.id,
        title: w.title,
        scores: Object.fromEntries(
          selected.map((v) => {
            const match = v.workflows.find((item) => item.id === w.id);
            return [v.slug, { score: match?.score ?? 0, gap_type: match?.gap_type ?? 'mcp_gap', receipt: match?.receipt ?? '' }];
          })
        ),
      })),
    };
  }

  if (name === 'get_rubric') {
    return RUBRIC;
  }

  return {
    isError: true,
    error: {
      code: 'unknown_tool',
      message: `Unknown tool "${name}".`,
      available_tools: TOOLS.map((t) => t.name),
    },
  };
}

export default async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method === 'GET') {
    return res.status(200).json({
      serverInfo: SERVER_INFO,
      protocolVersion: '2025-03-26',
      transport: {
        type: 'streamable-http',
        endpoint: 'https://engagementbench.com/api/mcp',
      },
      authentication: { required: false },
      capabilities: {
        tools: { listChanged: false },
        resources: { listChanged: false },
        prompts: { listChanged: false },
      },
      tools: TOOLS.map((t) => ({ name: t.name, description: t.description })),
      serverCardUrl: 'https://engagementbench.com/.well-known/mcp/server-card.json',
      docsUrl: 'https://engagementbench.com/mcp',
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return res.status(405).json({
      error: {
        code: 'method_not_allowed',
        status: 405,
        message: `Method ${req.method} is not allowed on /api/mcp.`,
        hint: 'Send a JSON-RPC 2.0 POST request for MCP calls or GET for server metadata.',
        docs_url: 'https://engagementbench.com/mcp',
      },
    });
  }

  let rpc;
  try {
    rpc = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return res.status(400).json({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error: request body must be valid JSON.' },
    });
  }

  if (!rpc || typeof rpc !== 'object' || typeof rpc.method !== 'string') {
    return res.status(400).json({
      jsonrpc: '2.0',
      id: rpc?.id ?? null,
      error: { code: -32600, message: 'Invalid Request: JSON-RPC 2.0 object with "method" is required.' },
    });
  }

  const { id = null, method, params = {} } = rpc;

  if (method === 'notifications/initialized') {
    return res.status(202).end();
  }

  if (method === 'initialize') {
    return res.status(200).json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2025-03-26',
        serverInfo: SERVER_INFO,
        capabilities: {
          tools: { listChanged: false },
          resources: { listChanged: false },
        },
        instructions:
          'Read-only MCP server for Engagement Bench (engagementbench.com). Use list_vendors, get_vendor_scorecard, compare_vendors, or get_rubric to inspect receipt-backed MCP readiness scores.',
      },
    });
  }

  if (method === 'ping') {
    return res.status(200).json({ jsonrpc: '2.0', id, result: {} });
  }

  if (method === 'tools/list') {
    return res.status(200).json({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  }

  if (method === 'tools/call') {
    const out = runTool(params.name, params.arguments || {});
    const isError = Boolean(out?.isError);
    return res.status(200).json({
      jsonrpc: '2.0',
      id,
      result: {
        isError,
        content: [{ type: 'text', text: JSON.stringify(out, null, 2) }],
        structuredContent: out,
      },
    });
  }

  if (method === 'resources/list') {
    return res.status(200).json({
      jsonrpc: '2.0',
      id,
      result: {
        resources: [
          {
            uri: 'engagementbench://leaderboard',
            name: 'Engagement Bench Leaderboard',
            mimeType: 'application/json',
          },
          {
            uri: 'engagementbench://rubric',
            name: 'Engagement Bench Rubric v1.0.0',
            mimeType: 'application/json',
          },
          ...Object.values(VENDORS_BY_SLUG).map((v) => ({
            uri: `engagementbench://vendors/${v.slug}`,
            name: `${v.name} Scorecard (${v.computed.pct}%)`,
            mimeType: 'application/json',
          })),
        ],
      },
    });
  }

  if (method === 'resources/read') {
    const uri = String(params.uri || '');
    let payload = null;
    if (uri === 'engagementbench://leaderboard') payload = LEADERBOARD;
    else if (uri === 'engagementbench://rubric') payload = RUBRIC;
    else if (uri.startsWith('engagementbench://vendors/')) {
      payload = VENDORS_BY_SLUG[uri.replace('engagementbench://vendors/', '')] || null;
    }
    if (!payload) {
      return res.status(200).json({
        jsonrpc: '2.0',
        id,
        error: { code: -32002, message: `Resource not found: ${uri}` },
      });
    }
    return res.status(200).json({
      jsonrpc: '2.0',
      id,
      result: {
        contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(payload, null, 2) }],
      },
    });
  }

  return res.status(200).json({
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  });
}
