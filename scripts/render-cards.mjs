#!/usr/bin/env node
/**
 * Renders 2x Retina (2400x1520) X-ready scorecard PNGs and shields-style SVG badges
 * for every vendor in /vendors/<slug>/scorecard.json.
 *
 * Usage:
 *   node scripts/render-cards.mjs [--vendor <slug>] [--badges-only]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rubric = JSON.parse(fs.readFileSync(path.join(ROOT, 'rubric/v1.json'), 'utf8'));
const wfMap = new Map(rubric.workflows.map((w) => [w.id, w]));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function tierBadge(tier) {
  if (tier === 'live_verified') return 'LIVE AGENT VERIFIED';
  if (tier === 'openapi_verified') return 'OPENAPI VERIFIED';
  return 'DOCS AUDITED';
}

function renderCardHtml(vendor) {
  const total = vendor.workflows.reduce((sum, w) => sum + w.score, 0);
  const pct = Math.round((total / 12) * 100);
  const barWidth = ((total / 12) * 100).toFixed(1);

  const itemsHtml = vendor.workflows
    .slice()
    .sort((a, b) => a.id - b.id)
    .map((wf) => {
      const meta = wfMap.get(wf.id);
      const cls = wf.score === 1 ? 'y' : wf.score === 0.5 ? 'p' : 'n';
      const sym = wf.score === 1 ? '✓' : wf.score === 0.5 ? '◐' : '–';
      const itemCls = wf.score === 1 ? 'item full' : 'item';
      return `    <div class="${itemCls}">
      <div class="chk ${cls}">${sym}</div>
      <div><div class="item-title">${meta.code}. ${escapeHtml(meta.title)}</div><div class="item-note">${wf.note}</div></div>
    </div>`;
    })
    .join('\n');

  // Optional local Saans font if present, otherwise clean Inter/system stack
  const localSaans = '/Users/sudonim/Projects/work/customerio-app/docs-worktrees/mcp-ema/public/fonts/SaansVF.woff2';
  const fontFace = fs.existsSync(localSaans)
    ? `@font-face { font-family: 'Saans'; src: url('file://${localSaans}') format('woff2'); font-weight: 100 900; font-style: normal; }`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  ${fontFace}
  :root {
    --verdant-300: #ABFFAE;
    --spruce-700: #0B363B;
    --spruce-900: #031F23;
    --spruce-950: #081C1F;
    --white: #FFFFFF;
    --charcoal-25: #FAFAF9;
    --charcoal-100: #EBEBEB;
    --charcoal-200: #D9D9D9;
    --charcoal-600: #5B5B5B;
    --zest-700: #8B3911;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px;
    height: 760px;
    overflow: hidden;
    background: var(--charcoal-25);
    font-family: 'Saans', 'Inter', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', ui-sans-serif, system-ui, sans-serif;
    font-weight: 475;
    color: var(--spruce-900);
    letter-spacing: 0.2px;
    -webkit-font-smoothing: antialiased;
  }
  .frame {
    width: 1200px;
    height: 760px;
    padding: 28px 42px 22px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background: var(--white);
  }
  .top-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
  }
  .kicker {
    display: inline-block;
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--spruce-700);
    border: 1.5px solid var(--spruce-700);
    padding: 3px 12px;
    border-radius: 9999px;
    margin-bottom: 10px;
  }
  h1 {
    font-size: 38px;
    font-weight: 600;
    line-height: 1.08;
    color: var(--spruce-900);
    margin-bottom: 6px;
  }
  .sub {
    font-size: 15px;
    color: var(--charcoal-600);
    line-height: 1.35;
  }
  .sub code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 13.5px;
    background: var(--charcoal-25);
    border: 1px solid var(--charcoal-100);
    padding: 1px 6px;
    border-radius: 4px;
    color: var(--spruce-700);
    white-space: nowrap;
  }
  .score-box {
    background: var(--spruce-950);
    color: var(--white);
    border-radius: 10px;
    padding: 14px 24px;
    text-align: right;
    min-width: 210px;
    flex-shrink: 0;
  }
  .score-box .pct {
    font-size: 46px;
    font-weight: 700;
    line-height: 1.0;
    color: var(--verdant-300);
    font-variant-numeric: tabular-nums;
  }
  .score-box .frac {
    font-size: 13.5px;
    color: rgba(255, 255, 255, 0.8);
    margin-top: 4px;
    font-weight: 500;
  }
  .bar-wrap { margin: 12px 0 14px; }
  .bar-track {
    width: 100%;
    height: 12px;
    background: var(--charcoal-100);
    border-radius: 9999px;
    overflow: hidden;
  }
  .bar-fill {
    height: 100%;
    background: var(--spruce-700);
    border-radius: 9999px;
  }
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px 16px;
    flex: 1;
    align-content: center;
  }
  .item {
    display: grid;
    grid-template-columns: 30px 1fr;
    gap: 12px;
    align-items: start;
    padding: 10px 14px;
    border: 1px solid var(--charcoal-100);
    border-radius: 8px;
    background: var(--charcoal-25);
  }
  .item.full {
    background: var(--white);
    border-color: var(--charcoal-200);
  }
  .chk {
    width: 26px;
    height: 26px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    font-weight: 700;
    margin-top: 1px;
  }
  .chk.y { background: var(--spruce-700); color: var(--verdant-300); }
  .chk.p { background: #FEF6DC; color: var(--zest-700); border: 1.5px solid #EBC878; }
  .chk.n { background: var(--white); color: #B8B8B8; border: 1.5px solid var(--charcoal-200); }
  .item-title {
    font-size: 14.5px;
    font-weight: 600;
    color: var(--spruce-900);
    line-height: 1.22;
    margin-bottom: 2px;
  }
  .item-note {
    font-size: 12.5px;
    color: var(--charcoal-600);
    line-height: 1.28;
  }
  .item-note code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11.5px;
    background: rgba(0, 0, 0, 0.04);
    padding: 0 4px;
    border-radius: 3px;
    white-space: nowrap;
  }
  .summary-strip {
    margin-top: 12px;
    padding: 11px 16px;
    background: var(--charcoal-25);
    border: 1px solid var(--charcoal-200);
    border-left: 4px solid var(--spruce-700);
    border-radius: 6px;
    font-size: 13px;
    color: var(--spruce-900);
    line-height: 1.38;
  }
  .summary-strip strong { font-weight: 600; }
  .summary-strip code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
    background: rgba(0, 0, 0, 0.04);
    padding: 0 4px;
    border-radius: 3px;
    white-space: nowrap;
  }
  .footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 10px;
    margin-top: 10px;
    border-top: 1px solid var(--charcoal-100);
    font-size: 12px;
    color: var(--charcoal-600);
  }
  .footer code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11px;
  }
  .legend {
    display: flex;
    gap: 14px;
    font-weight: 600;
    color: var(--spruce-900);
    flex-shrink: 0;
  }
  .legend span { display: inline-flex; align-items: center; gap: 5px; }
  .mini {
    width: 16px;
    height: 16px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 700;
  }
</style>
</head>
<body>
<div class="frame">
  <div>
    <div class="top-row">
      <div>
        <div class="kicker">2026 MCP Readiness Scorecard · ${tierBadge(vendor.verification_tier)}</div>
        <h1>${escapeHtml(vendor.name)}</h1>
        <div class="sub">${vendor.mcp.subtitle}</div>
      </div>
      <div class="score-box">
        <div class="pct">${pct}%</div>
        <div class="frac">${total.toFixed(1)} / 12 workflows</div>
      </div>
    </div>
    <div class="bar-wrap">
      <div class="bar-track"><div class="bar-fill" style="width: ${barWidth}%;"></div></div>
    </div>
  </div>

  <div class="grid">
${itemsHtml}
  </div>

  <div>
    <div class="summary-strip">
      <strong>Takeaway:</strong> ${vendor.summary.takeaway}
    </div>
    <div class="footer">
      <div>${vendor.mcp.source_label}</div>
      <div class="legend">
        <span><i class="mini chk y" style="font-style:normal;">✓</i> Full (1.0)</span>
        <span><i class="mini chk p" style="font-style:normal;">◐</i> Partial (0.5)</span>
        <span><i class="mini chk n" style="font-style:normal;">–</i> None (0)</span>
      </div>
    </div>
  </div>
</div>
</body>
</html>`;
}

function renderBadgeSvg(vendor) {
  const total = vendor.workflows.reduce((sum, w) => sum + w.score, 0);
  const pct = Math.round((total / 12) * 100);
  const label = 'MCP Readiness';
  const value = `${pct}% (${total.toFixed(1)}/12)`;
  const rightColor = pct >= 75 ? '#0B363B' : pct >= 45 ? '#B45309' : '#6B7280';
  const textColor = pct >= 75 ? '#ABFFAE' : '#FFFFFF';
  const leftW = 104;
  const rightW = 98;
  const totalW = leftW + rightW;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="22" role="img" aria-label="${label}: ${value}">
  <clipPath id="r"><rect width="${totalW}" height="22" rx="4" fill="#fff"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${leftW}" height="22" fill="#262626"/>
    <rect x="${leftW}" width="${rightW}" height="22" fill="${rightColor}"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
    <text x="${leftW / 2}" y="15">${label}</text>
    <text x="${leftW + rightW / 2}" y="15" fill="${textColor}" font-weight="700">${value}</text>
  </g>
</svg>\n`;
}

function main() {
  const argv = process.argv.slice(2);
  let targetVendor = null;
  let badgesOnly = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--vendor') targetVendor = argv[++i];
    if (argv[i] === '--badges-only') badgesOnly = true;
  }

  const vendorsDir = path.join(ROOT, 'vendors');
  const slugs = fs
    .readdirSync(vendorsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((s) => !targetVendor || s === targetVendor)
    .sort();

  const chrome = badgesOnly ? null : findChrome();
  if (!badgesOnly && !chrome) {
    console.warn('Chrome/Chromium not found; generating SVG badges only (set CHROME_PATH to render PNGs).');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-cep-cards-'));

  try {
    for (const slug of slugs) {
      const dir = path.join(vendorsDir, slug);
      const scorecardPath = path.join(dir, 'scorecard.json');
      if (!fs.existsSync(scorecardPath)) continue;

      const vendor = JSON.parse(fs.readFileSync(scorecardPath, 'utf8'));
      fs.writeFileSync(path.join(dir, 'badge.svg'), renderBadgeSvg(vendor));

      if (chrome) {
        const htmlPath = path.join(tmpDir, `${slug}.html`);
        const pngPath = path.join(dir, 'card.png');
        const profileDir = path.join(tmpDir, `profile-${slug}`);
        fs.writeFileSync(htmlPath, renderCardHtml(vendor));

        execFileSync(
          chrome,
          [
            '--headless=new',
            '--disable-gpu',
            '--no-sandbox',
            '--no-first-run',
            '--no-default-browser-check',
            `--user-data-dir=${profileDir}`,
            '--force-device-scale-factor=2',
            '--window-size=1200,760',
            '--hide-scrollbars',
            `--screenshot=${pngPath}`,
            `file://${htmlPath}`,
          ],
          { stdio: 'pipe' }
        );
        console.log(`Rendered ${slug}: card.png + badge.svg`);
      } else {
        console.log(`Rendered ${slug}: badge.svg`);
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
