#!/usr/bin/env node
/**
 * Builds the static leaderboard, vendor detail pages, methodology page,
 * shareable assets, and static JSON API into site/dist/.
 *
 * Zero external dependencies — runs in <200ms on Node 20+.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'site', 'dist');
const REPO_URL = 'https://github.com/customerio/mcp-cep-bench';

const rubric = JSON.parse(fs.readFileSync(path.join(ROOT, 'rubric/v1.json'), 'utf8'));
const wfMap = new Map(rubric.workflows.map((w) => [w.id, w]));
const coreIds = new Set(rubric.workflows.filter((w) => w.messaging_core).map((w) => w.id));

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function tierLabel(tier) {
  if (tier === 'live_verified') return { text: 'Live Verified', cls: 'tier-live' };
  if (tier === 'openapi_verified') return { text: 'OpenAPI Verified', cls: 'tier-openapi' };
  return { text: 'Docs Audited', cls: 'tier-docs' };
}

function gapBadge(gap) {
  const map = {
    none: null,
    mcp_gap: { text: 'MCP / API Gap', cls: 'gap-mcp' },
    product_gap: { text: 'Product Gap', cls: 'gap-product' },
    auth_split: { text: 'Auth / API Split', cls: 'gap-auth' },
    beta_or_limited: { text: 'Beta / Limited', cls: 'gap-beta' },
  };
  return map[gap] || null;
}

function loadVendors() {
  const vendorsDir = path.join(ROOT, 'vendors');
  const slugs = fs
    .readdirSync(vendorsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const vendors = slugs.map((slug) => {
    const dir = path.join(vendorsDir, slug);
    const data = JSON.parse(fs.readFileSync(path.join(dir, 'scorecard.json'), 'utf8'));
    const total = data.workflows.reduce((s, w) => s + w.score, 0);
    const coreTotal = data.workflows
      .filter((w) => coreIds.has(w.id))
      .reduce((s, w) => s + w.score, 0);
    return {
      ...data,
      computed: {
        total,
        pct: Math.round((total / 12) * 100),
        core_total: coreTotal,
        core_pct: Math.round((coreTotal / coreIds.size) * 100),
        has_card_png: fs.existsSync(path.join(dir, 'card.png')),
        has_badge_svg: fs.existsSync(path.join(dir, 'badge.svg')),
      },
    };
  });

  vendors.sort((a, b) => b.computed.total - a.computed.total || a.name.localeCompare(b.name));
  return vendors;
}

const SHARED_CSS = `
:root {
  --verdant-300: #ABFFAE;
  --spruce-700: #0B363B;
  --spruce-900: #031F23;
  --spruce-950: #081C1F;
  --bg: #F7F7F5;
  --surface: #FFFFFF;
  --surface-alt: #FAFAF9;
  --border: #E5E5E2;
  --border-strong: #D0D0CB;
  --text: #0B1F22;
  --muted: #5A6264;
  --amber-bg: #FEF6DC;
  --amber-text: #8B3911;
  --amber-border: #EBC878;
}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--text);
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', ui-sans-serif, system-ui, sans-serif;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--spruce-700); text-decoration: none; }
a:hover { text-decoration: underline; }
code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.88em;
  background: rgba(11, 54, 59, 0.06);
  padding: 1px 5px;
  border-radius: 4px;
}
.container { max-width: 1180px; margin: 0 auto; padding: 0 24px; }
.topbar {
  background: var(--spruce-950);
  color: rgba(255,255,255,0.85);
  font-size: 12.5px;
  padding: 8px 0;
  text-align: center;
}
.topbar a { color: var(--verdant-300); font-weight: 600; }
header.site-header {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 20;
}
.header-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 62px;
  gap: 16px;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
  font-size: 16px;
  color: var(--spruce-900);
  text-decoration: none !important;
}
.brand-mark {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  background: var(--spruce-950);
  color: var(--verdant-300);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 800;
}
nav { display: flex; align-items: center; gap: 20px; font-size: 14px; font-weight: 500; }
nav a { color: var(--muted); }
nav a:hover, nav a.active { color: var(--spruce-900); text-decoration: none; }
.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 600;
  border: 1px solid var(--border-strong);
  background: var(--surface);
  color: var(--spruce-900);
  cursor: pointer;
  text-decoration: none !important;
  transition: background 0.12s ease, border-color 0.12s ease;
}
.btn:hover { background: var(--surface-alt); border-color: var(--spruce-700); }
.btn-primary {
  background: var(--spruce-950);
  color: var(--verdant-300);
  border-color: var(--spruce-950);
}
.btn-primary:hover { background: var(--spruce-700); border-color: var(--spruce-700); }

.hero { padding: 40px 0 28px; }
.kicker {
  display: inline-block;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--spruce-700);
  border: 1.5px solid var(--spruce-700);
  padding: 3px 11px;
  border-radius: 9999px;
  margin-bottom: 12px;
}
h1 {
  font-size: clamp(28px, 4vw, 42px);
  line-height: 1.1;
  letter-spacing: -0.02em;
  margin: 0 0 12px;
  color: var(--spruce-900);
}
.lead {
  font-size: 16.5px;
  color: var(--muted);
  max-width: 760px;
  margin: 0 0 22px;
}
.stat-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}
.stat-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px 16px;
}
.stat-val { font-size: 24px; font-weight: 700; color: var(--spruce-900); line-height: 1.15; }
.stat-lbl { font-size: 12.5px; color: var(--muted); margin-top: 2px; }

.controls {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.controls-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.seg-toggle {
  display: inline-flex;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 3px;
}
.seg-toggle button {
  border: none;
  background: transparent;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
  cursor: pointer;
}
.seg-toggle button.active {
  background: var(--spruce-950);
  color: var(--verdant-300);
}
.search-input {
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  font-size: 13.5px;
  min-width: 240px;
  background: var(--surface);
  color: var(--text);
}
.pills { display: flex; flex-wrap: wrap; gap: 7px; }
.pill {
  padding: 5px 11px;
  border-radius: 9999px;
  font-size: 12.5px;
  font-weight: 600;
  border: 1px solid var(--border-strong);
  background: var(--surface);
  color: var(--muted);
  cursor: pointer;
}
.pill.active, .pill:hover {
  background: var(--spruce-700);
  color: #fff;
  border-color: var(--spruce-700);
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 28px;
}
table { width: 100%; border-collapse: collapse; }
th, td { padding: 13px 16px; text-align: left; border-bottom: 1px solid var(--border); vertical-align: middle; }
th {
  font-size: 11.5px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--muted);
  background: var(--surface-alt);
  font-weight: 700;
}
tr:last-child td { border-bottom: none; }
tbody tr:hover { background: var(--surface-alt); }
.rank { font-weight: 700; color: var(--muted); font-variant-numeric: tabular-nums; width: 46px; }
.vendor-name { font-weight: 700; font-size: 15px; color: var(--spruce-900); display: block; }
.vendor-sub { font-size: 12.5px; color: var(--muted); }

.score-cell { min-width: 190px; }
.score-top { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 5px; }
.score-pct { font-size: 17px; font-weight: 700; color: var(--spruce-900); font-variant-numeric: tabular-nums; }
.score-frac { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
.bar-track { width: 100%; height: 8px; background: #EBEBEB; border-radius: 9999px; overflow: hidden; }
.bar-fill { height: 100%; background: var(--spruce-700); border-radius: 9999px; }

.badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}
.tier-openapi { background: #E6F7EB; color: #0B4F2C; border: 1px solid #B7E4C7; }
.tier-live { background: var(--spruce-950); color: var(--verdant-300); }
.tier-docs { background: #F1F2F4; color: #4B5563; border: 1px solid #D9DCE1; }
.cat-pill { background: var(--surface-alt); color: var(--spruce-900); border: 1px solid var(--border-strong); }
.gap-mcp { background: #FEF2F2; color: #991B1B; border: 1px solid #FECACA; }
.gap-product { background: #F3F4F6; color: #374151; border: 1px solid #D1D5DB; }
.gap-auth { background: #FEF6DC; color: #8B3911; border: 1px solid #EBC878; }
.gap-beta { background: #EEF2FF; color: #3730A3; border: 1px solid #C7D2FE; }

.chk {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
}
.chk.y { background: var(--spruce-700); color: var(--verdant-300); }
.chk.p { background: var(--amber-bg); color: var(--amber-text); border: 1.5px solid var(--amber-border); }
.chk.n { background: #fff; color: #B8B8B8; border: 1.5px solid var(--border-strong); }

.matrix-wrap { overflow-x: auto; }
.matrix th, .matrix td { padding: 10px 8px; text-align: center; font-size: 12px; }
.matrix th:first-child, .matrix td:first-child { text-align: left; padding-left: 16px; min-width: 170px; position: sticky; left: 0; background: inherit; }

.request-box {
  background: var(--spruce-950);
  color: #fff;
  border-radius: 14px;
  padding: 28px 32px;
  margin: 32px 0 40px;
}
.request-box h2 { margin: 0 0 8px; font-size: 24px; color: #fff; }
.request-box p { margin: 0 0 18px; color: rgba(255,255,255,0.8); max-width: 680px; }
.req-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; align-items: end; }
.req-form label { display: block; font-size: 12px; color: rgba(255,255,255,0.75); margin-bottom: 4px; font-weight: 600; }
.req-form input {
  width: 100%;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.2);
  background: rgba(255,255,255,0.08);
  color: #fff;
  font-size: 14px;
}
.req-form input::placeholder { color: rgba(255,255,255,0.45); }
.btn-verdant {
  background: var(--verdant-300);
  color: var(--spruce-950);
  border: none;
  padding: 11px 18px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 14px;
  cursor: pointer;
}
.btn-verdant:hover { filter: brightness(0.95); }

.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 24px; }
.wf-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px 16px;
  display: flex;
  gap: 12px;
}
.wf-card h3 { margin: 0 0 4px; font-size: 14.5px; color: var(--spruce-900); }
.wf-note { font-size: 13px; color: var(--text); margin: 0 0 6px; }
.wf-receipt { font-size: 12.5px; color: var(--muted); margin: 0; border-top: 1px dashed var(--border); padding-top: 6px; }

.meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin: 20px 0 24px; }
.meta-item { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; }
.meta-k { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); font-weight: 700; }
.meta-v { font-size: 14px; font-weight: 600; color: var(--spruce-900); margin-top: 3px; word-break: break-word; }

.card-preview { width: 100%; border-radius: 10px; border: 1px solid var(--border-strong); display: block; }
footer.site-footer {
  border-top: 1px solid var(--border);
  padding: 24px 0 40px;
  color: var(--muted);
  font-size: 13px;
}
@media (max-width: 820px) {
  .detail-grid { grid-template-columns: 1fr; }
  .hide-mobile { display: none; }
}
`;

function layout({ title, description, activeNav, rootPrefix, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — MCP CEP Bench</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <style>${SHARED_CSS}</style>
</head>
<body>
  <div class="topbar">
    Open-source benchmark (Rubric v${rubric.version}) maintained by <a href="https://customer.io">Customer.io</a> · Every score is receipt-backed &amp; open to PRs on <a href="${REPO_URL}">GitHub</a>
  </div>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="${rootPrefix}index.html">
        <span class="brand-mark">M</span>
        <span>MCP CEP Bench</span>
      </a>
      <nav>
        <a href="${rootPrefix}index.html" class="${activeNav === 'home' ? 'active' : ''}">Leaderboard</a>
        <a href="${rootPrefix}methodology/index.html" class="${activeNav === 'methodology' ? 'active' : ''}">Methodology</a>
        <a href="${rootPrefix}index.html#request">Request Vendor</a>
        <a class="btn" href="${REPO_URL}" target="_blank" rel="noopener">GitHub</a>
      </nav>
    </div>
  </header>
  <main class="container">
    ${body}
  </main>
  <footer class="site-footer">
    <div class="container" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <div>MIT Licensed · Rubric v${rubric.version} · Static JSON API: <a href="${rootPrefix}api/leaderboard.json">leaderboard.json</a> · <a href="${rootPrefix}api/rubric.json">rubric.json</a></div>
      <div>Spotted an outdated score? <a href="${REPO_URL}/issues/new?template=score-correction.yml">Open a score correction PR/issue</a></div>
    </div>
  </footer>
</body>
</html>`;
}

function buildIndex(vendors) {
  const categories = ['All', ...new Set(vendors.map((v) => v.category))];
  const openapiCount = vendors.filter((v) => v.verification_tier === 'openapi_verified').length;
  const signupCount = vendors.filter((v) => v.mcp.agentic_signup).length;

  const rowsHtml = vendors
    .map((v, idx) => {
      const tier = tierLabel(v.verification_tier);
      const opsTxt = v.mcp.api_ops_count != null ? `${v.mcp.api_ops_count.toLocaleString()} ops` : `${v.mcp.tool_count ?? 0} tools`;
      return `
      <tr class="vendor-row"
          data-category="${escapeHtml(v.category)}"
          data-search="${escapeHtml((v.name + ' ' + v.category + ' ' + v.mcp.architecture + ' ' + v.mcp.auth).toLowerCase())}"
          data-cep-score="${v.computed.total}"
          data-cep-pct="${v.computed.pct}"
          data-core-score="${v.computed.core_total}"
          data-core-pct="${v.computed.core_pct}">
        <td class="rank">#${idx + 1}</td>
        <td>
          <a class="vendor-name" href="vendors/${v.slug}/index.html">${escapeHtml(v.name)}</a>
          <div class="vendor-sub">${escapeHtml(v.mcp.architecture)}</div>
        </td>
        <td class="hide-mobile"><span class="badge cat-pill">${escapeHtml(v.category)}</span></td>
        <td class="score-cell">
          <div class="score-top">
            <span class="score-pct" data-score-pct>${v.computed.pct}%</span>
            <span class="score-frac" data-score-frac>${v.computed.total.toFixed(1)} / 12</span>
          </div>
          <div class="bar-track"><div class="bar-fill" data-score-bar style="width:${((v.computed.total / 12) * 100).toFixed(1)}%"></div></div>
        </td>
        <td class="hide-mobile"><span class="badge ${tier.cls}">${tier.text}</span></td>
        <td class="hide-mobile" style="font-size:13px;color:var(--muted);">${opsTxt}${v.mcp.agentic_signup ? ' · <strong style="color:var(--spruce-700);">Agent Signup</strong>' : ''}</td>
        <td style="text-align:right;white-space:nowrap;">
          <a class="btn" href="vendors/${v.slug}/index.html">Receipts</a>
        </td>
      </tr>`;
    })
    .join('\n');

  const matrixHeader = rubric.workflows
    .map((w) => `<th title="${escapeHtml(w.title)}">${w.code}<br><span style="font-weight:500;text-transform:none;letter-spacing:0;">${escapeHtml(w.short_title)}</span></th>`)
    .join('');

  const matrixRows = vendors
    .map((v) => {
      const cells = v.workflows
        .slice()
        .sort((a, b) => a.id - b.id)
        .map((w) => {
          const cls = w.score === 1 ? 'y' : w.score === 0.5 ? 'p' : 'n';
          const sym = w.score === 1 ? '✓' : w.score === 0.5 ? '◐' : '–';
          return `<td title="${escapeHtml(w.receipt)}"><span class="chk ${cls}">${sym}</span></td>`;
        })
        .join('');
      return `<tr><td><a href="vendors/${v.slug}/index.html" style="font-weight:700;color:var(--spruce-900);">${escapeHtml(v.name)}</a> <span style="color:var(--muted);font-size:11.5px;">(${v.computed.pct}%)</span></td>${cells}</tr>`;
    })
    .join('\n');

  const body = `
  <section class="hero">
    <div class="kicker">Open Benchmark · Rubric v${rubric.version}</div>
    <h1>Which Customer Engagement Platforms Actually Work for AI Agents?</h1>
    <p class="lead">
      A public, receipt-backed evaluation of how many of 12 core lifecycle marketing &amp; messaging workflows an AI agent can execute end-to-end via each vendor's official MCP server. Every score links to a live OpenAPI op, MCP tool, or doc quote.
    </p>
    <div class="stat-row">
      <div class="stat-card"><div class="stat-val">${vendors.length}</div><div class="stat-lbl">Platforms audited</div></div>
      <div class="stat-card"><div class="stat-val">${openapiCount}</div><div class="stat-lbl">Direct OpenAPI-verified</div></div>
      <div class="stat-card"><div class="stat-val">${signupCount}</div><div class="stat-lbl">Support agentic self-signup</div></div>
      <div class="stat-card"><div class="stat-val">12</div><div class="stat-lbl">Core lifecycle workflows</div></div>
    </div>
  </section>

  <section class="controls">
    <div class="controls-top">
      <div class="seg-toggle" role="group" aria-label="Score Mode">
        <button type="button" class="active" data-mode="cep">Full CEP (12 workflows)</button>
        <button type="button" data-mode="core">Messaging Core (10 workflows)</button>
      </div>
      <input id="searchInput" class="search-input" type="search" placeholder="Filter vendor, architecture, OAuth..." />
    </div>
    <div class="pills" id="categoryPills">
      ${categories.map((c, i) => `<button type="button" class="pill ${i === 0 ? 'active' : ''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}
    </div>
  </section>

  <section class="panel">
    <table>
      <thead>
        <tr>
          <th>Rank</th>
          <th>Platform</th>
          <th class="hide-mobile">Category</th>
          <th>MCP Readiness</th>
          <th class="hide-mobile">Verification</th>
          <th class="hide-mobile">Surface</th>
          <th></th>
        </tr>
      </thead>
      <tbody id="leaderboardBody">
        ${rowsHtml}
      </tbody>
    </table>
  </section>

  <section style="margin-top:32px;">
    <h2 style="margin:0 0 12px;font-size:20px;color:var(--spruce-900);">12-Workflow Audit Matrix</h2>
    <div class="panel matrix-wrap">
      <table class="matrix">
        <thead>
          <tr>
            <th>Vendor</th>
            ${matrixHeader}
          </tr>
        </thead>
        <tbody>
          ${matrixRows}
        </tbody>
      </table>
    </div>
  </section>

  <section class="request-box" id="request">
    <h2>Request a Vendor Evaluation</h2>
    <p>
      Want us to benchmark another CEP, email/SMS API, or martech MCP server? Enter the domain below to open a pre-filled evaluation issue on GitHub — our automated workflow probes its OpenAPI spec &amp; MCP metadata and opens a draft scorecard PR.
    </p>
    <form class="req-form" id="requestForm">
      <div>
        <label for="reqDomain">Vendor Domain *</label>
        <input id="reqDomain" required placeholder="e.g. resend.com" />
      </div>
      <div>
        <label for="reqMcp">MCP Server URL (optional)</label>
        <input id="reqMcp" placeholder="https://mcp.example.com/mcp" />
      </div>
      <div>
        <label for="reqOpenApi">OpenAPI Spec URL (optional)</label>
        <input id="reqOpenApi" placeholder="https://api.example.com/openapi.json" />
      </div>
      <div>
        <button class="btn-verdant" type="submit">Request Eval on GitHub →</button>
      </div>
    </form>
  </section>

  <script>
    (function() {
      let currentMode = 'cep';
      let currentCat = 'All';
      const tbody = document.getElementById('leaderboardBody');
      const rows = Array.from(tbody.querySelectorAll('.vendor-row'));
      const searchInput = document.getElementById('searchInput');

      function apply() {
        const q = (searchInput.value || '').trim().toLowerCase();
        const visible = [];
        for (const r of rows) {
          const catOk = currentCat === 'All' || r.dataset.category === currentCat;
          const qOk = !q || r.dataset.search.includes(q);
          r.style.display = catOk && qOk ? '' : 'none';
          if (catOk && qOk) visible.push(r);
        }
        visible.sort((a, b) => {
          const sa = parseFloat(currentMode === 'cep' ? a.dataset.cepScore : a.dataset.coreScore);
          const sb = parseFloat(currentMode === 'cep' ? b.dataset.cepScore : b.dataset.coreScore);
          return sb - sa;
        });
        visible.forEach((r, i) => {
          r.querySelector('.rank').textContent = '#' + (i + 1);
          const score = parseFloat(currentMode === 'cep' ? r.dataset.cepScore : r.dataset.coreScore);
          const denom = currentMode === 'cep' ? 12 : 10;
          const pct = currentMode === 'cep' ? r.dataset.cepPct : r.dataset.corePct;
          r.querySelector('[data-score-pct]').textContent = pct + '%';
          r.querySelector('[data-score-frac]').textContent = score.toFixed(1) + ' / ' + denom;
          r.querySelector('[data-score-bar]').style.width = ((score / denom) * 100).toFixed(1) + '%';
          tbody.appendChild(r);
        });
      }

      document.querySelectorAll('.seg-toggle button').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.seg-toggle button').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          currentMode = btn.dataset.mode;
          apply();
        });
      });

      document.querySelectorAll('#categoryPills .pill').forEach((pill) => {
        pill.addEventListener('click', () => {
          document.querySelectorAll('#categoryPills .pill').forEach((p) => p.classList.remove('active'));
          pill.classList.add('active');
          currentCat = pill.dataset.cat;
          apply();
        });
      });

      searchInput.addEventListener('input', apply);

      document.getElementById('requestForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const domain = document.getElementById('reqDomain').value.trim();
        const mcp = document.getElementById('reqMcp').value.trim();
        const openapi = document.getElementById('reqOpenApi').value.trim();
        const params = new URLSearchParams({
          template: 'vendor-request.yml',
          title: '[Vendor Request] ' + domain,
          domain,
          mcp_url: mcp,
          openapi_url: openapi,
        });
        window.open('${REPO_URL}/issues/new?' + params.toString(), '_blank', 'noopener');
      });
    })();
  </script>`;

  return layout({
    title: 'Leaderboard',
    description: 'Open, receipt-backed MCP readiness benchmark for Customer Engagement & Messaging Platforms.',
    activeNav: 'home',
    rootPrefix: '',
    body,
  });
}

function buildVendorPage(v) {
  const tier = tierLabel(v.verification_tier);
  const workflowsHtml = v.workflows
    .slice()
    .sort((a, b) => a.id - b.id)
    .map((w) => {
      const meta = wfMap.get(w.id);
      const cls = w.score === 1 ? 'y' : w.score === 0.5 ? 'p' : 'n';
      const sym = w.score === 1 ? '✓' : w.score === 0.5 ? '◐' : '–';
      const gb = gapBadge(w.gap_type);
      return `
      <div class="wf-card">
        <span class="chk ${cls}">${sym}</span>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            <h3>${meta.code}. ${escapeHtml(meta.title)}</h3>
            ${gb ? `<span class="badge ${gb.cls}">${gb.text}</span>` : ''}
          </div>
          <p class="wf-note">${w.note}</p>
          <p class="wf-receipt"><strong>Receipt:</strong> ${escapeHtml(w.receipt)}${w.source_url ? ` · <a href="${escapeHtml(w.source_url)}" target="_blank" rel="noopener">Source ↗</a>` : ''}</p>
        </div>
      </div>`;
    })
    .join('\n');

  const disputeParams = new URLSearchParams({
    template: 'score-correction.yml',
    title: `[Score Correction] ${v.name}`,
    vendor: v.slug,
  }).toString();

  const badgeMd = `[![MCP Readiness](https://raw.githubusercontent.com/customerio/mcp-cep-bench/main/vendors/${v.slug}/badge.svg)](${REPO_URL}/tree/main/vendors/${v.slug})`;

  const body = `
  <section class="hero" style="padding-bottom:16px;">
    <div style="margin-bottom:14px;font-size:13.5px;"><a href="../../index.html">← Back to Leaderboard</a></div>
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;flex-wrap:wrap;">
      <div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;">
          <span class="badge ${tier.cls}">${tier.text}</span>
          <span class="badge cat-pill">${escapeHtml(v.category)}</span>
          <span style="font-size:12.5px;color:var(--muted);">Audited ${v.audited_at} · Rubric v${v.rubric_version}</span>
        </div>
        <h1>${escapeHtml(v.name)}</h1>
        <p class="lead" style="margin-bottom:12px;">${v.mcp.subtitle}</p>
      </div>
      <div style="background:var(--spruce-950);color:#fff;padding:18px 26px;border-radius:12px;text-align:right;min-width:210px;">
        <div style="font-size:44px;font-weight:800;line-height:1;color:var(--verdant-300);">${v.computed.pct}%</div>
        <div style="font-size:13.5px;color:rgba(255,255,255,0.85);margin-top:4px;">${v.computed.total.toFixed(1)} / 12 CEP workflows</div>
        <div style="font-size:12px;color:rgba(255,255,255,0.6);margin-top:2px;">Messaging Core: ${v.computed.core_pct}% (${v.computed.core_total.toFixed(1)} / 10)</div>
      </div>
    </div>
    <div class="bar-track" style="height:10px;margin:14px 0 0;"><div class="bar-fill" style="width:${((v.computed.total / 12) * 100).toFixed(1)}%"></div></div>
  </section>

  <section class="meta-grid">
    <div class="meta-item"><div class="meta-k">MCP Status</div><div class="meta-v">${escapeHtml(v.mcp.status)}</div></div>
    <div class="meta-item"><div class="meta-k">Endpoint</div><div class="meta-v">${v.mcp.endpoint ? `<code>${escapeHtml(v.mcp.endpoint)}</code>` : 'Not publicly listed'}</div></div>
    <div class="meta-item"><div class="meta-k">Auth &amp; Scopes</div><div class="meta-v">${escapeHtml(v.mcp.auth)}</div></div>
    <div class="meta-item"><div class="meta-k">Agentic Self-Signup</div><div class="meta-v">${v.mcp.agentic_signup ? 'Yes' : 'No'} · CLI: ${v.mcp.has_cli ? 'Yes' : 'No'} · llms.txt: ${v.mcp.has_llms_txt ? 'Yes' : 'No'}</div></div>
  </section>

  <section class="panel" style="padding:16px 20px;border-left:4px solid var(--spruce-700);">
    <strong>Takeaway:</strong> ${v.summary.takeaway}
  </section>

  <section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin-bottom:24px;">
    <div class="panel" style="padding:16px 20px;margin-bottom:0;">
      <h2 style="margin:0 0 10px;font-size:15px;">Strengths</h2>
      <ul style="margin:0;padding-left:18px;font-size:13.5px;color:var(--text);">
        ${v.summary.strengths.map((s) => `<li style="margin-bottom:6px;">${escapeHtml(s)}</li>`).join('')}
      </ul>
    </div>
    <div class="panel" style="padding:16px 20px;margin-bottom:0;">
      <h2 style="margin:0 0 10px;font-size:15px;">Key Gaps</h2>
      <ul style="margin:0;padding-left:18px;font-size:13.5px;color:var(--text);">
        ${v.summary.gaps.map((g) => `<li style="margin-bottom:6px;">${escapeHtml(g)}</li>`).join('')}
      </ul>
    </div>
  </section>

  <section>
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
      <h2 style="margin:0;font-size:20px;">12-Workflow Audit Receipts</h2>
      <a class="btn" href="${REPO_URL}/issues/new?${disputeParams}" target="_blank" rel="noopener">Dispute or Update This Score →</a>
    </div>
    <div class="detail-grid">
      ${workflowsHtml}
    </div>
  </section>

  <section class="panel" style="padding:20px;">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
      <div>
        <h2 style="margin:0 0 4px;font-size:18px;">Shareable Scorecard &amp; Badge</h2>
        <div style="font-size:13px;color:var(--muted);">Auto-rendered from <code>vendors/${v.slug}/scorecard.json</code></div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        ${v.computed.has_card_png ? `<a class="btn btn-primary" href="../../cards/${v.slug}.png" download="${v.slug}-mcp-scorecard.png">Download 2× PNG</a>` : ''}
        <a class="btn" href="../../api/vendors/${v.slug}.json">Raw JSON</a>
      </div>
    </div>
    ${v.computed.has_card_png ? `<img class="card-preview" src="../../cards/${v.slug}.png" alt="${escapeHtml(v.name)} MCP Readiness Scorecard" />` : ''}
    <div style="margin-top:14px;font-size:12.5px;color:var(--muted);">
      <strong>README Badge Markdown:</strong>
      <pre style="margin:6px 0 0;padding:10px 12px;background:var(--surface-alt);border:1px solid var(--border);border-radius:8px;overflow-x:auto;"><code>${escapeHtml(badgeMd)}</code></pre>
    </div>
  </section>`;

  return layout({
    title: `${v.name} (${v.computed.pct}%)`,
    description: `${v.name} MCP Readiness Scorecard: ${v.computed.pct}% (${v.computed.total.toFixed(1)}/12 workflows).`,
    activeNav: '',
    rootPrefix: '../../',
    body,
  });
}

function buildMethodologyPage() {
  const wfRows = rubric.workflows
    .map(
      (w) => `
    <tr>
      <td style="font-weight:700;white-space:nowrap;">${w.code}. ${escapeHtml(w.title)}${w.messaging_core ? '' : ' <span class="badge cat-pill" style="margin-left:4px;">CEP Ext</span>'}</td>
      <td style="font-size:13px;">${escapeHtml(w.criteria.full)}</td>
      <td style="font-size:13px;">${escapeHtml(w.criteria.partial)}</td>
      <td style="font-size:13px;color:var(--muted);">${escapeHtml(w.criteria.none)}</td>
    </tr>`
    )
    .join('\n');

  const body = `
  <section class="hero">
    <div class="kicker">Rubric v${rubric.version} · Published ${rubric.published_at}</div>
    <h1>Methodology &amp; Scoring Rubric</h1>
    <p class="lead">${escapeHtml(rubric.description)}</p>
  </section>

  <section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-bottom:26px;">
    <div class="panel" style="padding:16px 18px;margin-bottom:0;">
      <h3 style="margin:0 0 6px;">Full (1.0) · <span class="chk y" style="vertical-align:middle;">✓</span></h3>
      <p style="margin:0;font-size:13.5px;color:var(--muted);">${escapeHtml(rubric.scoring.full.definition)}</p>
    </div>
    <div class="panel" style="padding:16px 18px;margin-bottom:0;">
      <h3 style="margin:0 0 6px;">Partial (0.5) · <span class="chk p" style="vertical-align:middle;">◐</span></h3>
      <p style="margin:0;font-size:13.5px;color:var(--muted);">${escapeHtml(rubric.scoring.partial.definition)}</p>
    </div>
    <div class="panel" style="padding:16px 18px;margin-bottom:0;">
      <h3 style="margin:0 0 6px;">None (0.0) · <span class="chk n" style="vertical-align:middle;">–</span></h3>
      <p style="margin:0;font-size:13.5px;color:var(--muted);">${escapeHtml(rubric.scoring.none.definition)}</p>
    </div>
  </section>

  <section class="panel" style="overflow-x:auto;">
    <table>
      <thead>
        <tr>
          <th style="min-width:220px;">Workflow</th>
          <th>Full (1.0)</th>
          <th>Partial (0.5)</th>
          <th>None (0.0)</th>
        </tr>
      </thead>
      <tbody>${wfRows}</tbody>
    </table>
  </section>

  <section class="panel" style="padding:20px 24px;">
    <h2 style="margin:0 0 10px;font-size:18px;">Run the Benchmark Locally or Submit a Correction</h2>
    <pre style="margin:0;padding:14px;background:var(--spruce-950);color:var(--verdant-300);border-radius:8px;overflow-x:auto;font-size:13px;">git clone ${REPO_URL}.git
cd mcp-cep-bench
node eval/discover.mjs unitpost.com --write
npm run validate
npm run build</pre>
  </section>`;

  return layout({
    title: 'Methodology',
    description: 'Rubric v1.0.0 criteria for scoring MCP readiness across 12 lifecycle marketing workflows.',
    activeNav: 'methodology',
    rootPrefix: '../',
    body,
  });
}

function main() {
  const vendors = loadVendors();

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, 'cards'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'badges'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'methodology'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'api', 'vendors'), { recursive: true });

  // Copy cards & badges + write vendor pages & static JSON API
  for (const v of vendors) {
    const srcDir = path.join(ROOT, 'vendors', v.slug);
    if (v.computed.has_card_png) {
      fs.copyFileSync(path.join(srcDir, 'card.png'), path.join(DIST, 'cards', `${v.slug}.png`));
    }
    if (v.computed.has_badge_svg) {
      fs.copyFileSync(path.join(srcDir, 'badge.svg'), path.join(DIST, 'badges', `${v.slug}.svg`));
    }

    const vOutDir = path.join(DIST, 'vendors', v.slug);
    fs.mkdirSync(vOutDir, { recursive: true });
    fs.writeFileSync(path.join(vOutDir, 'index.html'), buildVendorPage(v));
    fs.writeFileSync(path.join(DIST, 'api', 'vendors', `${v.slug}.json`), JSON.stringify(v, null, 2) + '\n');
  }

  fs.writeFileSync(path.join(DIST, 'index.html'), buildIndex(vendors));
  fs.writeFileSync(path.join(DIST, 'methodology', 'index.html'), buildMethodologyPage());
  fs.writeFileSync(path.join(DIST, 'api', 'rubric.json'), JSON.stringify(rubric, null, 2) + '\n');
  fs.writeFileSync(
    path.join(DIST, 'api', 'leaderboard.json'),
    JSON.stringify(
      {
        generated_at: new Date().toISOString(),
        rubric_version: rubric.version,
        vendors: vendors.map((v) => ({
          slug: v.slug,
          name: v.name,
          website: v.website,
          category: v.category,
          verification_tier: v.verification_tier,
          audited_at: v.audited_at,
          score: v.computed.total,
          percentage: v.computed.pct,
          messaging_core_score: v.computed.core_total,
          messaging_core_percentage: v.computed.core_pct,
          mcp_status: v.mcp.status,
          mcp_endpoint: v.mcp.endpoint,
          api_ops_count: v.mcp.api_ops_count,
          agentic_signup: v.mcp.agentic_signup,
        })),
      },
      null,
      2
    ) + '\n'
  );

  console.log(`Built static site in site/dist/ (${vendors.length} vendors + methodology + JSON API).`);
}

main();
