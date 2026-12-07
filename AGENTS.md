# AGENTS.md — Engagement Bench (`engagementbench.com`)

Before UI work, read `taste/engagementbench/RULES.md` for the extracted design system (`customer.io` + `attio.com` taste).

## Commands (Zero npm dependencies, Node 20+)

- `npm run validate` — Validates `rubric/v1.json` and every `vendors/<slug>/scorecard.json` (schema, score math, gap types, receipts).
- `node eval/discover.mjs <domain> --write` — Deterministic zero-auth MCP/OpenAPI/OAuth discovery probe.
- `node eval/grade.mjs <slug>` — LLM-assisted receipt-backed draft grader (`ANTHROPIC_API_KEY` or `OPENAI_API_KEY`).
- `npm run render-cards` — Renders 2× Retina PNG scorecards (`card.png`) + SVG badges (`badge.svg`).
- `npm run build:site` — Builds `site/dist/` (HTML pages, `.md` twins, `llms.txt`, `llms-full.txt`, `robots.txt`, `sitemap.xml`, `openapi.json`, `.well-known/*`, and `/api/*.json`).

## Editing Rules

- Every workflow score (`0`, `0.5`, `1`) in `vendors/<slug>/scorecard.json` must include a verifiable `receipt` citing an exact OpenAPI path, MCP tool, OAuth metadata, or official documentation quote.
- Any score `< 1` must specify an accurate `gap_type` (`mcp_gap`, `product_gap`, `auth_split`, or `beta_or_limited`).
- Always run `npm run validate && npm run build:site` before committing.
