#!/usr/bin/env node
/**
 * Automated tests for Engagement Bench agent-readiness standards.
 *
 * Usage:
 *   node scripts/test-agent-readiness.mjs          # Local build + middleware + MCP unit tests
 *   node scripts/test-agent-readiness.mjs --live   # Live verification against https://engagementbench.com
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'site', 'dist');
const LIVE = process.argv.includes('--live');
const BASE = process.env.TEST_BASE_URL || 'https://engagementbench.com';

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}\n        ${err.message}`);
    process.exitCode = 1;
  }
}

async function runLocalTests() {
  console.log('Running local build, middleware & MCP unit tests...\n');

  await test('Required static agent-readiness files exist in site/dist/', () => {
    const required = [
      'index.html',
      'index.md',
      '404.html',
      'developers/index.html',
      'developers.md',
      'mcp/index.html',
      'mcp.md',
      'methodology/index.html',
      'methodology.md',
      'robots.txt',
      'sitemap.xml',
      'llms.txt',
      'llms-full.txt',
      'openapi.json',
      'api/leaderboard.json',
      'api/rubric.json',
      '.well-known/api-catalog',
      '.well-known/ai-catalog.json',
      '.well-known/agent-card.json',
      '.well-known/agent-skills/index.json',
      '.well-known/mcp/server-card.json',
      'skills/engagement-bench/SKILL.md',
    ];
    for (const rel of required) {
      assert.ok(fs.existsSync(path.join(DIST, rel)), `Missing site/dist/${rel}`);
    }
  });

  await test('SEP-1649 MCP Server Card validates required fields', () => {
    const card = JSON.parse(fs.readFileSync(path.join(DIST, '.well-known/mcp/server-card.json'), 'utf8'));
    assert.ok(card.serverInfo?.name, 'Missing serverInfo.name');
    assert.ok(card.serverInfo?.version, 'Missing serverInfo.version');
    assert.equal(card.transport?.endpoint, 'https://engagementbench.com/api/mcp');
    assert.ok(card.capabilities?.tools, 'Missing capabilities.tools');
  });

  await test('ARD /.well-known/ai-catalog.json conforms strictly to ARD spec', () => {
    const ard = JSON.parse(fs.readFileSync(path.join(DIST, '.well-known/ai-catalog.json'), 'utf8'));
    assert.equal(typeof ard.specVersion, 'string');
    assert.ok(ard.specVersion.length > 0);
    assert.ok(ard.host?.displayName && ard.host?.identifier, 'Missing host displayName/identifier');
    assert.ok(Array.isArray(ard.entries) && ard.entries.length >= 2, 'Entries array empty');
    for (const entry of ard.entries) {
      assert.match(entry.identifier, /^urn:air:engagementbench\.com:[a-z0-9-]+:[a-z0-9-]+$/);
      assert.ok(entry.displayName && entry.type, 'Missing displayName/type');
      const hasUrl = Boolean(entry.url);
      const hasData = Boolean(entry.data);
      assert.notEqual(hasUrl, hasData, `Entry ${entry.identifier} must have exactly one of url or data`);
      assert.ok(
        Array.isArray(entry.representativeQueries) &&
          entry.representativeQueries.length >= 2 &&
          entry.representativeQueries.length <= 5,
        `Entry ${entry.identifier} must have 2-5 representativeQueries`
      );
    }
  });

  await test('robots.txt includes Content-Signal, Agentmap, and Sitemap', () => {
    const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
    assert.match(robots, /Content-Signal:\s*ai-train=yes/);
    assert.match(robots, /Agentmap:\s*https:\/\/engagementbench\.com\/\.well-known\/ai-catalog\.json/);
    assert.match(robots, /Sitemap:\s*https:\/\/engagementbench\.com\/sitemap\.xml/);
  });

  await test('Homepage includes JSON-LD keywords/knowsAbout, ai-catalog link, and GitHub org link', () => {
    const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
    assert.ok(html.includes('application/ld+json'), 'Missing JSON-LD');
    assert.ok(html.includes('knowsAbout'), 'Missing JSON-LD knowsAbout');
    assert.ok(html.includes('rel="ai-catalog"'), 'Missing <link rel="ai-catalog">');
    assert.ok(html.includes('https://github.com/customerio'), 'Missing GitHub org link');
    assert.ok(html.includes('/developers'), 'Missing /developers link');
    assert.ok(html.includes('/mcp'), 'Missing /mcp link');
  });

  await test('Edge middleware returns HTTP 404 Markdown body for Accept: text/markdown on missing route', async () => {
    const { default: middleware } = await import(path.join(ROOT, 'middleware.js'));
    const req = new Request('https://engagementbench.com/__test-missing-route-123', {
      headers: { Accept: 'text/markdown' },
    });
    const res = await middleware(req);
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type') || '', /text\/markdown/i);
    const body = await res.text();
    assert.ok(body.length >= 40, 'Markdown 404 body too short');
    assert.ok(body.includes('/llms.txt') && body.includes('/sitemap.xml'));
  });

  await test('Edge middleware returns HTTP 404 structured JSON for missing /api/* route', async () => {
    const { default: middleware } = await import(path.join(ROOT, 'middleware.js'));
    const req = new Request('https://engagementbench.com/api/nonexistent-endpoint');
    const res = await middleware(req);
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type') || '', /application\/json/i);
    const body = await res.json();
    assert.equal(body.error?.code, 'not_found');
    assert.ok(body.error?.message && body.error?.hint && body.error?.docs_url);
  });

  await test('Edge middleware returns HTTP 405 structured JSON for POST on read-only /api/*.json', async () => {
    const { default: middleware } = await import(path.join(ROOT, 'middleware.js'));
    const req = new Request('https://engagementbench.com/api/leaderboard.json', { method: 'POST' });
    const res = await middleware(req);
    assert.equal(res.status, 405);
    assert.match(res.headers.get('content-type') || '', /application\/json/i);
    const body = await res.json();
    assert.equal(body.error?.code, 'method_not_allowed');
  });

  await test('MCP serverless handler executes initialize, tools/list, and tools/call cleanly', async () => {
    const { default: handler } = await import(path.join(ROOT, 'api', 'mcp.js'));
    const invoke = async (method, body) => {
      const state = { status: 200, headers: {}, body: null };
      const res = {
        setHeader(k, v) { state.headers[k.toLowerCase()] = v; },
        status(code) { state.status = code; return res; },
        json(obj) { state.body = obj; return res; },
        end() { return res; },
      };
      await handler({ method, body }, res);
      return state;
    };

    const init = await invoke('POST', { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
    assert.equal(init.status, 200);
    assert.equal(init.body.result.serverInfo.name, 'engagement-bench');

    const list = await invoke('POST', { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    assert.equal(list.body.result.tools.length, 4);

    const call = await invoke('POST', {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'get_vendor_scorecard', arguments: { slug: 'unitpost' } },
    });
    assert.equal(call.body.result.isError, false);
    assert.equal(call.body.result.structuredContent.slug, 'unitpost');
  });
}

async function runLiveTests() {
  console.log(`\nRunning live verification against ${BASE}...\n`);

  await test('Live 404 returns HTTP 404 + text/markdown body with llms.txt link', async () => {
    const res = await fetch(`${BASE}/__ora-404-probe-verify`, {
      headers: { Accept: 'text/markdown' },
    });
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type') || '', /text\/markdown/i);
    const body = await res.text();
    assert.ok(body.length >= 20 && body.includes('/llms.txt'));
  });

  await test('Live /api/nonexistent returns HTTP 404 + structured JSON error', async () => {
    const res = await fetch(`${BASE}/api/nonexistent-probe`);
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type') || '', /application\/json/i);
    const body = await res.json();
    assert.equal(body.error?.code, 'not_found');
    assert.ok(body.error?.hint);
  });

  await test('Live /developers and /mcp return HTTP 200 (HTML + Accept: text/markdown)', async () => {
    for (const p of ['/developers', '/mcp']) {
      const htmlRes = await fetch(`${BASE}${p}`, { headers: { Accept: 'text/html' } });
      assert.equal(htmlRes.status, 200);
      assert.match(htmlRes.headers.get('content-type') || '', /text\/html/i);

      const mdRes = await fetch(`${BASE}${p}`, { headers: { Accept: 'text/markdown' } });
      assert.equal(mdRes.status, 200);
      assert.match(mdRes.headers.get('content-type') || '', /text\/markdown/i);
    }
  });

  await test('Live /.well-known/mcp/server-card.json returns valid SEP-1649 JSON + CORS', async () => {
    const res = await fetch(`${BASE}/.well-known/mcp/server-card.json`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /application\/json/i);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    const card = await res.json();
    assert.equal(card.serverInfo?.name, 'engagement-bench');
    assert.equal(card.transport?.endpoint, `${BASE}/api/mcp`);
  });

  await test('Live /.well-known/ai-catalog.json returns valid ARD manifest + CORS', async () => {
    const res = await fetch(`${BASE}/.well-known/ai-catalog.json`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /application\/json/i);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    const ard = await res.json();
    assert.equal(ard.specVersion, '1.0');
    assert.ok(ard.entries.length >= 3);
  });

  await test('Live POST /api/mcp responds to initialize and tools/list', async () => {
    const res = await fetch(`${BASE}/api/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.result?.tools?.length, 4);
  });

  await test('Live GET /.well-known/search?q=knock returns Markdown search results with Accept-Query', async () => {
    const res = await fetch(`${BASE}/.well-known/search?q=knock`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/markdown/i);
    assert.ok(res.headers.get('accept-query'), 'Missing Accept-Query header');
    const body = await res.text();
    assert.match(body, /^# Search results for: "knock"/);
    assert.ok(body.includes('Knock.app'));
  });

  await test('Live /auth.md returns Markdown with auth.md H1 heading', async () => {
    const res = await fetch(`${BASE}/auth.md`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/markdown/i);
    const body = await res.text();
    assert.match(body, /^# .*auth\.md/i);
  });
}

await runLocalTests();
if (LIVE) await runLiveTests();
console.log(`\nCompleted: ${passed} test(s) passed.`);
