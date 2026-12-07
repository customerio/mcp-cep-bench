#!/usr/bin/env node
/**
 * Engagement Bench — Static Site & JSON API Generator
 *
 * Visual direction extracted via ibelick/skills (extract-taste) from customer.io + attio.com:
 * pure white ground, deep evergreen ink, Customer.io verdant-halo pill CTAs, warm ash bands,
 * Attio hairline architectural grids, pastel category chips, and micro-elevated showcase frames.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'site', 'dist');
const SITE_URL = 'https://engagementbench.com';
const REPO_URL = 'https://github.com/customerio/mcp-cep-bench';
const ORG_URL = 'https://github.com/customerio';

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
  if (tier === 'live_verified') return { text: 'Live E2E Verified', cls: 'tier-live' };
  if (tier === 'openapi_verified') return { text: 'OpenAPI Verified', cls: 'tier-openapi' };
  return { text: 'Docs Audited', cls: 'tier-docs' };
}

function catClass(cat) {
  const map = {
    'Full CEP': 'cat-verdant',
    'Notification Infra': 'cat-aqua',
    'Email + SMS': 'cat-purple',
    'Email-only': 'cat-yellow',
    'Marketing Automation': 'cat-pink',
    'CRM & Marketing': 'cat-aqua',
    'CDP / Reverse ETL': 'cat-purple',
    'Email API': 'cat-ash',
  };
  return map[cat] || 'cat-ash';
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
  --taste-ground: #FFFFFF;
  --taste-surface: #FAF9F7;
  --taste-surface-tint: #F4F2EE;
  --taste-ink: #082428;
  --taste-ink-mid: #16444A;
  --taste-ink-soft: #546A6E;
  --taste-line: rgba(8, 36, 40, 0.09);
  --taste-line-strong: rgba(8, 36, 40, 0.16);
  --taste-accent: #0B363B;
  --taste-halo: #C7FBB9;
  --taste-verdant-soft: #EDFCE9;
  --taste-ease: cubic-bezier(0, 0, 0.35, 1);
  --taste-shadow-window: 0 1px 2px rgba(8, 36, 40, 0.05), 0 16px 40px -12px rgba(8, 36, 40, 0.09);
  --taste-shadow-card: 0 1px 2px rgba(8, 36, 40, 0.04), 0 4px 12px -4px rgba(8, 36, 40, 0.05);
}

* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  background: var(--taste-ground);
  color: var(--taste-ink);
  font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  font-size: 16px;
  line-height: 1.48;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
a { color: var(--taste-accent); text-decoration: none; transition: color 0.2s var(--taste-ease); }
a:hover { color: var(--taste-ink); }
code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.85em;
  background: var(--taste-surface-tint);
  color: var(--taste-ink-mid);
  padding: 2px 6px;
  border-radius: 5px;
}

.shell { max-width: 1200px; margin: 0 auto; padding: 0 28px; }
.rail-band {
  border-bottom: 1px solid var(--taste-line);
}
.rail-band.warm {
  background: var(--taste-surface);
}

/* Announcement bar (Attio / Customer.io editorial tone) */
.announcement {
  background: var(--taste-ink);
  color: rgba(255, 255, 255, 0.82);
  font-size: 13px;
  padding: 9px 16px;
  text-align: center;
  letter-spacing: 0.005em;
}
.announcement a {
  color: var(--taste-halo);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* Sticky airy white header */
header.site-header {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--taste-line);
}
.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 70px;
  gap: 20px;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  color: var(--taste-ink);
  font-weight: 700;
  font-size: 17px;
  letter-spacing: -0.02em;
}
.brand-mark {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--taste-accent);
  color: var(--taste-halo);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 0 3px var(--taste-halo);
}
nav.primary-nav {
  display: flex;
  align-items: center;
  gap: 28px;
  font-size: 14.5px;
  font-weight: 500;
}
nav.primary-nav a { color: var(--taste-ink-soft); }
nav.primary-nav a:hover, nav.primary-nav a.active { color: var(--taste-ink); }
.header-actions { display: flex; align-items: center; gap: 10px; }

/* Signature Customer.io Pill Buttons */
.btn-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 10px 22px;
  border-radius: 9999px;
  font-size: 14.5px;
  font-weight: 600;
  cursor: pointer;
  border: 1.5px solid transparent;
  transition: all 0.2s var(--taste-ease);
  white-space: nowrap;
}
.btn-pill.primary {
  background: var(--taste-accent);
  color: #FFFFFF;
  box-shadow: 0 0 0 4px var(--taste-halo);
}
.btn-pill.primary:hover {
  background: var(--taste-ink);
  color: #FFFFFF;
  box-shadow: 0 0 0 5px #B6F7A4;
}
.btn-pill.outline {
  background: #FFFFFF;
  color: var(--taste-ink);
  border-color: var(--taste-accent);
}
.btn-pill.outline:hover {
  background: var(--taste-surface);
}
.btn-pill.sm {
  padding: 7px 15px;
  font-size: 13px;
  box-shadow: none;
}
.btn-pill.sm.primary {
  box-shadow: 0 0 0 3px var(--taste-halo);
}
.btn-soft {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 600;
  background: #FFFFFF;
  color: var(--taste-ink);
  border: 1px solid var(--taste-line-strong);
  transition: all 0.2s var(--taste-ease);
  cursor: pointer;
}
.btn-soft:hover {
  background: var(--taste-surface);
  border-color: var(--taste-accent);
}

/* Editorial Hero */
.hero {
  padding: 68px 0 52px;
  text-align: center;
}
.eyebrow-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 9999px;
  background: var(--taste-surface);
  border: 1px solid var(--taste-line-strong);
  font-size: 13px;
  font-weight: 600;
  color: var(--taste-ink-mid);
  margin-bottom: 22px;
}
.eyebrow-dot {
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  background: #1AA66B;
  box-shadow: 0 0 0 3px rgba(26, 166, 107, 0.2);
}
.hero h1 {
  font-size: clamp(40px, 5.2vw, 66px);
  font-weight: 500;
  line-height: 1.04;
  letter-spacing: -0.028em;
  color: var(--taste-ink);
  max-width: 880px;
  margin: 0 auto 20px;
}
.hero h1 em {
  font-family: 'Instrument Serif', Georgia, serif;
  font-style: italic;
  font-weight: 400;
  font-size: 1.08em;
  color: var(--taste-ink-mid);
}
.hero .lead {
  font-size: 19px;
  line-height: 1.5;
  color: var(--taste-ink-soft);
  max-width: 650px;
  margin: 0 auto 30px;
  font-weight: 400;
}
.hero-cta {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  justify-content: center;
  margin-bottom: 18px;
}
.hero-trust {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 20px;
  font-size: 13px;
  color: var(--taste-ink-soft);
  margin-top: 8px;
}
.hero-trust span { display: inline-flex; align-items: center; gap: 6px; }

/* Attio / Customer.io Hairline Architectural Stat Strip */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  border-top: 1px solid var(--taste-line);
  border-left: 1px solid var(--taste-line);
  background: #FFFFFF;
}
.stat-cell {
  padding: 24px 26px;
  border-right: 1px solid var(--taste-line);
  border-bottom: 1px solid var(--taste-line);
  text-align: left;
}
.stat-cell .num {
  font-size: 30px;
  font-weight: 600;
  letter-spacing: -0.025em;
  color: var(--taste-ink);
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.stat-cell .lbl {
  font-size: 13.5px;
  color: var(--taste-ink-soft);
  margin-top: 4px;
}

/* Two-tone editorial section headers (Attio signature) */
.section-head {
  padding: 56px 0 26px;
}
.section-tag {
  display: inline-block;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--taste-ink-mid);
  background: var(--taste-verdant-soft);
  padding: 4px 10px;
  border-radius: 6px;
  margin-bottom: 12px;
}
.section-head h2 {
  font-size: clamp(26px, 3.2vw, 38px);
  font-weight: 500;
  line-height: 1.14;
  letter-spacing: -0.022em;
  margin: 0;
  max-width: 780px;
}
.section-head h2 .muted {
  color: var(--taste-ink-soft);
  font-weight: 400;
}

/* Attio-inspired Micro-Elevated Showcase Window */
.window-frame {
  background: #FFFFFF;
  border: 1px solid var(--taste-line-strong);
  border-radius: 16px;
  box-shadow: var(--taste-shadow-window);
  overflow: hidden;
  margin-bottom: 48px;
}
.window-toolbar {
  padding: 16px 22px;
  background: var(--taste-surface);
  border-bottom: 1px solid var(--taste-line);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.toolbar-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.seg-control {
  display: inline-flex;
  background: var(--taste-surface-tint);
  padding: 3px;
  border-radius: 10px;
  border: 1px solid var(--taste-line);
}
.seg-control button {
  border: none;
  background: transparent;
  padding: 7px 14px;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 600;
  color: var(--taste-ink-soft);
  cursor: pointer;
  transition: all 0.2s var(--taste-ease);
}
.seg-control button.active {
  background: #FFFFFF;
  color: var(--taste-ink);
  box-shadow: 0 1px 3px rgba(8, 36, 40, 0.1);
}
.search-box {
  padding: 8px 14px;
  border-radius: 9px;
  border: 1px solid var(--taste-line-strong);
  background: #FFFFFF;
  color: var(--taste-ink);
  font-size: 13.5px;
  min-width: 260px;
  outline: none;
  transition: border-color 0.2s var(--taste-ease);
}
.search-box:focus { border-color: var(--taste-accent); }
.filter-pills { display: flex; flex-wrap: wrap; gap: 6px; }
.fpill {
  padding: 5px 12px;
  border-radius: 9999px;
  font-size: 12.5px;
  font-weight: 600;
  border: 1px solid var(--taste-line-strong);
  background: #FFFFFF;
  color: var(--taste-ink-soft);
  cursor: pointer;
  transition: all 0.18s var(--taste-ease);
}
.fpill:hover { border-color: var(--taste-accent); color: var(--taste-ink); }
.fpill.active { background: var(--taste-accent); color: #FFFFFF; border-color: var(--taste-accent); }

/* Leaderboard Table */
table.bench { width: 100%; border-collapse: collapse; }
table.bench th {
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.055em;
  color: var(--taste-ink-soft);
  padding: 13px 20px;
  text-align: left;
  border-bottom: 1px solid var(--taste-line);
  background: #FFFFFF;
}
table.bench td {
  padding: 16px 20px;
  border-bottom: 1px solid var(--taste-line);
  vertical-align: middle;
}
table.bench tbody tr { transition: background 0.15s var(--taste-ease); }
table.bench tbody tr:hover { background: var(--taste-surface); }
table.bench tbody tr:last-child td { border-bottom: none; }

.rank-num {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--taste-ink-soft);
  font-variant-numeric: tabular-nums;
  width: 48px;
}
.v-name {
  font-size: 15.5px;
  font-weight: 600;
  color: var(--taste-ink);
  display: inline-block;
  margin-bottom: 2px;
}
.v-arch { font-size: 12.5px; color: var(--taste-ink-soft); }

.score-wrap { min-width: 195px; }
.score-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; }
.score-pct { font-size: 17px; font-weight: 700; color: var(--taste-ink); font-variant-numeric: tabular-nums; }
.score-frac { font-size: 12px; color: var(--taste-ink-soft); font-variant-numeric: tabular-nums; }
.meter-track { width: 100%; height: 8px; background: var(--taste-surface-tint); border-radius: 9999px; overflow: hidden; }
.meter-fill { height: 100%; background: var(--taste-accent); border-radius: 9999px; transition: width 0.25s var(--taste-ease); }
tr.top-row .meter-fill { background: linear-gradient(90deg, #0B363B 0%, #166558 100%); }

/* Pastel editorial pills (Customer.io palette) */
.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 9999px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.cat-verdant { background: #E9FBE4; color: #0B4A2D; }
.cat-aqua { background: #E7F8FA; color: #0E4B55; }
.cat-purple { background: #F1EEFE; color: #402C7A; }
.cat-yellow { background: #FFF6DC; color: #7C4A03; }
.cat-pink { background: #FDEEF7; color: #7A2352; }
.cat-ash { background: #F2F0EC; color: #495254; }

.tier-openapi { background: #EDFCE9; color: #0B4F2C; border: 1px solid #C2EFC0; }
.tier-live { background: var(--taste-accent); color: var(--taste-halo); }
.tier-docs { background: var(--taste-surface); color: var(--taste-ink-soft); border: 1px solid var(--taste-line-strong); }

.gap-mcp { background: #FEF2F2; color: #991B1B; }
.gap-product { background: #F4F2EE; color: #4A5456; }
.gap-auth { background: #FFF6DC; color: #8A450A; }
.gap-beta { background: #EEF2FF; color: #3730A3; }

.chk {
  width: 24px;
  height: 24px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12.5px;
  font-weight: 700;
  flex-shrink: 0;
}
.chk.y { background: var(--taste-accent); color: var(--taste-halo); }
.chk.p { background: #FFF6DC; color: #8B430C; border: 1px solid #EED083; }
.chk.n { background: var(--taste-surface); color: #B9C0C2; border: 1px solid var(--taste-line); }

/* Matrix */
.matrix-scroll { overflow-x: auto; }
table.matrix { width: 100%; border-collapse: collapse; }
table.matrix th, table.matrix td {
  padding: 11px 8px;
  text-align: center;
  border-bottom: 1px solid var(--taste-line);
  font-size: 12px;
}
table.matrix th {
  background: var(--taste-surface);
  color: var(--taste-ink-soft);
  font-weight: 600;
  line-height: 1.3;
}
table.matrix th:first-child, table.matrix td:first-child {
  text-align: left;
  padding-left: 20px;
  min-width: 190px;
  position: sticky;
  left: 0;
  background: #FFFFFF;
  border-right: 1px solid var(--taste-line);
}
table.matrix th:first-child { background: var(--taste-surface); }
table.matrix tbody tr:hover td { background: var(--taste-surface); }

/* Warm Dark Editorial Request Band (Customer.io inverse section) */
.dark-band {
  background: var(--taste-ink);
  background-image: radial-gradient(rgba(199, 251, 185, 0.09) 1px, transparent 1px);
  background-size: 24px 24px;
  color: #FFFFFF;
  padding: 64px 0;
}
.dark-card {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 18px;
  padding: 36px 40px;
}
.dark-card h2 {
  font-size: clamp(26px, 3vw, 36px);
  font-weight: 500;
  letter-spacing: -0.02em;
  margin: 0 0 10px;
  color: #FFFFFF;
}
.dark-card p {
  color: rgba(255, 255, 255, 0.76);
  max-width: 660px;
  margin: 0 0 24px;
  font-size: 16px;
}
.req-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 12px;
  align-items: end;
}
.req-form label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.72);
  margin-bottom: 6px;
}
.req-form input {
  width: 100%;
  padding: 11px 14px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.07);
  color: #FFFFFF;
  font-size: 14.5px;
  outline: none;
}
.req-form input:focus { border-color: var(--taste-halo); }
.req-form input::placeholder { color: rgba(255, 255, 255, 0.42); }
.btn-halo {
  background: var(--taste-halo);
  color: var(--taste-ink);
  border: none;
  padding: 12px 22px;
  border-radius: 9999px;
  font-weight: 700;
  font-size: 14.5px;
  cursor: pointer;
  transition: transform 0.18s var(--taste-ease), filter 0.18s var(--taste-ease);
}
.btn-halo:hover { filter: brightness(0.95); }

/* Detail pages */
.detail-hero {
  padding: 44px 0 36px;
  border-bottom: 1px solid var(--taste-line);
}
.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-bottom: 36px;
}
.wf-card {
  background: #FFFFFF;
  border: 1px solid var(--taste-line-strong);
  border-radius: 12px;
  padding: 18px 20px;
  display: flex;
  gap: 14px;
  box-shadow: var(--taste-shadow-card);
}
.wf-card h3 { margin: 0 0 5px; font-size: 15px; font-weight: 600; color: var(--taste-ink); }
.wf-note { font-size: 13.5px; color: var(--taste-ink-mid); margin: 0 0 8px; }
.wf-receipt {
  font-size: 12.5px;
  color: var(--taste-ink-soft);
  margin: 0;
  border-top: 1px solid var(--taste-line);
  padding-top: 8px;
}
.card-preview {
  width: 100%;
  border-radius: 12px;
  border: 1px solid var(--taste-line-strong);
  display: block;
}

footer.site-footer {
  background: var(--taste-surface);
  border-top: 1px solid var(--taste-line);
  padding: 32px 0 44px;
  font-size: 13.5px;
  color: var(--taste-ink-soft);
}

@media (max-width: 860px) {
  .stat-grid { grid-template-columns: repeat(2, 1fr); }
  .detail-grid { grid-template-columns: 1fr; }
  .hide-mobile { display: none; }
  nav.primary-nav { display: none; }
  .dark-card { padding: 26px 22px; }
}
`;

function stripHtml(str) {
  return String(str ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
}

function layout({ title, description, keywords, activeNav, canonicalPath, mdPath, ogImage, jsonLd, body }) {
  const ogImg = ogImage || `${SITE_URL}/cards/customerio.png`;
  const canonicalUrl = `${SITE_URL}${canonicalPath || '/'}`;
  const mdUrl = `${SITE_URL}${mdPath || '/index.md'}`;
  const kwTag = keywords ? `\n  <meta name="keywords" content="${escapeHtml(keywords)}" />` : '';
  const ldScript = jsonLd
    ? `\n  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />${kwTag}
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" type="text/markdown" href="${escapeHtml(mdUrl)}" title="Markdown version" />
  <link rel="describedby" type="text/markdown" href="${SITE_URL}/llms.txt" title="LLM site index" />
  <link rel="api-catalog" type="application/linkset+json" href="${SITE_URL}/.well-known/api-catalog" />
  <link rel="ai-catalog" type="application/json" href="${SITE_URL}/.well-known/ai-catalog.json" />
  <meta name="agent:instructions" content="Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown." />
  <meta name="agent:endpoint" content="${SITE_URL}/.well-known/search?q={query}" />
  <meta name="agent:method" content="GET" />
  <meta name="agent:documentation" content="https://developers.cloudflare.com/ai-search/how-to/search-for-agents/" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(ogImg)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImg)}" />${ldScript}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>${SHARED_CSS}</style>
</head>
<body>
  <div class="announcement">
    Open, receipt-backed MCP benchmark (Rubric v${rubric.version} · Docs &amp; OpenAPI audit) · Maintained by <a href="https://customer.io">Customer.io</a> · <a href="${REPO_URL}">Audit or submit a PR on GitHub →</a>
  </div>
  <header class="site-header">
    <div class="shell header-inner">
      <a class="brand" href="/">
        <span class="brand-mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="9" width="3" height="5" rx="1" fill="currentColor"/><rect x="6.5" y="5.5" width="3" height="8.5" rx="1" fill="currentColor"/><rect x="11" y="2" width="3" height="12" rx="1" fill="currentColor"/></svg>
        </span>
        <span>Engagement Bench</span>
      </a>
      <nav class="primary-nav">
        <a href="/" class="${activeNav === 'home' ? 'active' : ''}">Leaderboard</a>
        <a href="/methodology" class="${activeNav === 'methodology' ? 'active' : ''}">Methodology</a>
        <a href="/developers" class="${activeNav === 'developers' ? 'active' : ''}">Developers &amp; API</a>
        <a href="/mcp" class="${activeNav === 'mcp' ? 'active' : ''}">MCP Server</a>
        <a href="${ORG_URL}" target="_blank" rel="noopener">GitHub</a>
      </nav>
      <div class="header-actions">
        <a class="btn-pill sm primary" href="/#request">Request a vendor</a>
      </div>
    </div>
  </header>
  ${body}
  <footer class="site-footer">
    <div class="shell" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:14px;align-items:center;">
      <div>
        <strong style="color:var(--taste-ink);">Engagement Bench</strong> · MIT Licensed · Rubric v${rubric.version} ·
        <a href="/developers">Developer Portal</a> · <a href="/mcp">MCP Server</a> · <a href="/llms.txt">llms.txt</a> · <a href="/openapi.json">openapi.json</a> · <a href="${ORG_URL}" target="_blank" rel="noopener">GitHub Org</a>
      </div>
      <div>
        Think a score is wrong or outdated? <a href="${REPO_URL}/issues/new?template=score-correction.yml" style="font-weight:600;">Open a receipt-backed correction →</a>
      </div>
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
      <tr class="vendor-row ${idx === 0 ? 'top-row' : ''}"
          data-category="${escapeHtml(v.category)}"
          data-search="${escapeHtml((v.name + ' ' + v.category + ' ' + v.mcp.architecture + ' ' + v.mcp.auth).toLowerCase())}"
          data-cep-score="${v.computed.total}"
          data-cep-pct="${v.computed.pct}"
          data-core-score="${v.computed.core_total}"
          data-core-pct="${v.computed.core_pct}">
        <td class="rank-num">#${idx + 1}</td>
        <td>
          <a class="v-name" href="/vendors/${v.slug}">${escapeHtml(v.name)}</a>
          <div class="v-arch">${escapeHtml(v.mcp.architecture)}</div>
        </td>
        <td class="hide-mobile"><span class="chip ${catClass(v.category)}">${escapeHtml(v.category)}</span></td>
        <td class="score-wrap">
          <div class="score-head">
            <span class="score-pct" data-score-pct>${v.computed.pct}%</span>
            <span class="score-frac" data-score-frac>${v.computed.total.toFixed(1)} / 12</span>
          </div>
          <div class="meter-track"><div class="meter-fill" data-score-bar style="width:${((v.computed.total / 12) * 100).toFixed(1)}%"></div></div>
        </td>
        <td class="hide-mobile"><span class="chip ${tier.cls}">${tier.text}</span></td>
        <td class="hide-mobile" style="font-size:13px;color:var(--taste-ink-soft);">${opsTxt}${v.mcp.agentic_signup ? ' · <strong style="color:var(--taste-accent);">Agent Signup</strong>' : ''}</td>
        <td style="text-align:right;white-space:nowrap;">
          <a class="btn-soft" href="/vendors/${v.slug}">Receipts →</a>
        </td>
      </tr>`;
    })
    .join('\n');

  const matrixHeader = rubric.workflows
    .map((w) => `<th title="${escapeHtml(w.title)}"><span style="display:block;font-size:10.5px;opacity:0.7;">${w.code}</span>${escapeHtml(w.short_title)}</th>`)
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
      return `<tr><td><a href="/vendors/${v.slug}" style="font-weight:600;color:var(--taste-ink);">${escapeHtml(v.name)}</a> <span style="color:var(--taste-ink-soft);font-size:11.5px;">(${v.computed.pct}%)</span></td>${cells}</tr>`;
    })
    .join('\n');

  const body = `
  <div class="rail-band">
    <div class="shell hero">
      <div class="eyebrow-pill">
        <span class="eyebrow-dot"></span>
        <span>December 2026 Docs &amp; OpenAPI Audit · Rubric v${rubric.version}</span>
      </div>
      <h1>Which engagement platforms actually work for <em style="white-space:nowrap;">AI agents?</em></h1>
      <p class="lead">
        An open, receipt-backed benchmark measuring how many of 12 core lifecycle marketing &amp; messaging workflows an AI agent can run through each vendor’s official MCP server.
      </p>
      <div class="hero-cta">
        <a class="btn-pill primary" href="#leaderboard">Explore the rankings</a>
        <a class="btn-pill outline" href="#request">Request a vendor eval</a>
      </div>
      <div class="hero-trust">
        <span>✓ Every score cites a live OpenAPI op, MCP tool, or doc quote</span>
        <span>✓ Product gaps separated from MCP gaps</span>
        <span>✓ Open to vendor PRs</span>
      </div>
    </div>
  </div>

  <div class="rail-band warm">
    <div class="shell" style="padding-top:0;padding-bottom:0;">
      <div class="stat-grid">
        <div class="stat-cell"><div class="num">${vendors.length}</div><div class="lbl">Platforms evaluated</div></div>
        <div class="stat-cell"><div class="num">${openapiCount}</div><div class="lbl">Direct OpenAPI-verified</div></div>
        <div class="stat-cell"><div class="num">${signupCount}</div><div class="lbl">Support agentic signup</div></div>
        <div class="stat-cell"><div class="num">12</div><div class="lbl">Core lifecycle workflows</div></div>
      </div>
    </div>
  </div>

  <main class="shell">
    <section id="leaderboard">
      <div class="section-head">
        <span class="section-tag">Leaderboard</span>
        <h2>Compare official MCP readiness. <span class="muted">Switch between full CEP (12) and messaging-only (10).</span></h2>
      </div>

      <div class="window-frame">
        <div class="window-toolbar">
          <div class="toolbar-row">
            <div class="seg-control" role="group" aria-label="Score Mode">
              <button type="button" class="active" data-mode="cep">Full CEP (12 workflows)</button>
              <button type="button" data-mode="core">Messaging Core (10 workflows)</button>
            </div>
            <input id="searchInput" class="search-box" type="search" placeholder="Search vendor, OAuth, architecture..." />
          </div>
          <div class="filter-pills" id="categoryPills">
            ${categories.map((c, i) => `<button type="button" class="fpill ${i === 0 ? 'active' : ''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}
          </div>
        </div>
        <div style="overflow-x:auto;">
          <table class="bench">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Platform</th>
                <th class="hide-mobile">Category</th>
                <th>Rubric Score</th>
                <th class="hide-mobile">Verification</th>
                <th class="hide-mobile">Surface</th>
                <th></th>
              </tr>
            </thead>
            <tbody id="leaderboardBody">
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section id="matrix" style="padding-bottom:56px;">
      <div class="section-head" style="padding-top:16px;">
        <span class="section-tag">Audit Matrix</span>
        <h2>Inspect every workflow cell. <span class="muted">Hover any badge for its exact receipt or click a vendor for full evidence.</span></h2>
      </div>
      <div class="window-frame matrix-scroll" style="margin-bottom:0;">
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
  </main>

  <section class="dark-band" id="request">
    <div class="shell">
      <div class="dark-card">
        <h2>Ask us to benchmark another vendor</h2>
        <p>
          Enter any customer engagement, email, SMS, or messaging platform domain. We’ll open a structured evaluation request on GitHub where our automated workflow probes its OpenAPI spec and MCP discovery endpoints and opens a draft scorecard PR.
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
            <button class="btn-halo" type="submit">Request Eval on GitHub →</button>
          </div>
        </form>
      </div>
    </div>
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
          r.querySelector('.rank-num').textContent = '#' + (i + 1);
          const score = parseFloat(currentMode === 'cep' ? r.dataset.cepScore : r.dataset.coreScore);
          const denom = currentMode === 'cep' ? 12 : 10;
          const pct = currentMode === 'cep' ? r.dataset.cepPct : r.dataset.corePct;
          r.querySelector('[data-score-pct]').textContent = pct + '%';
          r.querySelector('[data-score-frac]').textContent = score.toFixed(1) + ' / ' + denom;
          r.querySelector('[data-score-bar]').style.width = ((score / denom) * 100).toFixed(1) + '%';
          tbody.appendChild(r);
        });
      }

      document.querySelectorAll('.seg-control button').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.seg-control button').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          currentMode = btn.dataset.mode;
          apply();
        });
      });

      document.querySelectorAll('#categoryPills .fpill').forEach((pill) => {
        pill.addEventListener('click', () => {
          document.querySelectorAll('#categoryPills .fpill').forEach((p) => p.classList.remove('active'));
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

      // Progressive WebMCP registration for agentic browsers
      if (typeof navigator !== 'undefined' && navigator.modelContext && typeof navigator.modelContext.registerTool === 'function') {
        try {
          navigator.modelContext.registerTool({
            name: 'list_vendors',
            description: 'Return the Engagement Bench leaderboard of customer engagement platforms scored against the 12-workflow MCP readiness rubric.',
            inputSchema: {
              type: 'object',
              properties: {
                category: { type: 'string', description: 'Optional category filter (e.g. Full CEP, Email + SMS, Email-only, Notification Infra)' }
              }
            },
            execute: async (input = {}) => {
              const res = await fetch('/api/leaderboard.json');
              const data = await res.json();
              if (input.category) {
                data.vendors = data.vendors.filter((v) => v.category.toLowerCase() === input.category.toLowerCase());
              }
              return data;
            }
          });
          navigator.modelContext.registerTool({
            name: 'get_vendor_scorecard',
            description: 'Fetch the complete 12-workflow MCP scorecard with verifiable receipts for a single vendor slug (e.g. customerio, knock, unitpost, loops, braze, klaviyo).',
            inputSchema: {
              type: 'object',
              required: ['slug'],
              properties: {
                slug: { type: 'string', description: 'Vendor slug from list_vendors' }
              }
            },
            execute: async ({ slug }) => {
              const res = await fetch('/api/vendors/' + encodeURIComponent(slug) + '.json');
              if (!res.ok) return { error: 'Vendor not found', slug };
              return await res.json();
            }
          });
        } catch (_) {}
      }
    })();
  </script>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'Engagement Bench',
        url: SITE_URL,
        sameAs: [ORG_URL, REPO_URL],
        knowsAbout: [
          'MCP readiness benchmark',
          'Customer Engagement Platform benchmark',
          'Model Context Protocol',
          'Lifecycle marketing automation',
          'Engagement Bench API',
        ],
      },
      {
        '@type': 'WebSite',
        name: 'Engagement Bench',
        alternateName: 'Engagement Bench MCP Readiness Benchmark',
        url: SITE_URL,
        description: rubric.description,
      },
      {
        '@type': 'Service',
        name: 'Engagement Bench MCP Readiness Benchmark & API',
        serviceType: 'MCP readiness benchmark',
        provider: { '@type': 'Organization', name: 'Customer.io', url: 'https://customer.io' },
        url: SITE_URL,
        offers: {
          '@type': 'Offer',
          name: 'Engagement Bench Open Data API & MCP Server',
          price: '0',
          priceCurrency: 'USD',
          url: `${SITE_URL}/developers`,
        },
      },
      {
        '@type': 'Dataset',
        name: `Engagement Bench — MCP Readiness Benchmark (Rubric v${rubric.version})`,
        description: rubric.description,
        keywords: [
          'Engagement Bench',
          'MCP readiness benchmark',
          'customer engagement platform benchmark',
          'Engagement Bench API',
          'MCP server benchmark',
        ],
        url: SITE_URL,
        license: 'https://opensource.org/licenses/MIT',
        version: rubric.version,
        dateModified: rubric.published_at,
        creator: { '@type': 'Organization', name: 'Customer.io', url: 'https://customer.io' },
        distribution: [
          { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${SITE_URL}/api/leaderboard.json` },
          { '@type': 'DataDownload', encodingFormat: 'text/markdown', contentUrl: `${SITE_URL}/llms-full.txt` },
        ],
      },
    ],
  };

  return layout({
    title: 'Engagement Bench — MCP Readiness Benchmark & API for Customer Engagement Platforms',
    description: 'Engagement Bench is an open, receipt-backed MCP readiness benchmark & API evaluating how well Customer Engagement & Messaging Platforms work for AI agents.',
    keywords: 'Engagement Bench, MCP readiness benchmark, customer engagement platform benchmark, Engagement Bench API, MCP server benchmark, lifecycle marketing MCP',
    activeNav: 'home',
    canonicalPath: '/',
    mdPath: '/index.md',
    jsonLd,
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
            ${gb ? `<span class="chip ${gb.cls}">${gb.text}</span>` : ''}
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

  const badgeMd = `[![MCP Readiness](${SITE_URL}/badges/${v.slug}.svg)](${SITE_URL}/vendors/${v.slug})`;

  const body = `
  <div class="rail-band warm">
    <div class="shell detail-hero" style="border-bottom:none;">
      <div style="margin-bottom:16px;font-size:13.5px;font-weight:600;"><a href="/">← All platforms</a></div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px;flex-wrap:wrap;">
        <div style="max-width:740px;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px;">
            <span class="chip ${tier.cls}">${tier.text}</span>
            <span class="chip ${catClass(v.category)}">${escapeHtml(v.category)}</span>
            <span style="font-size:13px;color:var(--taste-ink-soft);">Audited ${v.audited_at} · Rubric v${v.rubric_version} (docs/OpenAPI surface)</span>
          </div>
          <h1 style="font-size:clamp(34px,4.5vw,52px);font-weight:500;letter-spacing:-0.025em;line-height:1.06;margin:0 0 12px;">${escapeHtml(v.name)}</h1>
          <p style="font-size:16.5px;color:var(--taste-ink-soft);margin:0;">${v.mcp.subtitle}</p>
        </div>
        <div style="background:var(--taste-ink);color:#FFFFFF;padding:20px 28px;border-radius:14px;text-align:right;min-width:224px;box-shadow:var(--taste-shadow-card);">
          <div style="font-size:48px;font-weight:700;line-height:1;color:var(--taste-halo);font-variant-numeric:tabular-nums;">${v.computed.pct}%</div>
          <div style="font-size:13.5px;color:rgba(255,255,255,0.88);margin-top:6px;font-weight:600;">${v.computed.total.toFixed(1)} / 12 rubric workflows</div>
          <div style="font-size:12px;color:rgba(255,255,255,0.62);margin-top:2px;">Messaging Core: ${v.computed.core_pct}% (${v.computed.core_total.toFixed(1)} / 10)</div>
        </div>
      </div>
      <div class="meter-track" style="height:10px;margin-top:24px;background:rgba(8,36,40,0.08);"><div class="meter-fill" style="width:${((v.computed.total / 12) * 100).toFixed(1)}%"></div></div>
    </div>
  </div>

  <div class="rail-band">
    <div class="shell" style="padding-top:0;padding-bottom:0;">
      <div class="stat-grid">
        <div class="stat-cell"><div class="lbl" style="margin-top:0;margin-bottom:4px;font-weight:700;text-transform:uppercase;font-size:11px;letter-spacing:0.05em;">MCP Status</div><div style="font-size:15px;font-weight:600;">${escapeHtml(v.mcp.status)}</div></div>
        <div class="stat-cell"><div class="lbl" style="margin-top:0;margin-bottom:4px;font-weight:700;text-transform:uppercase;font-size:11px;letter-spacing:0.05em;">Endpoint</div><div style="font-size:14px;font-weight:600;word-break:break-word;">${v.mcp.endpoint ? `<code>${escapeHtml(v.mcp.endpoint)}</code>` : 'Not publicly listed'}</div></div>
        <div class="stat-cell"><div class="lbl" style="margin-top:0;margin-bottom:4px;font-weight:700;text-transform:uppercase;font-size:11px;letter-spacing:0.05em;">Auth &amp; Scopes</div><div style="font-size:14px;font-weight:600;">${escapeHtml(v.mcp.auth)}</div></div>
        <div class="stat-cell"><div class="lbl" style="margin-top:0;margin-bottom:4px;font-weight:700;text-transform:uppercase;font-size:11px;letter-spacing:0.05em;">Ecosystem</div><div style="font-size:14px;font-weight:600;">Signup: ${v.mcp.agentic_signup ? 'Yes' : 'No'} · CLI: ${v.mcp.has_cli ? 'Yes' : 'No'} · llms.txt: ${v.mcp.has_llms_txt ? 'Yes' : 'No'}</div></div>
      </div>
    </div>
  </div>

  <main class="shell" style="padding-top:36px;padding-bottom:56px;">
    <div style="background:var(--taste-surface);border:1px solid var(--taste-line-strong);border-left:4px solid var(--taste-accent);border-radius:12px;padding:18px 22px;margin-bottom:24px;font-size:15px;">
      <strong>Editorial Takeaway:</strong> ${v.summary.takeaway}
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:16px;margin-bottom:36px;">
      <div style="background:#FFFFFF;border:1px solid var(--taste-line-strong);border-radius:12px;padding:20px 24px;box-shadow:var(--taste-shadow-card);">
        <h2 style="margin:0 0 12px;font-size:15.5px;color:var(--taste-ink);">Strengths</h2>
        <ul style="margin:0;padding-left:18px;font-size:14px;color:var(--taste-ink-mid);">
          ${v.summary.strengths.map((s) => `<li style="margin-bottom:7px;">${escapeHtml(s)}</li>`).join('')}
        </ul>
      </div>
      <div style="background:#FFFFFF;border:1px solid var(--taste-line-strong);border-radius:12px;padding:20px 24px;box-shadow:var(--taste-shadow-card);">
        <h2 style="margin:0 0 12px;font-size:15.5px;color:var(--taste-ink);">Key Gaps</h2>
        <ul style="margin:0;padding-left:18px;font-size:14px;color:var(--taste-ink-mid);">
          ${v.summary.gaps.map((g) => `<li style="margin-bottom:7px;">${escapeHtml(g)}</li>`).join('')}
        </ul>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
      <h2 style="margin:0;font-size:24px;font-weight:500;letter-spacing:-0.02em;">12-Workflow Audit Receipts</h2>
      <a class="btn-soft" href="${REPO_URL}/issues/new?${disputeParams}" target="_blank" rel="noopener">Dispute or update this score →</a>
    </div>
    <div class="detail-grid">
      ${workflowsHtml}
    </div>

    <div class="window-frame" style="padding:24px 28px;margin-bottom:0;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;margin-bottom:18px;">
        <div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:600;">Shareable Scorecard &amp; README Badge</h2>
          <div style="font-size:13.5px;color:var(--taste-ink-soft);">Auto-rendered 2× Retina PNG from <code>vendors/${v.slug}/scorecard.json</code></div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          ${v.computed.has_card_png ? `<a class="btn-pill sm primary" href="/cards/${v.slug}.png" download="${v.slug}-mcp-scorecard.png">Download 2× PNG</a>` : ''}
          <a class="btn-soft" href="/api/vendors/${v.slug}.json">Raw JSON</a>
        </div>
      </div>
      ${v.computed.has_card_png ? `<img class="card-preview" src="/cards/${v.slug}.png" alt="${escapeHtml(v.name)} MCP Readiness Scorecard" />` : ''}
      <div style="margin-top:16px;font-size:13px;color:var(--taste-ink-soft);">
        <strong>Embed Badge in README:</strong>
        <pre style="margin:8px 0 0;padding:12px 14px;background:var(--taste-surface);border:1px solid var(--taste-line-strong);border-radius:10px;overflow-x:auto;"><code>${escapeHtml(badgeMd)}</code></pre>
      </div>
    </div>
  </main>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: `${v.name} MCP Readiness Scorecard (${v.computed.pct}%)`,
    description: stripHtml(v.summary.takeaway),
    url: `${SITE_URL}/vendors/${v.slug}`,
    dateModified: v.audited_at,
    author: { '@type': 'Organization', name: 'Engagement Bench', url: SITE_URL },
    about: {
      '@type': 'SoftwareApplication',
      name: v.name,
      url: v.website,
      applicationCategory: v.category,
    },
  };

  return layout({
    title: `${v.name} (${v.computed.pct}%) — Engagement Bench`,
    description: `${v.name} scored ${v.computed.pct}% (${v.computed.total.toFixed(1)}/12 workflows) on Engagement Bench Rubric v${v.rubric_version}.`,
    activeNav: '',
    canonicalPath: `/vendors/${v.slug}`,
    mdPath: `/vendors/${v.slug}.md`,
    ogImage: `${SITE_URL}/cards/${v.slug}.png`,
    jsonLd,
    body,
  });
}

function buildMethodologyPage() {
  const wfRows = rubric.workflows
    .map(
      (w) => `
    <tr>
      <td style="font-weight:600;white-space:nowrap;color:var(--taste-ink);">${w.code}. ${escapeHtml(w.title)}${w.messaging_core ? '' : ' <span class="chip cat-ash" style="margin-left:6px;">CEP Ext</span>'}</td>
      <td style="font-size:13.5px;color:var(--taste-ink-mid);">${escapeHtml(w.criteria.full)}</td>
      <td style="font-size:13.5px;color:var(--taste-ink-mid);">${escapeHtml(w.criteria.partial)}</td>
      <td style="font-size:13.5px;color:var(--taste-ink-soft);">${escapeHtml(w.criteria.none)}</td>
    </tr>`
    )
    .join('\n');

  const body = `
  <div class="rail-band warm">
    <div class="shell hero" style="text-align:left;padding:52px 0 42px;">
      <div class="eyebrow-pill"><span class="eyebrow-dot"></span><span>Rubric v${rubric.version} · Published ${rubric.published_at}</span></div>
      <h1 style="margin:0 0 14px;max-width:780px;">Methodology &amp; <em>Scoring Rubric</em></h1>
      <p class="lead" style="margin:0;">${escapeHtml(rubric.description)} Scores reflect docs &amp; OpenAPI surface audits unless explicitly badged as <strong>Live E2E Verified</strong>.</p>
    </div>
  </div>

  <main class="shell" style="padding-top:36px;padding-bottom:64px;">
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:16px;margin-bottom:32px;">
      <div style="background:#FFFFFF;border:1px solid var(--taste-line-strong);border-radius:12px;padding:20px 22px;box-shadow:var(--taste-shadow-card);">
        <h3 style="margin:0 0 8px;display:flex;align-items:center;gap:8px;"><span class="chk y">✓</span> Full (1.0)</h3>
        <p style="margin:0;font-size:14px;color:var(--taste-ink-soft);">${escapeHtml(rubric.scoring.full.definition)}</p>
      </div>
      <div style="background:#FFFFFF;border:1px solid var(--taste-line-strong);border-radius:12px;padding:20px 22px;box-shadow:var(--taste-shadow-card);">
        <h3 style="margin:0 0 8px;display:flex;align-items:center;gap:8px;"><span class="chk p">◐</span> Partial (0.5)</h3>
        <p style="margin:0;font-size:14px;color:var(--taste-ink-soft);">${escapeHtml(rubric.scoring.partial.definition)}</p>
      </div>
      <div style="background:#FFFFFF;border:1px solid var(--taste-line-strong);border-radius:12px;padding:20px 22px;box-shadow:var(--taste-shadow-card);">
        <h3 style="margin:0 0 8px;display:flex;align-items:center;gap:8px;"><span class="chk n">–</span> None (0.0)</h3>
        <p style="margin:0;font-size:14px;color:var(--taste-ink-soft);">${escapeHtml(rubric.scoring.none.definition)}</p>
      </div>
    </div>

    <div class="window-frame" style="overflow-x:auto;">
      <table class="bench">
        <thead>
          <tr>
            <th style="min-width:240px;">Workflow</th>
            <th>Full (1.0)</th>
            <th>Partial (0.5)</th>
            <th>None (0.0)</th>
          </tr>
        </thead>
        <tbody>${wfRows}</tbody>
      </table>
    </div>

    <div class="dark-card" style="background:var(--taste-ink);color:#FFFFFF;">
      <h2 style="font-size:24px;">Run the discovery probe or submit a PR</h2>
      <p style="margin-bottom:16px;">Zero npm dependencies — runs on Node 20+. Probe any domain's MCP server card, OAuth metadata, and OpenAPI spec locally:</p>
      <pre style="margin:0;padding:16px 18px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);color:var(--taste-halo);border-radius:10px;overflow-x:auto;font-size:13.5px;">git clone ${REPO_URL}.git
cd mcp-cep-bench
node eval/discover.mjs unitpost.com --write
npm run validate
npm run build</pre>
    </div>
  </main>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: `Engagement Bench Methodology & Rubric v${rubric.version}`,
    description: rubric.description,
    url: `${SITE_URL}/methodology`,
    dateModified: rubric.published_at,
    author: { '@type': 'Organization', name: 'Engagement Bench', url: SITE_URL },
  };

  return layout({
    title: 'Methodology & Rubric — Engagement Bench',
    description: 'Engagement Bench Rubric v1.0.0 criteria for scoring MCP readiness across 12 lifecycle marketing workflows.',
    activeNav: 'methodology',
    canonicalPath: '/methodology',
    mdPath: '/methodology.md',
    jsonLd,
    body,
  });
}

function buildDevelopersPage(vendors) {
  const vendorOptions = vendors
    .map((v) => `<option value="/api/vendors/${v.slug}.json">GET /api/vendors/${v.slug}.json (${escapeHtml(v.name)})</option>`)
    .join('\n');

  const body = `
  <div class="rail-band warm">
    <div class="shell hero" style="text-align:left;padding:52px 0 42px;">
      <div class="eyebrow-pill"><span class="eyebrow-dot"></span><span>Developer Portal · OpenAPI 3.1 · Zero API Key Required</span></div>
      <h1 style="margin:0 0 14px;max-width:820px;">Engagement Bench API &amp; <em>Developer Portal</em></h1>
      <p class="lead" style="margin:0 0 22px;">
        Read ranked MCP readiness scores, 12-workflow criteria, and verifiable OpenAPI/doc receipts via our public JSON API, live Streamable HTTP MCP server, Markdown content negotiation, or CLI.
      </p>
      <div style="display:flex;gap:12px;flex-wrap:wrap;">
        <a class="btn-pill primary" href="#sandbox">Open Live API Sandbox</a>
        <a class="btn-pill outline" href="/mcp">MCP Server Docs</a>
        <a class="btn-soft" href="/openapi.json">OpenAPI 3.1 Spec</a>
      </div>
    </div>
  </div>

  <div class="rail-band">
    <div class="shell" style="padding-top:0;padding-bottom:0;">
      <div class="stat-grid">
        <div class="stat-cell"><div class="num">No Key</div><div class="lbl">Open MIT read-only API &amp; MCP</div></div>
        <div class="stat-cell"><div class="num">JSON + MD</div><div class="lbl">Accept: text/markdown negotiation</div></div>
        <div class="stat-cell"><div class="num">4 Tools</div><div class="lbl">Live Streamable HTTP MCP (/api/mcp)</div></div>
        <div class="stat-cell"><div class="num">100%</div><div class="lbl">Structured JSON errors on /api/*</div></div>
      </div>
    </div>
  </div>

  <main class="shell" style="padding-top:40px;padding-bottom:64px;">
    <section id="sandbox" style="margin-bottom:44px;">
      <div class="section-head" style="padding-top:0;">
        <span class="section-tag">Interactive Sandbox</span>
        <h2>Test the Engagement Bench API live. <span class="muted">Zero authentication required for read endpoints.</span></h2>
      </div>
      <div class="window-frame" style="padding:24px 26px;margin-bottom:0;">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px;">
          <select id="sandboxSelect" style="flex:1;min-width:260px;padding:10px 12px;border-radius:9px;border:1px solid var(--taste-line-strong);font-size:14px;background:#fff;color:var(--taste-ink);">
            <option value="/api/leaderboard.json">GET /api/leaderboard.json (All ${vendors.length} platforms)</option>
            <option value="/api/rubric.json">GET /api/rubric.json (Canonical Rubric v${rubric.version})</option>
            ${vendorOptions}
            <option value="MCP_LIST">POST /api/mcp (JSON-RPC tools/list)</option>
            <option value="/api/does-not-exist">GET /api/does-not-exist (Structured JSON 404 example)</option>
          </select>
          <button id="sandboxRun" type="button" class="btn-pill sm primary">Run Request →</button>
        </div>
        <div id="sandboxMeta" style="font-size:12.5px;color:var(--taste-ink-soft);margin-bottom:8px;">Select an endpoint and click <strong>Run Request</strong> to inspect the live response.</div>
        <pre id="sandboxOutput" style="margin:0;padding:16px;background:var(--taste-ink);color:var(--taste-halo);border-radius:10px;overflow-x:auto;max-height:380px;font-size:12.5px;">{ "ready": true, "hint": "Click Run Request to call the live Engagement Bench API." }</pre>
      </div>
    </section>

    <section style="margin-bottom:44px;">
      <div class="section-head" style="padding-top:0;">
        <span class="section-tag">Authentication &amp; API Keys</span>
        <h2>Open read access, GitHub-authenticated writes.</h2>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;">
        <div style="background:#fff;border:1px solid var(--taste-line-strong);border-radius:12px;padding:22px 24px;box-shadow:var(--taste-shadow-card);">
          <h3 style="margin:0 0 8px;">Read-Only Data API &amp; MCP Server</h3>
          <p style="margin:0;font-size:14px;color:var(--taste-ink-soft);">All <code>GET /api/*.json</code>, <code>POST /api/mcp</code>, <code>.md</code>, and <code>/.well-known/*</code> endpoints are publicly accessible with <strong>no API key required</strong> and CORS enabled (<code>Access-Control-Allow-Origin: *</code>).</p>
        </div>
        <div style="background:#fff;border:1px solid var(--taste-line-strong);border-radius:12px;padding:22px 24px;box-shadow:var(--taste-shadow-card);">
          <h3 style="margin:0 0 8px;">Automated Grading &amp; Contributions</h3>
          <p style="margin:0;font-size:14px;color:var(--taste-ink-soft);">To run the local LLM grader (<code>node eval/grade.mjs &lt;slug&gt;</code>), supply your own <code>ANTHROPIC_API_KEY</code> or <code>OPENAI_API_KEY</code>. Score corrections and vendor requests are submitted via <a href="${REPO_URL}">GitHub PRs &amp; Issues</a>.</p>
        </div>
      </div>
    </section>

    <section style="margin-bottom:44px;">
      <div class="section-head" style="padding-top:0;">
        <span class="section-tag">Quickstart</span>
        <h2>Fetch benchmark data in one command.</h2>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;">
        <div class="window-frame" style="padding:20px 22px;margin-bottom:0;">
          <h3 style="margin:0 0 10px;font-size:15px;">cURL (JSON &amp; Markdown Negotiation)</h3>
          <pre style="margin:0;padding:12px;background:var(--taste-surface);border:1px solid var(--taste-line);border-radius:8px;overflow-x:auto;font-size:12.5px;"># Structured JSON leaderboard
curl -s ${SITE_URL}/api/leaderboard.json

# Clean Markdown (96% fewer tokens) from any page
curl -s -H "Accept: text/markdown" ${SITE_URL}/vendors/unitpost</pre>
        </div>
        <div class="window-frame" style="padding:20px 22px;margin-bottom:0;">
          <h3 style="margin:0 0 10px;font-size:15px;">JavaScript / TypeScript</h3>
          <pre style="margin:0;padding:12px;background:var(--taste-surface);border:1px solid var(--taste-line);border-radius:8px;overflow-x:auto;font-size:12.5px;">const res = await fetch('${SITE_URL}/api/vendors/knock.json');
const scorecard = await res.json();
console.log(scorecard.name, scorecard.computed.pct + '%');</pre>
        </div>
      </div>
    </section>

    <section>
      <div class="section-head" style="padding-top:0;">
        <span class="section-tag">Discovery Endpoints</span>
        <h2>Every machine-readable manifest we publish.</h2>
      </div>
      <div class="window-frame" style="overflow-x:auto;margin-bottom:0;">
        <table class="bench">
          <thead>
            <tr><th>Endpoint</th><th>Standard</th><th>Purpose</th></tr>
          </thead>
          <tbody>
            <tr><td><a href="/api/leaderboard.json"><code>/api/leaderboard.json</code></a></td><td>JSON REST</td><td>Ranked scores for all ${vendors.length} platforms</td></tr>
            <tr><td><a href="/api/rubric.json"><code>/api/rubric.json</code></a></td><td>JSON REST</td><td>Canonical 12-workflow Rubric v${rubric.version}</td></tr>
            <tr><td><a href="/api/vendors/customerio.json"><code>/api/vendors/{slug}.json</code></a></td><td>JSON REST</td><td>Full 12-workflow scorecard + verifiable receipts</td></tr>
            <tr><td><a href="/api/mcp"><code>/api/mcp</code></a></td><td>MCP Streamable HTTP</td><td>Live read-only JSON-RPC 2.0 MCP server (4 tools)</td></tr>
            <tr><td><a href="/openapi.json"><code>/openapi.json</code></a></td><td>OpenAPI 3.1</td><td>Machine-readable REST contract</td></tr>
            <tr><td><a href="/.well-known/mcp/server-card.json"><code>/.well-known/mcp/server-card.json</code></a></td><td>MCP SEP-1649</td><td>MCP Server Card discovery metadata</td></tr>
            <tr><td><a href="/.well-known/ai-catalog.json"><code>/.well-known/ai-catalog.json</code></a></td><td>ARD 1.0</td><td>Agentic Resource Discovery capability manifest</td></tr>
            <tr><td><a href="/.well-known/api-catalog"><code>/.well-known/api-catalog</code></a></td><td>RFC 9727</td><td>API Catalog linkset</td></tr>
            <tr><td><a href="/.well-known/agent-skills/index.json"><code>/.well-known/agent-skills/index.json</code></a></td><td>Agent Skills 0.2</td><td>Skill index with SHA-256 digest</td></tr>
            <tr><td><a href="/.well-known/agent-card.json"><code>/.well-known/agent-card.json</code></a></td><td>A2A Agent Card</td><td>Agent discovery card</td></tr>
            <tr><td><a href="/llms.txt"><code>/llms.txt</code></a> &amp; <a href="/llms-full.txt"><code>/llms-full.txt</code></a></td><td>llms.txt</td><td>Concise index &amp; one-shot full Markdown dump</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>

  <script>
    (function() {
      const sel = document.getElementById('sandboxSelect');
      const btn = document.getElementById('sandboxRun');
      const meta = document.getElementById('sandboxMeta');
      const out = document.getElementById('sandboxOutput');

      async function run() {
        const val = sel.value;
        meta.textContent = 'Running request...';
        try {
          let res;
          if (val === 'MCP_LIST') {
            res = await fetch('/api/mcp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
            });
          } else {
            res = await fetch(val, { headers: { Accept: 'application/json' } });
          }
          const ct = res.headers.get('content-type') || '';
          const text = await res.text();
          meta.innerHTML = '<strong>HTTP ' + res.status + '</strong> · Content-Type: <code>' + ct + '</code>';
          try {
            out.textContent = JSON.stringify(JSON.parse(text), null, 2);
          } catch {
            out.textContent = text;
          }
        } catch (err) {
          meta.textContent = 'Request error';
          out.textContent = String(err);
        }
      }
      btn.addEventListener('click', run);
    })();
  </script>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: 'Engagement Bench API & Developer Portal',
    description: 'Documentation, live API sandbox, OpenAPI 3.1 contract, and MCP integration guides for Engagement Bench.',
    url: `${SITE_URL}/developers`,
    dateModified: rubric.published_at,
    author: { '@type': 'Organization', name: 'Engagement Bench', url: SITE_URL },
  };

  return layout({
    title: 'Engagement Bench API & Developer Portal',
    description: 'Engagement Bench Developer Portal: OpenAPI 3.1 docs, live API sandbox, structured JSON errors, Markdown negotiation, and MCP server guides.',
    keywords: 'Engagement Bench API, Developer Portal, OpenAPI 3.1, MCP readiness API, customer engagement benchmark API',
    activeNav: 'developers',
    canonicalPath: '/developers',
    mdPath: '/developers.md',
    jsonLd,
    body,
  });
}

function buildMcpPage() {
  const body = `
  <div class="rail-band warm">
    <div class="shell hero" style="text-align:left;padding:52px 0 42px;">
      <div class="eyebrow-pill"><span class="eyebrow-dot"></span><span>Streamable HTTP · Read-Only · No Auth Required</span></div>
      <h1 style="margin:0 0 14px;max-width:820px;">Engagement Bench <em>MCP Server</em></h1>
      <p class="lead" style="margin:0 0 22px;">
        Connect Claude Code, Cursor, ChatGPT, or any MCP client directly to <code>${SITE_URL}/api/mcp</code> to query receipt-backed MCP readiness scores, compare platforms side-by-side, and read Rubric v${rubric.version}.
      </p>
      <div style="display:flex;gap:12px;flex-wrap:wrap;">
        <a class="btn-pill primary" href="/.well-known/mcp/server-card.json">View SEP-1649 Server Card</a>
        <a class="btn-pill outline" href="/developers">Developer Portal &amp; Sandbox</a>
      </div>
    </div>
  </div>

  <main class="shell" style="padding-top:40px;padding-bottom:64px;">
    <section style="margin-bottom:36px;">
      <div class="section-head" style="padding-top:0;">
        <span class="section-tag">Connect in 10 Seconds</span>
        <h2>Point any Streamable HTTP MCP client at <code>/api/mcp</code>.</h2>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;">
        <div class="window-frame" style="padding:20px 22px;margin-bottom:0;">
          <h3 style="margin:0 0 10px;font-size:15px;">Claude Code CLI</h3>
          <pre style="margin:0;padding:12px;background:var(--taste-ink);color:var(--taste-halo);border-radius:8px;overflow-x:auto;font-size:12.5px;">claude mcp add --transport http engagement-bench ${SITE_URL}/api/mcp</pre>
        </div>
        <div class="window-frame" style="padding:20px 22px;margin-bottom:0;">
          <h3 style="margin:0 0 10px;font-size:15px;">Cursor / VS Code (<code>mcp.json</code>)</h3>
          <pre style="margin:0;padding:12px;background:var(--taste-ink);color:var(--taste-halo);border-radius:8px;overflow-x:auto;font-size:12.5px;">{
  "mcpServers": {
    "engagement-bench": {
      "url": "${SITE_URL}/api/mcp"
    }
  }
}</pre>
        </div>
      </div>
    </section>

    <section>
      <div class="section-head" style="padding-top:0;">
        <span class="section-tag">Available Tools (4 Read-Only)</span>
        <h2>Structured tools backed by verifiable receipts.</h2>
      </div>
      <div class="window-frame" style="overflow-x:auto;margin-bottom:0;">
        <table class="bench">
          <thead>
            <tr><th>Tool Name</th><th>Parameters</th><th>Description</th></tr>
          </thead>
          <tbody>
            <tr><td><code>list_vendors</code></td><td><code>category?</code>, <code>verification_tier?</code>, <code>agentic_signup?</code></td><td>Return ranked MCP readiness leaderboard for all evaluated platforms</td></tr>
            <tr><td><code>get_vendor_scorecard</code></td><td><code>slug</code> (required)</td><td>Return complete 12-workflow scorecard, strengths, gaps, and verifiable receipts</td></tr>
            <tr><td><code>compare_vendors</code></td><td><code>slugs[]</code> (2+ required)</td><td>Compare multiple platforms side-by-side across all 12 workflows</td></tr>
            <tr><td><code>get_rubric</code></td><td>*(none)*</td><td>Return canonical Rubric v${rubric.version} criteria and gap definitions</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: 'Engagement Bench MCP Server',
    description: 'Hosted read-only Streamable HTTP MCP server at engagementbench.com/api/mcp with SEP-1649 Server Card.',
    url: `${SITE_URL}/mcp`,
    dateModified: rubric.published_at,
    author: { '@type': 'Organization', name: 'Engagement Bench', url: SITE_URL },
  };

  return layout({
    title: 'Engagement Bench MCP Server',
    description: 'Connect AI agents to the live Engagement Bench MCP Server at engagementbench.com/api/mcp (Streamable HTTP, 4 read-only tools, SEP-1649 Server Card).',
    keywords: 'Engagement Bench MCP Server, MCP server card, SEP-1649, Streamable HTTP MCP, customer engagement benchmark MCP',
    activeNav: 'mcp',
    canonicalPath: '/mcp',
    mdPath: '/mcp.md',
    jsonLd,
    body,
  });
}

function buildNotFoundPage() {
  const body = `
  <main class="shell" style="padding:84px 0 96px;text-align:center;">
    <div class="eyebrow-pill"><span class="eyebrow-dot"></span><span>HTTP 404</span></div>
    <h1 style="font-size:clamp(34px,4.5vw,52px);font-weight:500;margin:0 0 14px;">Page not found</h1>
    <p class="lead" style="margin:0 auto 28px;max-width:560px;">
      That route doesn’t exist on Engagement Bench. Jump back to the leaderboard, inspect the Developer Portal, or read <code>/llms.txt</code>.
    </p>
    <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
      <a class="btn-pill primary" href="/">Back to Leaderboard</a>
      <a class="btn-pill outline" href="/developers">Developer Portal</a>
      <a class="btn-soft" href="/llms.txt">llms.txt</a>
      <a class="btn-soft" href="/sitemap.xml">sitemap.xml</a>
    </div>
  </main>`;

  return layout({
    title: '404 Not Found — Engagement Bench',
    description: 'Page not found on Engagement Bench.',
    activeNav: '',
    canonicalPath: '/404',
    mdPath: '/llms.txt',
    body,
  });
}

function buildDevelopersMarkdown(vendors) {
  return `# Engagement Bench API & Developer Portal

- **URL:** ${SITE_URL}/developers
- **OpenAPI 3.1 Spec:** ${SITE_URL}/openapi.json
- **Live MCP Server:** ${SITE_URL}/api/mcp ([docs](${SITE_URL}/mcp.md))
- **Authentication:** None required for read-only Data API & MCP server (MIT open data, CORS \`*\`).

## REST Endpoints

- \`GET ${SITE_URL}/api/leaderboard.json\` — Ranked scores for all ${vendors.length} platforms.
- \`GET ${SITE_URL}/api/rubric.json\` — Canonical 12-workflow Rubric v${rubric.version}.
- \`GET ${SITE_URL}/api/vendors/{slug}.json\` — Full scorecard + 12 receipts for one platform.
- \`POST ${SITE_URL}/api/mcp\` — Live Streamable HTTP JSON-RPC 2.0 MCP server.

## Error Format

Every \`/api/*\` error returns structured JSON (\`Content-Type: application/json\`) with \`error.code\`, \`error.status\`, \`error.message\`, \`error.hint\`, and links to \`/developers\` and \`/openapi.json\`.
`;
}

function buildMcpMarkdown() {
  return `# Engagement Bench MCP Server

- **Streamable HTTP Endpoint:** \`${SITE_URL}/api/mcp\`
- **SEP-1649 Server Card:** ${SITE_URL}/.well-known/mcp/server-card.json
- **Authentication:** None required (public read-only server)

## Quick Setup (Claude Code)

\`\`\`bash
claude mcp add --transport http engagement-bench ${SITE_URL}/api/mcp
\`\`\`

## Read-Only Tools

1. \`list_vendors\` — List evaluated Customer Engagement Platforms with optional \`category\`, \`verification_tier\`, and \`agentic_signup\` filters.
2. \`get_vendor_scorecard\` — Get full 12-workflow scorecard and verifiable receipts by \`slug\`.
3. \`compare_vendors\` — Compare 2+ platforms side-by-side across all 12 workflows.
4. \`get_rubric\` — Return canonical Rubric v${rubric.version} criteria and gap types.
`;
}

const MD_AGENT_FRONTMATTER = `---
agent:
  instructions: "Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."
  endpoint: "${SITE_URL}/.well-known/search?q={query}"
  method: "GET"
  documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"
---

`;

function buildIndexMarkdown(vendors) {
  const rows = vendors
    .map(
      (v, i) =>
        `| ${i + 1} | [${v.name}](${SITE_URL}/vendors/${v.slug}.md) | ${v.category} | **${v.computed.pct}%** (${v.computed.total.toFixed(1)}/12) | ${v.computed.core_pct}% (${v.computed.core_total.toFixed(1)}/10) | ${v.verification_tier} | ${v.mcp.agentic_signup ? 'Yes' : 'No'} |`
    )
    .join('\n');

  return `${MD_AGENT_FRONTMATTER}# Engagement Bench — MCP Readiness Benchmark (Rubric v${rubric.version})

> ${rubric.description} Scores reflect docs & OpenAPI surface audits unless explicitly badged \`live_verified\`. Maintained by Customer.io; open to vendor PRs at ${REPO_URL}.

## Machine-Readable Endpoints

- Leaderboard JSON: ${SITE_URL}/api/leaderboard.json
- Rubric JSON: ${SITE_URL}/api/rubric.json
- OpenAPI 3.1 Spec: ${SITE_URL}/openapi.json
- LLM Index: ${SITE_URL}/llms.txt
- Full One-Shot Dump: ${SITE_URL}/llms-full.txt
- RFC 9727 API Catalog: ${SITE_URL}/.well-known/api-catalog

## Leaderboard

| Rank | Platform | Category | Full CEP (12) | Msg Core (10) | Verification | Agent Signup |
|---:|---|---|---:|---:|---|---|
${rows}

## Methodology

Read the full 12-workflow criteria at ${SITE_URL}/methodology.md.
`;
}

function buildVendorMarkdown(v) {
  const wfLines = v.workflows
    .slice()
    .sort((a, b) => a.id - b.id)
    .map((w) => {
      const meta = wfMap.get(w.id);
      const sym = w.score === 1 ? 'Full (1.0)' : w.score === 0.5 ? 'Partial (0.5)' : 'None (0.0)';
      return `| ${meta.code} | ${meta.title} | ${sym} | ${w.gap_type} | ${stripHtml(w.note)} | ${w.receipt}${w.source_url ? ` ([source](${w.source_url}))` : ''} |`;
    })
    .join('\n');

  return `# ${v.name} — MCP Readiness Scorecard (${v.computed.pct}%)

- **URL:** ${SITE_URL}/vendors/${v.slug}
- **JSON API:** ${SITE_URL}/api/vendors/${v.slug}.json
- **Category:** ${v.category}
- **Score (Full CEP 12):** ${v.computed.pct}% (${v.computed.total.toFixed(1)} / 12)
- **Score (Messaging Core 10):** ${v.computed.core_pct}% (${v.computed.core_total.toFixed(1)} / 10)
- **Verification Tier:** ${v.verification_tier} (audited ${v.audited_at}, rubric v${v.rubric_version})
- **MCP Status:** ${v.mcp.status}
- **MCP Endpoint:** ${v.mcp.endpoint || 'Not publicly listed'}
- **Architecture:** ${v.mcp.architecture}
- **Auth:** ${v.mcp.auth}
- **Agentic Self-Signup:** ${v.mcp.agentic_signup ? 'Yes' : 'No'} | **CLI:** ${v.mcp.has_cli ? 'Yes' : 'No'} | **llms.txt:** ${v.mcp.has_llms_txt ? 'Yes' : 'No'}

## Takeaway

${stripHtml(v.summary.takeaway)}

## Strengths

${v.summary.strengths.map((s) => `- ${s}`).join('\n')}

## Key Gaps

${v.summary.gaps.map((g) => `- ${g}`).join('\n')}

## 12-Workflow Audit Receipts

| # | Workflow | Score | Gap Type | Summary | Verifiable Receipt |
|---|---|---|---|---|---|
${wfLines}
`;
}

function buildMethodologyMarkdown() {
  const rows = rubric.workflows
    .map(
      (w) =>
        `### ${w.code}. ${w.title}${w.messaging_core ? '' : ' (CEP Extension)'}\n\n- **Full (1.0):** ${w.criteria.full}\n- **Partial (0.5):** ${w.criteria.partial}\n- **None (0.0):** ${w.criteria.none}\n`
    )
    .join('\n');

  return `# Engagement Bench — Methodology & Rubric v${rubric.version}

> ${rubric.description} Published ${rubric.published_at}.

## Scoring Values

- **Full (1.0):** ${rubric.scoring.full.definition}
- **Partial (0.5):** ${rubric.scoring.partial.definition}
- **None (0.0):** ${rubric.scoring.none.definition}

## Gap Types

${Object.entries(rubric.gap_types)
  .map(([k, val]) => `- **\`${k}\`**: ${val}`)
  .join('\n')}

## 12 Core Lifecycle Workflows

${rows}
`;
}

function buildLlmsTxt(vendors) {
  return `# Engagement Bench

> Open, receipt-backed benchmark evaluating how many of 12 core lifecycle marketing & messaging workflows an AI agent can execute via each Customer Engagement Platform's official MCP server. Every page also supports \`Accept: text/markdown\` content negotiation and \`.md\` URLs.

## Core Endpoints

- [Leaderboard (Markdown)](${SITE_URL}/index.md): Ranked summary of all ${vendors.length} evaluated platforms.
- [Full One-Shot Benchmark (llms-full.txt)](${SITE_URL}/llms-full.txt): Complete rubric, all ${vendors.length} vendor scorecards, and all ${vendors.length * 12} receipts in a single Markdown document.
- [Developer Portal & API Docs](${SITE_URL}/developers.md): Live API sandbox, quickstarts, OpenAPI 3.1, and structured JSON errors.
- [Engagement Bench MCP Server](${SITE_URL}/mcp.md): Live read-only Streamable HTTP MCP server at \`${SITE_URL}/api/mcp\` (4 tools, no auth required).
- [Methodology & Rubric v${rubric.version}](${SITE_URL}/methodology.md): Exact 12-workflow criteria, gap types, and verification tiers.
- [Leaderboard JSON API](${SITE_URL}/api/leaderboard.json): Structured JSON rankings.
- [Rubric JSON API](${SITE_URL}/api/rubric.json): Machine-readable rubric v${rubric.version}.
- [OpenAPI 3.1 Spec](${SITE_URL}/openapi.json): OpenAPI contract for all read-only JSON endpoints.
- [MCP Server Card (SEP-1649)](${SITE_URL}/.well-known/mcp/server-card.json): Standardized MCP discovery card.
- [ARD Capability Manifest](${SITE_URL}/.well-known/ai-catalog.json): Agentic Resource Discovery (ARD) catalog.
- [API Catalog (RFC 9727)](${SITE_URL}/.well-known/api-catalog): Linkset discovery for APIs and docs.
- [Agent Skills Index](${SITE_URL}/.well-known/agent-skills/index.json): Installable/readable skill manifest for querying Engagement Bench.
- [GitHub Repository](${REPO_URL}): Open-source rubric, scorecards, discovery CLI, and score correction PRs.

## Audited Vendors (${vendors.length})

${vendors
  .map(
    (v) =>
      `- [${v.name} — ${v.computed.pct}% (${v.computed.total.toFixed(1)}/12)](${SITE_URL}/vendors/${v.slug}.md): ${v.category} · ${v.verification_tier} · [JSON](${SITE_URL}/api/vendors/${v.slug}.json)`
  )
  .join('\n')}
`;
}

function buildLlmsFullTxt(vendors) {
  return [
    buildIndexMarkdown(vendors),
    '\n---\n\n',
    buildMethodologyMarkdown(),
    '\n---\n\n',
    vendors.map((v) => buildVendorMarkdown(v)).join('\n---\n\n'),
  ].join('');
}

function buildOpenApiSpec(vendors) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Engagement Bench Read-Only Data API',
      version: rubric.version,
      description:
        'Static, CORS-enabled JSON endpoints exposing MCP readiness scores, 12-workflow rubric definitions, and verifiable OpenAPI/documentation receipts for customer engagement platforms.',
      license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
    },
    servers: [{ url: SITE_URL, description: 'Production' }],
    paths: {
      '/api/leaderboard.json': {
        get: {
          operationId: 'getLeaderboard',
          summary: 'Get ranked MCP readiness leaderboard for all evaluated platforms',
          responses: {
            '200': {
              description: 'Ranked list of platforms with Full CEP (12) and Messaging Core (10) scores',
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
      '/api/rubric.json': {
        get: {
          operationId: 'getRubric',
          summary: 'Get canonical 12-workflow rubric criteria and gap definitions',
          responses: {
            '200': {
              description: 'Rubric v1.0.0 definition',
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
      '/api/vendors/{slug}.json': {
        get: {
          operationId: 'getVendorScorecard',
          summary: 'Get complete 12-workflow scorecard and verifiable receipts for one vendor',
          parameters: [
            {
              name: 'slug',
              in: 'path',
              required: true,
              schema: { type: 'string', enum: vendors.map((v) => v.slug) },
            },
          ],
          responses: {
            '200': {
              description: 'Detailed vendor scorecard with 12 receipts',
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
    },
  };
}

function buildSkillMarkdown(vendors) {
  return `---
name: engagement-bench
description: Query Engagement Bench (engagementbench.com) for open, receipt-backed MCP readiness scores across Customer Engagement & Messaging Platforms.
---

# Engagement Bench Skill

Use Engagement Bench when evaluating or comparing how well Customer Engagement Platforms (Customer.io, Knock, Unitpost, Loops, Braze, Klaviyo, HubSpot, Salesforce MC, ActiveCampaign, Iterable, Hightouch, Mailchimp, SendGrid) support AI agents via official MCP servers.

## Preferred Machine-Readable Access (Zero Scraping Needed)

1. **Quick summary & all ${vendors.length} rankings:** \`GET ${SITE_URL}/api/leaderboard.json\` (or \`GET ${SITE_URL}/\` with \`Accept: text/markdown\`).
2. **Full one-shot context (all ${vendors.length} vendors + ${vendors.length * 12} receipts):** \`GET ${SITE_URL}/llms-full.txt\`.
3. **Single vendor receipts:** \`GET ${SITE_URL}/api/vendors/<slug>.json\` or \`GET ${SITE_URL}/vendors/<slug>.md\`.
4. **Rubric definitions:** \`GET ${SITE_URL}/api/rubric.json\` or \`GET ${SITE_URL}/methodology.md\`.

## Important Interpretation Rules

- Scores reflect **docs & OpenAPI surface audits** unless \`verification_tier\` is \`live_verified\`.
- Always check \`gap_type\` (\`mcp_gap\` vs \`product_gap\` vs \`auth_split\` vs \`beta_or_limited\`) before concluding whether a capability is missing from the product or merely unexposed in MCP.
`;
}

function buildRobotsTxt() {
  return `# Engagement Bench — Open, agent-friendly benchmark
# Content Signals (Cloudflare Content Signals / AI access preferences)
User-agent: *
Content-Signal: ai-train=yes, search=yes, ai-input=yes
Allow: /

User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-Web
Allow: /

User-agent: anthropic-ai
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Agentmap: ${SITE_URL}/.well-known/ai-catalog.json
Sitemap: ${SITE_URL}/sitemap.xml
`;
}

function buildSitemapXml(vendors) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${SITE_URL}/`, lastmod: today, priority: '1.0' },
    { loc: `${SITE_URL}/developers`, lastmod: today, priority: '0.9' },
    { loc: `${SITE_URL}/mcp`, lastmod: today, priority: '0.9' },
    { loc: `${SITE_URL}/methodology`, lastmod: rubric.published_at, priority: '0.8' },
    { loc: `${SITE_URL}/llms.txt`, lastmod: today, priority: '0.7' },
    { loc: `${SITE_URL}/llms-full.txt`, lastmod: today, priority: '0.7' },
    ...vendors.map((v) => ({ loc: `${SITE_URL}/vendors/${v.slug}`, lastmod: v.audited_at, priority: '0.9' })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`;
}

function main() {
  const vendors = loadVendors();

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, 'cards'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'badges'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'methodology'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'developers'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'docs'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'mcp'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'api', 'vendors'), { recursive: true });
  fs.mkdirSync(path.join(DIST, '.well-known', 'agent-skills'), { recursive: true });
  fs.mkdirSync(path.join(DIST, '.well-known', 'mcp'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'skills', 'engagement-bench'), { recursive: true });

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
    fs.writeFileSync(path.join(DIST, 'vendors', `${v.slug}.md`), buildVendorMarkdown(v));
    fs.writeFileSync(path.join(DIST, 'api', 'vendors', `${v.slug}.json`), JSON.stringify(v, null, 2) + '\n');
  }

  // HTML + Markdown twins + branded 404
  fs.writeFileSync(path.join(DIST, 'index.html'), buildIndex(vendors));
  fs.writeFileSync(path.join(DIST, 'index.md'), buildIndexMarkdown(vendors));
  fs.writeFileSync(path.join(DIST, 'methodology', 'index.html'), buildMethodologyPage());
  fs.writeFileSync(path.join(DIST, 'methodology.md'), buildMethodologyMarkdown());
  const devHtml = buildDevelopersPage(vendors);
  fs.writeFileSync(path.join(DIST, 'developers', 'index.html'), devHtml);
  fs.writeFileSync(path.join(DIST, 'docs', 'index.html'), devHtml);
  fs.writeFileSync(path.join(DIST, 'developers.md'), buildDevelopersMarkdown(vendors));
  fs.writeFileSync(path.join(DIST, 'mcp', 'index.html'), buildMcpPage());
  fs.writeFileSync(path.join(DIST, 'mcp.md'), buildMcpMarkdown());
  fs.writeFileSync(path.join(DIST, '404.html'), buildNotFoundPage());

  // SEP-1649 MCP Server Card
  fs.writeFileSync(
    path.join(DIST, '.well-known', 'mcp', 'server-card.json'),
    JSON.stringify(
      {
        serverInfo: {
          name: 'engagement-bench',
          title: 'Engagement Bench MCP Server',
          version: rubric.version,
          description:
            'Public read-only MCP server exposing Engagement Bench MCP readiness scores, 12-workflow rubric definitions, and verifiable receipts for Customer Engagement & Messaging Platforms.',
          websiteUrl: SITE_URL,
        },
        endpoint: `${SITE_URL}/api/mcp`,
        transport: {
          type: 'streamable-http',
          endpoint: `${SITE_URL}/api/mcp`,
          url: `${SITE_URL}/api/mcp`,
        },
        capabilities: {
          tools: { listChanged: false },
          resources: { listChanged: false },
          prompts: { listChanged: false },
        },
        authentication: {
          required: false,
          schemes: [],
          description: 'Public read-only MCP server; no authentication or API key required.',
        },
        tools: [
          { name: 'list_vendors', description: 'List ranked Customer Engagement Platforms by MCP readiness score.' },
          { name: 'get_vendor_scorecard', description: 'Get complete 12-workflow scorecard and verifiable receipts by vendor slug.' },
          { name: 'compare_vendors', description: 'Compare 2 or more vendors side-by-side across all 12 workflows.' },
          { name: 'get_rubric', description: 'Get canonical Engagement Bench Rubric v1.0.0 criteria and gap types.' },
        ],
        documentation: {
          overview: `${SITE_URL}/mcp`,
          developers: `${SITE_URL}/developers`,
          llms: `${SITE_URL}/llms.txt`,
          openapi: `${SITE_URL}/openapi.json`,
        },
      },
      null,
      2
    ) + '\n'
  );

  // ARD (Agentic Resource Discovery) Capability Manifest
  fs.writeFileSync(
    path.join(DIST, '.well-known', 'ai-catalog.json'),
    JSON.stringify(
      {
        specVersion: '1.0',
        host: {
          displayName: 'Engagement Bench',
          identifier: 'did:web:engagementbench.com',
        },
        entries: [
          {
            identifier: 'urn:air:engagementbench.com:mcp:benchmark-server',
            displayName: 'Engagement Bench MCP Server',
            type: 'application/mcp-server-card+json',
            url: `${SITE_URL}/.well-known/mcp/server-card.json`,
            representativeQueries: [
              'compare MCP readiness scores for Customer.io, Braze, Klaviyo, Knock, and Unitpost',
              'get verifiable 12-workflow MCP receipts for Loops.so',
              'which customer engagement platforms support agentic self-signup via MCP',
            ],
          },
          {
            identifier: 'urn:air:engagementbench.com:api:benchmark-data',
            displayName: 'Engagement Bench Open Data API',
            type: 'application/openapi+json',
            url: `${SITE_URL}/openapi.json`,
            representativeQueries: [
              'fetch Engagement Bench leaderboard JSON',
              'read the 12-workflow MCP readiness rubric JSON',
              'download OpenAPI 3.1 contract for Engagement Bench',
            ],
          },
          {
            identifier: 'urn:air:engagementbench.com:agent:engagement-bench',
            displayName: 'Engagement Bench Agent Card',
            type: 'application/a2a-agent-card+json',
            url: `${SITE_URL}/.well-known/agent-card.json`,
            representativeQueries: [
              'discover Engagement Bench capabilities and endpoints',
              'find the Engagement Bench A2A agent card',
            ],
          },
          {
            identifier: 'urn:air:engagementbench.com:docs:llms-full',
            displayName: 'Engagement Bench Full Markdown Dump',
            type: 'text/markdown',
            url: `${SITE_URL}/llms-full.txt`,
            representativeQueries: [
              'read every Engagement Bench vendor audit and receipt in one Markdown file',
              'summarize MCP gaps across martech and messaging platforms',
            ],
          },
        ],
      },
      null,
      2
    ) + '\n'
  );

  // Agent discovery & scraping assets
  fs.writeFileSync(path.join(DIST, 'robots.txt'), buildRobotsTxt());
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), buildSitemapXml(vendors));
  fs.writeFileSync(path.join(DIST, 'llms.txt'), buildLlmsTxt(vendors));
  fs.writeFileSync(path.join(DIST, 'llms-full.txt'), buildLlmsFullTxt(vendors));
  fs.writeFileSync(path.join(DIST, 'openapi.json'), JSON.stringify(buildOpenApiSpec(vendors), null, 2) + '\n');

  const skillMd = buildSkillMarkdown(vendors);
  const skillDigest = crypto.createHash('sha256').update(skillMd).digest('hex');
  fs.writeFileSync(path.join(DIST, 'skills', 'engagement-bench', 'SKILL.md'), skillMd);
  fs.writeFileSync(
    path.join(DIST, '.well-known', 'agent-skills', 'index.json'),
    JSON.stringify(
      {
        $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
        skills: [
          {
            name: 'engagement-bench',
            type: 'skill-md',
            description: 'Query open, receipt-backed MCP readiness scores across Customer Engagement & Messaging Platforms.',
            url: `${SITE_URL}/skills/engagement-bench/SKILL.md`,
            digest: `sha256:${skillDigest}`,
          },
        ],
      },
      null,
      2
    ) + '\n'
  );

  // RFC 9727 API Catalog
  fs.writeFileSync(
    path.join(DIST, '.well-known', 'api-catalog'),
    JSON.stringify(
      {
        linkset: [
          {
            anchor: `${SITE_URL}/.well-known/api-catalog`,
            item: [{ href: `${SITE_URL}/api/leaderboard.json` }],
          },
          {
            anchor: `${SITE_URL}/api/leaderboard.json`,
            'service-desc': [
              {
                href: `${SITE_URL}/openapi.json`,
                type: 'application/json',
                title: 'Engagement Bench OpenAPI 3.1 specification',
              },
            ],
            'service-doc': [
              {
                href: `${SITE_URL}/methodology`,
                type: 'text/html',
                title: 'Engagement Bench methodology and 12-workflow rubric',
              },
              {
                href: `${SITE_URL}/llms.txt`,
                type: 'text/markdown',
                title: 'LLM-readable site index',
              },
            ],
          },
        ],
      },
      null,
      2
    ) + '\n'
  );

  // A2A / Agent Card discovery manifest (v1.0 schema with supportedInterfaces)
  fs.writeFileSync(
    path.join(DIST, '.well-known', 'agent-card.json'),
    JSON.stringify(
      {
        name: 'Engagement Bench',
        description: rubric.description,
        url: SITE_URL,
        version: rubric.version,
        provider: { organization: 'Customer.io', url: 'https://customer.io' },
        documentationUrl: `${SITE_URL}/developers`,
        defaultInputModes: ['application/json', 'text/plain'],
        defaultOutputModes: ['application/json', 'text/markdown'],
        supportedInterfaces: [
          {
            url: `${SITE_URL}/api/mcp`,
            protocolBinding: 'HTTP+JSON',
            protocolVersion: '1.0',
          },
        ],
        capabilities: {
          streaming: false,
          pushNotifications: false,
          stateTransitionHistory: false,
        },
        skills: [
          {
            id: 'query-benchmark',
            name: 'Query MCP Readiness Benchmark',
            description: 'Read ranked MCP readiness scores and verifiable 12-workflow receipts via JSON API, Markdown, or Streamable HTTP MCP.',
            tags: ['mcp', 'benchmark', 'cep', 'martech'],
            examples: [
              'Compare MCP readiness scores across Customer.io, Knock, Unitpost, and Loops',
              'Get the 12-workflow audit receipts for Braze',
            ],
          },
        ],
      },
      null,
      2
    ) + '\n'
  );

  // auth.md — Agent authentication guide (public read-only model)
  fs.writeFileSync(
    path.join(DIST, 'auth.md'),
    `# Engagement Bench auth.md

> How AI agents and API clients authenticate with Engagement Bench (\`${SITE_URL}\`).

## Agent Audience

This guide is for autonomous AI agents, MCP clients, and developer integrations querying Engagement Bench (\`${SITE_URL}\`).

## Supported Authentication Methods

- **Anonymous / Public Read-Only (Default):** No API key, OAuth client, or registration is required to read benchmark rankings, vendor scorecards, verifiable receipts, OpenAPI specs, or MCP tools.
- **GitHub Contribution Flow (Writes):** Submitting new vendor requests or score corrections uses GitHub Issues and Pull Requests at ${REPO_URL}.

## Public Read-Only Endpoints (Zero Auth)

- **REST JSON API:** \`GET ${SITE_URL}/api/leaderboard.json\`, \`GET ${SITE_URL}/api/rubric.json\`, \`GET ${SITE_URL}/api/vendors/{slug}.json\`
- **Streamable HTTP MCP Server:** \`POST ${SITE_URL}/api/mcp\` (4 read-only tools: \`list_vendors\`, \`get_vendor_scorecard\`, \`compare_vendors\`, \`get_rubric\`)
- **Search for Agents:** \`GET ${SITE_URL}/.well-known/search?q={query}\`
- **Markdown Negotiation:** Send \`Accept: text/markdown\` to \`/\`, \`/developers\`, \`/mcp\`, \`/methodology\`, or \`/vendors/{slug}\`
`
  );

  fs.writeFileSync(path.join(DIST, 'api', 'rubric.json'), JSON.stringify(rubric, null, 2) + '\n');
  const leaderboardPayload = {
    site: SITE_URL,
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
  };

  fs.writeFileSync(path.join(DIST, 'api', 'leaderboard.json'), JSON.stringify(leaderboardPayload, null, 2) + '\n');

  // Generate bundled ESM data & route manifests for api/mcp.js and Edge middleware.js
  fs.mkdirSync(path.join(ROOT, 'api'), { recursive: true });
  const vendorsBySlug = Object.fromEntries(vendors.map((v) => [v.slug, v]));
  fs.writeFileSync(
    path.join(ROOT, 'api', '_data.mjs'),
    `// Auto-generated by scripts/build-site.mjs\nexport const RUBRIC = ${JSON.stringify(rubric)};\nexport const LEADERBOARD = ${JSON.stringify(leaderboardPayload)};\nexport const VENDORS_BY_SLUG = ${JSON.stringify(vendorsBySlug)};\n`
  );
  const validStaticPaths = [
    '/',
    '/index.html',
    '/index.md',
    '/methodology',
    '/methodology/index.html',
    '/methodology.md',
    '/developers',
    '/developers/index.html',
    '/developers.md',
    '/docs',
    '/docs/index.html',
    '/mcp',
    '/mcp/index.html',
    '/mcp.md',
    '/404.html',
    '/robots.txt',
    '/sitemap.xml',
    '/llms.txt',
    '/llms-full.txt',
    '/auth.md',
    '/openapi.json',
    '/api/leaderboard.json',
    '/api/rubric.json',
    '/.well-known/api-catalog',
    '/.well-known/ai-catalog.json',
    '/.well-known/agent-card.json',
    '/.well-known/agent-skills/index.json',
    '/.well-known/mcp/server-card.json',
    '/skills/engagement-bench/SKILL.md',
  ];
  fs.writeFileSync(
    path.join(ROOT, 'api', '_routes.mjs'),
    `// Auto-generated by scripts/build-site.mjs\nexport const VALID_STATIC_PATHS = ${JSON.stringify(validStaticPaths, null, 2)};\nexport const VALID_VENDOR_SLUGS = ${JSON.stringify(vendors.map((v) => v.slug), null, 2)};\n`
  );

  console.log(`Built Engagement Bench site in site/dist/ (${vendors.length} vendors + developers + mcp + ARD + MCP Card + JSON API).`);
}

main();
