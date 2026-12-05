#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rubric = JSON.parse(fs.readFileSync(path.join(ROOT, 'rubric/v1.json'), 'utf8'));
const vendorsDir = path.join(ROOT, 'vendors');

const VALID_CATEGORIES = new Set([
  'Full CEP',
  'Notification Infra',
  'Email + SMS',
  'Email-only',
  'Marketing Automation',
  'CRM & Marketing',
  'CDP / Reverse ETL',
  'Email API',
]);
const VALID_TIERS = new Set(['openapi_verified', 'docs_audited', 'live_verified']);
const VALID_STATUS = new Set(['GA Hosted', 'Beta / Local', 'Docs-only', 'None']);
const VALID_GAPS = new Set(['none', 'mcp_gap', 'product_gap', 'auth_split', 'beta_or_limited']);
const VALID_SCORES = new Set([0, 0.5, 1]);

const coreWorkflowIds = new Set(rubric.workflows.filter((w) => w.messaging_core).map((w) => w.id));

const slugs = fs
  .readdirSync(vendorsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

let errors = [];
const summary = [];

for (const slug of slugs) {
  const file = path.join(vendorsDir, slug, 'scorecard.json');
  if (!fs.existsSync(file)) {
    errors.push(`${slug}: missing scorecard.json`);
    continue;
  }

  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    errors.push(`${slug}: invalid JSON (${e.message})`);
    continue;
  }

  const check = (cond, msg) => {
    if (!cond) errors.push(`${slug}: ${msg}`);
  };

  check(data.slug === slug, `slug "${data.slug}" does not match folder "${slug}"`);
  check(typeof data.name === 'string' && data.name.length > 0, 'missing name');
  check(typeof data.website === 'string' && data.website.startsWith('http'), 'invalid website');
  check(VALID_CATEGORIES.has(data.category), `invalid category "${data.category}"`);
  check(data.rubric_version === rubric.version, `rubric_version "${data.rubric_version}" != "${rubric.version}"`);
  check(/^\d{4}-\d{2}-\d{2}$/.test(data.audited_at || ''), `invalid audited_at "${data.audited_at}"`);
  check(VALID_TIERS.has(data.verification_tier), `invalid verification_tier "${data.verification_tier}"`);

  check(data.mcp && typeof data.mcp === 'object', 'missing mcp object');
  if (data.mcp) {
    check(VALID_STATUS.has(data.mcp.status), `invalid mcp.status "${data.mcp.status}"`);
    check(typeof data.mcp.subtitle === 'string' && data.mcp.subtitle.length > 0, 'missing mcp.subtitle');
    check(typeof data.mcp.source_label === 'string' && data.mcp.source_label.length > 0, 'missing mcp.source_label');
    check(typeof data.mcp.agentic_signup === 'boolean', 'mcp.agentic_signup must be boolean');
  }

  check(data.summary && typeof data.summary.takeaway === 'string' && data.summary.takeaway.length > 20, 'missing summary.takeaway');
  check(Array.isArray(data.workflows) && data.workflows.length === 12, 'workflows must have exactly 12 entries');

  let total = 0;
  let coreTotal = 0;
  const seenIds = new Set();

  for (const wf of data.workflows || []) {
    check(Number.isInteger(wf.id) && wf.id >= 1 && wf.id <= 12, `invalid workflow id ${wf.id}`);
    check(!seenIds.has(wf.id), `duplicate workflow id ${wf.id}`);
    seenIds.add(wf.id);
    check(VALID_SCORES.has(wf.score), `workflow ${wf.id}: invalid score ${wf.score}`);
    check(VALID_GAPS.has(wf.gap_type), `workflow ${wf.id}: invalid gap_type "${wf.gap_type}"`);
    if (wf.score === 1) {
      check(wf.gap_type === 'none', `workflow ${wf.id}: score 1.0 must have gap_type "none"`);
    } else {
      check(wf.gap_type !== 'none', `workflow ${wf.id}: score ${wf.score} must specify a gap_type`);
    }
    const visibleNote = (wf.note || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
    check(typeof wf.note === 'string' && visibleNote.length >= 10 && visibleNote.length <= 100, `workflow ${wf.id}: visible note length invalid (${visibleNote.length})`);
    check(typeof wf.receipt === 'string' && wf.receipt.length >= 20, `workflow ${wf.id}: receipt must be >= 20 chars`);

    total += wf.score;
    if (coreWorkflowIds.has(wf.id)) coreTotal += wf.score;
  }

  summary.push({
    slug,
    name: data.name,
    category: data.category,
    tier: data.verification_tier,
    total,
    pct: Math.round((total / 12) * 100),
    corePct: Math.round((coreTotal / coreWorkflowIds.size) * 100),
  });
}

summary.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

if (errors.length > 0) {
  console.error(`Validation failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`Validated ${summary.length} vendor scorecards against rubric v${rubric.version}:\n`);
console.log(
  'Rank  Vendor                      Category              CEP (12)      Msg (10)  Tier'
);
console.log('-'.repeat(92));
summary.forEach((v, i) => {
  console.log(
    `${String(i + 1).padStart(2)}    ${v.name.padEnd(28)}${v.category.padEnd(22)}${String(v.pct + '%').padStart(4)} (${v.total.toFixed(1).padStart(4)})   ${String(v.corePct + '%').padStart(4)}      ${v.tier}`
  );
});
