# Engagement Bench (`engagementbench.com`)

An open, receipt-backed benchmark measuring how many of **12 core lifecycle marketing & messaging workflows** an AI agent can execute end-to-end through each Customer Engagement Platform's official [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server.

- **Live site:** https://engagementbench.com
- **Rubric:** [rubric/v1.json](rubric/v1.json) (docs & OpenAPI surface audit unless explicitly badged *Live E2E Verified*)

> **Transparency:** Sponsored and maintained by [Customer.io](https://customer.io). Every score in this repository must cite a verifiable artifact (live OpenAPI operation, MCP tool definition, OAuth discovery metadata, or official documentation quote). **Pull requests and score corrections from any vendor or community member are welcome.**

---

## Leaderboard (Rubric `v1.0.0`)

| Rank | Platform | Category | Full CEP (12) | Msg Core (10) | Verification | Card |
|---:|---|---|---:|---:|---|---|
| 1 | **[Customer.io](vendors/customerio/scorecard.json)** | Full CEP | **100%** (12.0) | 100% | OpenAPI Verified | [PNG](vendors/customerio/card.png) |
| 2 | **[Knock.app](vendors/knock/scorecard.json)** | Notification Infra | **83%** (10.0) | 85% | OpenAPI Verified | [PNG](vendors/knock/card.png) |
| 3 | **[Unitpost.com](vendors/unitpost/scorecard.json)** | Email + SMS | **83%** (10.0) | 90% | OpenAPI Verified | [PNG](vendors/unitpost/card.png) |
| 4 | **[Salesforce Marketing Cloud](vendors/salesforce-mc/scorecard.json)** | Full CEP | **79%** (9.5) | 90% | Docs Audited | [PNG](vendors/salesforce-mc/card.png) |
| 5 | **[ActiveCampaign](vendors/activecampaign/scorecard.json)** | Marketing Automation | **63%** (7.5) | 75% | Docs Audited | [PNG](vendors/activecampaign/card.png) |
| 6 | **[Klaviyo](vendors/klaviyo/scorecard.json)** | Full CEP | **50%** (6.0) | 60% | Docs Audited | [PNG](vendors/klaviyo/card.png) |
| 7 | **[Loops.so](vendors/loops/scorecard.json)** | Email-only | **50%** (6.0) | 60% | OpenAPI Verified | [PNG](vendors/loops/card.png) |
| 8 | **[Braze](vendors/braze/scorecard.json)** | Full CEP | **42%** (5.0) | 50% | Docs Audited | [PNG](vendors/braze/card.png) |
| 9 | **[Iterable](vendors/iterable/scorecard.json)** | Full CEP | **38%** (4.5) | 45% | Docs Audited | [PNG](vendors/iterable/card.png) |
| 10 | **[HubSpot](vendors/hubspot/scorecard.json)** | CRM & Marketing | **33%** (4.0) | 40% | Docs Audited | [PNG](vendors/hubspot/card.png) |
| 11 | **[Hightouch](vendors/hightouch/scorecard.json)** | CDP / Reverse ETL | **29%** (3.5) | 25% | Docs Audited | [PNG](vendors/hightouch/card.png) |
| 12 | **[Mailchimp](vendors/mailchimp/scorecard.json)** | Email-only | **4%** (0.5) | 5% | Docs Audited | [PNG](vendors/mailchimp/card.png) |
| 13 | **[SendGrid (Twilio)](vendors/sendgrid/scorecard.json)** | Email API | **0%** (0.0) | 0% | Docs Audited | [PNG](vendors/sendgrid/card.png) |

* **Full CEP (12):** All 12 lifecycle workflows (including #09 Data Pipelines/Reverse ETL & #11 Workspace/Domain/Webhook Config).
* **Msg Core (10):** Drops #09 and #11 so pure messaging tools can also be compared directly on messaging workflows.
* Every `< 1.0` row is explicitly tagged as `mcp_gap`, `product_gap`, `auth_split`, or `beta_or_limited` so readers can distinguish *"doesn't exist in product"* from *"exists in UI/API, missing from MCP."*

---

## Repository Structure

```text
rubric/
  v1.json                     # Canonical 12-workflow rubric & scoring criteria
  schema.json                 # JSON Schema for vendor scorecards
vendors/<slug>/
  scorecard.json              # Machine-readable scores + verifiable receipts
  card.png                    # Auto-rendered 2x Retina (2400x1520) X-ready scorecard
  badge.svg                   # Embeddable README badge
  snapshot.json               # Optional deterministic discovery snapshot
eval/
  discover.mjs                # Zero-auth probe (MCP server card, OAuth, OpenAPI, llms.txt)
  grade.mjs                   # LLM-assisted receipt-backed draft grader (Claude / OpenAI)
scripts/
  validate.mjs                # Strict schema + score-math + receipt validator
  render-cards.mjs            # Headless Chrome PNG + SVG badge renderer
  build-site.mjs              # Zero-dependency static website & JSON API builder
.github/
  ISSUE_TEMPLATE/             # Vendor Request & Score Correction forms
  workflows/                  # CI validation, vendor-request auto-eval, weekly drift check
```

---

## Quick Start (Zero Dependencies, Node 20+)

```bash
# Validate all scorecards against rubric/v1.json
npm run validate

# Run deterministic MCP & OpenAPI discovery on any vendor domain
node eval/discover.mjs unitpost.com --write

# Draft a scorecard from a discovery snapshot (requires ANTHROPIC_API_KEY or OPENAI_API_KEY)
ANTHROPIC_API_KEY=... node eval/grade.mjs unitpost

# Render 2x Retina scorecard PNGs + SVG badges for all vendors
npm run render-cards

# Build the static leaderboard website + static JSON API into site/dist/
npm run build:site
```

---

## Request a Vendor or Dispute a Score

* **Think a score is wrong or outdated?** [Open a Score Correction issue](https://github.com/customerio/mcp-cep-bench/issues/new?template=score-correction.yml) or edit `vendors/<slug>/scorecard.json` directly in a PR with the OpenAPI path, MCP tool name, or official doc link.
* **Want another vendor evaluated?** [Open a Vendor Request issue](https://github.com/customerio/mcp-cep-bench/issues/new?template=vendor-request.yml) with the domain (and optional MCP / OpenAPI URL). Once approved, GitHub Actions runs discovery and opens a draft PR automatically.

## License

MIT — see [LICENSE](LICENSE).
