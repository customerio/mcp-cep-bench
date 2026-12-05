#!/usr/bin/env node
/**
 * Deterministic, zero-auth MCP & OpenAPI discovery probe.
 *
 * Usage:
 *   node eval/discover.mjs <domain> [--slug <slug>] [--mcp-url <url>] [--openapi-url <url>] [--write]
 *
 * Example:
 *   node eval/discover.mjs unitpost.com --write
 *   node eval/discover.mjs knock.app --openapi-url https://docs.knock.app/mapi/openapi.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = { domain: null, slug: null, mcpUrl: null, openapiUrl: null, write: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--slug') args.slug = argv[++i];
    else if (a === '--mcp-url') args.mcpUrl = argv[++i];
    else if (a === '--openapi-url') args.openapiUrl = argv[++i];
    else if (a === '--write') args.write = true;
    else if (!a.startsWith('--') && !args.domain) args.domain = a.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  }
  return args;
}

async function fetchText(url, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'mcp-cep-bench/1.0 (+https://github.com/customerio/mcp-cep-bench)' },
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, url: res.url, contentType: res.headers.get('content-type') || '', text };
  } catch (err) {
    return { ok: false, status: 0, url, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url) {
  const res = await fetchText(url);
  if (!res.ok) return null;
  try {
    return { url: res.url, data: JSON.parse(res.text) };
  } catch {
    return null;
  }
}

function summarizeOpenApi(spec) {
  const paths = spec.paths || {};
  const methods = ['get', 'post', 'put', 'patch', 'delete'];
  const tags = {};
  const operations = [];

  for (const [p, def] of Object.entries(paths)) {
    for (const m of methods) {
      if (!def[m]) continue;
      const op = def[m];
      const tag = (op.tags && op.tags[0]) || 'untagged';
      tags[tag] = (tags[tag] || 0) + 1;
      operations.push({
        method: m.toUpperCase(),
        path: p,
        operationId: op.operationId || null,
        summary: op.summary || '',
        tag,
      });
    }
  }

  return {
    title: spec.info?.title || null,
    version: spec.info?.version || null,
    servers: (spec.servers || []).map((s) => s.url),
    path_count: Object.keys(paths).length,
    operation_count: operations.length,
    tags,
    operations,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.domain) {
    console.error('Usage: node eval/discover.mjs <domain> [--slug <slug>] [--mcp-url <url>] [--openapi-url <url>] [--write]');
    process.exit(1);
  }

  const domain = args.domain.toLowerCase();
  const slug = args.slug || domain.replace(/^www\./, '').replace(/\.[a-z]+$/, '').replace(/[^a-z0-9-]/g, '-');
  const origins = [`https://${domain}`, `https://www.${domain.replace(/^www\./, '')}`];
  const mcpOrigins = args.mcpUrl
    ? [new URL(args.mcpUrl).origin]
    : [`https://mcp.${domain.replace(/^www\./, '')}`, ...origins];

  const snapshot = {
    discovered_at: new Date().toISOString(),
    domain,
    slug,
    server_card: null,
    api_catalog: null,
    oauth_protected_resource: null,
    oauth_authorization_server: null,
    llms_txt_url: null,
    openapi_specs: [],
  };

  // 1. Server card & well-known MCP discovery
  for (const origin of origins) {
    for (const p of ['/.well-known/mcp/server-card.json', '/.well-known/mcp.json']) {
      const res = await fetchJson(`${origin}${p}`);
      if (res) {
        snapshot.server_card = { url: res.url, data: res.data };
        break;
      }
    }
    if (snapshot.server_card) break;
  }

  // 2. RFC 9727 API catalog
  for (const origin of origins) {
    const res = await fetchJson(`${origin}/.well-known/api-catalog`);
    if (res) {
      snapshot.api_catalog = { url: res.url, data: res.data };
      break;
    }
  }

  // 3. OAuth protected resource & authorization server
  for (const origin of mcpOrigins) {
    const pr = await fetchJson(`${origin}/.well-known/oauth-protected-resource`);
    if (pr) {
      snapshot.oauth_protected_resource = { url: pr.url, data: pr.data };
      const authServer = pr.data?.authorization_servers?.[0];
      if (authServer) {
        const as = await fetchJson(`${authServer.replace(/\/$/, '')}/.well-known/oauth-authorization-server`);
        if (as) snapshot.oauth_authorization_server = { url: as.url, data: as.data };
      }
      break;
    }
  }

  // 4. llms.txt
  const candidateOpenApiUrls = new Set();
  if (args.openapiUrl) candidateOpenApiUrls.add(args.openapiUrl);
  if (snapshot.server_card?.data?.documentation?.openapi) {
    candidateOpenApiUrls.add(snapshot.server_card.data.documentation.openapi);
  }
  for (const link of snapshot.api_catalog?.data?.linkset || []) {
    for (const desc of link['service-desc'] || []) {
      if (desc.href) candidateOpenApiUrls.add(desc.href);
    }
  }

  for (const origin of origins) {
    for (const p of ['/llms.txt', '/docs/llms.txt']) {
      const res = await fetchText(`${origin}${p}`);
      if (res.ok && res.text.length > 50 && !res.text.trim().startsWith('<!DOCTYPE') && !res.text.trim().startsWith('<html')) {
        snapshot.llms_txt_url = res.url;
        const matches = res.text.match(/https?:\/\/[^\s)"']+openapi\.json/gi) || [];
        for (const u of matches) candidateOpenApiUrls.add(u);
        break;
      }
    }
    if (snapshot.llms_txt_url) break;
  }

  // Fallback OpenAPI paths
  for (const origin of [...origins, `https://docs.${domain.replace(/^www\./, '')}`, `https://app.${domain.replace(/^www\./, '')}`]) {
    for (const p of ['/openapi.json', '/api/v1/openapi.json', '/v1/openapi.json']) {
      candidateOpenApiUrls.add(`${origin}${p}`);
    }
  }

  // 5. Probe candidate OpenAPI specs (dedupe identical alias URLs)
  const seenResolved = new Set();
  const seenFingerprints = new Set();
  for (const url of candidateOpenApiUrls) {
    const res = await fetchJson(url);
    if (res && res.data && (res.data.openapi || res.data.swagger) && res.data.paths && !seenResolved.has(res.url)) {
      seenResolved.add(res.url);
      const summary = summarizeOpenApi(res.data);
      const fp = `${summary.title}|${summary.version}|${summary.path_count}|${summary.operation_count}`;
      if (seenFingerprints.has(fp)) continue;
      seenFingerprints.add(fp);
      snapshot.openapi_specs.push({
        url: res.url,
        ...summary,
      });
    }
  }

  const output = {
    ...snapshot,
    summary: {
      mcp_endpoint: snapshot.server_card?.data?.transport?.url || snapshot.oauth_protected_resource?.data?.resource || args.mcpUrl || null,
      oauth_scopes: snapshot.oauth_protected_resource?.data?.scopes_supported || snapshot.oauth_authorization_server?.data?.scopes_supported || null,
      has_llms_txt: Boolean(snapshot.llms_txt_url),
      openapi_spec_count: snapshot.openapi_specs.length,
      total_openapi_ops: snapshot.openapi_specs.reduce((acc, s) => acc + s.operation_count, 0),
    },
  };

  if (args.write) {
    const dir = path.join(ROOT, 'vendors', slug);
    fs.mkdirSync(dir, { recursive: true });
    const outPath = path.join(dir, 'snapshot.json');
    fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n');
    console.log(`Wrote discovery snapshot to ${path.relative(ROOT, outPath)}`);
  }

  console.log(JSON.stringify(output.summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
