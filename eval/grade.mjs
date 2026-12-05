#!/usr/bin/env node
/**
 * LLM-assisted rubric grader.
 *
 * Reads rubric/v1.json + vendors/<slug>/snapshot.json (produced by eval/discover.mjs),
 * asks Claude (ANTHROPIC_API_KEY) or OpenAI (OPENAI_API_KEY) to produce a strict
 * receipt-backed draft scorecard.json, and writes it to vendors/<slug>/scorecard.json.
 *
 * Usage:
 *   ANTHROPIC_API_KEY=... node eval/grade.mjs <slug>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function callAnthropic(systemPrompt, userPrompt) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      temperature: 0,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.content.map((c) => c.text || '').join('');
}

async function callOpenAI(systemPrompt, userPrompt) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4.1',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content;
}

async function main() {
  const slug = process.argv[2];
  if (!slug) {
    console.error('Usage: node eval/grade.mjs <slug>');
    process.exit(1);
  }

  const snapshotPath = path.join(ROOT, 'vendors', slug, 'snapshot.json');
  if (!fs.existsSync(snapshotPath)) {
    console.error(`Missing ${snapshotPath}. Run "node eval/discover.mjs <domain> --slug ${slug} --write" first.`);
    process.exit(1);
  }

  const rubric = JSON.parse(fs.readFileSync(path.join(ROOT, 'rubric/v1.json'), 'utf8'));
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'rubric/schema.json'), 'utf8'));
  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));

  // Compress operations list so prompt stays compact even for 300+ op OpenAPI specs
  const compactSnapshot = {
    ...snapshot,
    openapi_specs: (snapshot.openapi_specs || []).map((s) => ({
      url: s.url,
      title: s.title,
      version: s.version,
      path_count: s.path_count,
      operation_count: s.operation_count,
      tags: s.tags,
      operations: s.operations.map((o) => `${o.method} ${o.path} (${o.summary})`),
    })),
  };

  const systemPrompt = [
    'You are an impartial, strict technical auditor for mcp-cep-bench.',
    'Score the vendor strictly against rubric v1.0.0 using ONLY verifiable evidence from the discovery snapshot.',
    'Never guess or hallucinate capabilities not backed by the snapshot.',
    'Every workflow row MUST include a concrete receipt citing exact endpoints, OAuth scopes, or discovery metadata.',
    'Return ONLY valid JSON matching rubric/schema.json — no markdown fences, no commentary.',
  ].join(' ');

  const userPrompt = JSON.stringify(
    {
      task: `Generate a complete scorecard.json for vendor slug "${slug}" audited on ${new Date().toISOString().slice(0, 10)}.`,
      rubric,
      schema,
      discovery_snapshot: compactSnapshot,
    },
    null,
    2
  );

  let raw;
  if (process.env.ANTHROPIC_API_KEY) {
    raw = await callAnthropic(systemPrompt, userPrompt);
  } else if (process.env.OPENAI_API_KEY) {
    raw = await callOpenAI(systemPrompt, userPrompt);
  } else {
    console.error('Set ANTHROPIC_API_KEY or OPENAI_API_KEY to run LLM grading.');
    process.exit(1);
  }

  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
  const parsed = JSON.parse(cleaned);
  const outPath = path.join(ROOT, 'vendors', slug, 'scorecard.json');
  fs.writeFileSync(outPath, JSON.stringify(parsed, null, 2) + '\n');
  console.log(`Wrote draft scorecard to ${path.relative(ROOT, outPath)}. Run "npm run validate" to verify.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
