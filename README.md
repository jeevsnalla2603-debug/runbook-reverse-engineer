# Runbook Reverse Engineer

> Turn historical incident postmortems into interactive runbooks your on-call engineers can train against.

---

## The Problem

Teams write careful postmortems after every incident. Then they sit in Confluence, unread, until the senior engineer who wrote them leaves.

The new on-call inherits 50+ documents they can't read before a 3am page — and even if they could, raw postmortems aren't navigable under pressure. The investigation intuition those documents encode — *"memory pressure almost always precedes connection pool failure"*, *"check the feature flag audit log before assuming infrastructure"* — stays locked in prose.

This is a Forward Deployed Engineer's problem in miniature: synthesizing scattered institutional knowledge into something a new person can act on immediately.

## What This Builds

**Runbook Reverse Engineer** reads a set of historical incident postmortems and produces two artifacts:

1. **An interactive decision tree** — a directed acyclic graph of investigation steps, weighted by recurrence (failure modes that appeared in 3 of 5 incidents sit near the root). Each node is specific: exact `kubectl` commands, Grafana panel names, PromQL queries from the actual incident history. Click any node to see the reasoning and which incidents informed it.

2. **A drill simulator** — hit "Run a drill" and receive a realistic PagerDuty-style alert. The LLM plays your monitoring system: it shows you what `kubectl get pods` would output, what Grafana shows, what's in the logs. Click through suggested actions until you resolve the incident — or give up. At the end, you see which past incident the drill was based on and where you diverged from the actual resolution path.

## Design Decisions

**Why a DAG, not a tree?**
Real investigations have convergent paths. "Check Redis connected clients" is the right next step whether you arrived via "pods are OOM-killing" or "connections timing out at startup." Duplicating that node would teach an engineer to run the same check twice. The DAG models how experienced SREs actually think.

**Why click-only simulation?**
Freeform input is impressive in a demo but hard to convey in a screenshot or recruiter walkthrough. Click-only means you can show the full investigation arc quickly. The LLM still generates each set of suggested actions dynamically — so the options change based on what you've already checked.

**Why no database?**
Postmortems are read-once-write-rarely documents. Storing the generated runbook in `sessionStorage` between the ingest and runbook pages eliminates a dependency while keeping the demo self-contained. In production you'd want persistence, but for a portfolio proof-of-concept this removes a whole infrastructure layer.

**Why Demo Mode?**
The app is fully functional without an API key. The ingest-to-runbook generation flow, the decision tree, and the drill simulator all work with pre-baked responses that are realistic enough to demo. This matters for portfolio use: an interviewer clicking around shouldn't need to provision a key.

**The runbook generation prompt** (see `lib/prompts.ts`) does three things most "summarize these documents" prompts don't:
- Forces recurrence weighting — failure modes that appear in multiple incidents must appear closer to the root
- Demands specificity — "check memory" is rejected in favor of `kubectl top pods -n checkout`
- Preserves citations — every node traces to incident IDs so the engineer can read the source when needed

## Stack

- **Next.js 16** (App Router, TypeScript)
- **Tailwind CSS** — dark ops aesthetic (Grafana/Datadog palette)
- **@xyflow/react** — React Flow for the decision tree DAG
- **@dagrejs/dagre** — automatic layout algorithm for the DAG
- **@anthropic-ai/sdk** — Claude claude-sonnet-4-5, server-side only

## Running Locally

```bash
git clone <repo>
cd reverse-engineer
npm install

# Optional — app works without this (Demo Mode)
cp .env.example .env.local
# Add your Anthropic API key to .env.local

npm run dev
# → http://localhost:3000
```

## Deploy to Vercel

```bash
npm install -g vercel
vercel
# Add ANTHROPIC_API_KEY in Vercel project settings → Environment Variables
```

Fits comfortably within Vercel free tier — no persistent compute, no database.

## What I'd Build Next

**PagerDuty / Opsgenie integration** — pull real incidents directly from your alerting platform instead of requiring manual postmortem paste. The ingestion pipeline is already structured for this.

**Auto-update on new incidents** — when a new postmortem is filed, diff the existing runbook against it and surface nodes that should be added or promoted (recurrence weight increased).

**Multi-service knowledge graph** — today the runbook is per-service. In a real environment, checkout-api depends on Redis, PostgreSQL, and Stripe — failures in those services propagate. A cross-service graph would let you model those propagation paths.

**Fine-tuning on team-specific patterns** — the prompt currently extracts patterns from the text. With enough incidents (50+), fine-tuning a smaller model on team-specific postmortem format would produce more consistent structured output and reduce token cost per generation.

**Runbook diff and versioning** — as the service evolves, the runbook should too. A diff view showing which nodes were added, removed, or reweighted after a new set of incidents would make the evolution of team knowledge visible.

## Sample Data

`data/sample-service.json` contains 5 synthetic postmortems for a fictional `checkout-api` service, written in the style of Cloudflare and GitHub public postmortems. Each is 300–500 words with a realistic timeline, contributing factors, and action items.

The five incidents cover distinct failure classes — memory pressure cascade, feature flag misconfiguration, external dependency outage, certificate expiry, and database lock contention — while sharing a cross-cutting pattern: 3 of 5 involve resource exhaustion (memory, connection pool, or lock contention). This pattern is what the runbook generation prompt discovers and promotes to the root of the decision tree.
