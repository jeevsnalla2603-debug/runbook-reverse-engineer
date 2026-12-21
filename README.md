# Runbook Reverse Engineer

[![Verify](https://github.com/jeevsnalla2603-debug/runbook-reverse-engineer/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/jeevsnalla2603-debug/runbook-reverse-engineer/actions/workflows/verify.yml) · [Interview walkthrough](DEMO.md) · [DawnDusk](https://github.com/jeevsnalla2603-debug/dawndusk)

A checkout alert could mean a pod crash, a flag change, or a database lock. This app turns five synthetic postmortems into a diagnostic graph, links checks to incident evidence, and lets an engineer rehearse the investigation.

## Run it locally

Use Node.js 24 and npm. The default walkthrough needs no API key.

```bash
git clone https://github.com/jeevsnalla2603-debug/runbook-reverse-engineer.git
cd runbook-reverse-engineer
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). To run both projects together, start the second with `npm run dev -- --port 3001` and open [localhost:3001](http://localhost:3001).

## Try a two-minute investigation

1. Choose **Explore the runbook**. The included graph has 16 nodes. Select a node to inspect its reasoning.
2. Open **Evidence**, select **INC-005**, and search for `lock`. Compare the expected findings with the incident timeline. Reset the filter to inspect other paths.
3. Choose **Start drill** and check pod health. Follow the simulated observations through crash logs and Redis connections. The app never executes commands on a cluster.
4. Choose **Export MD**. The export includes reasoning, expected findings and citations. A shared step is written once and referenced by ID elsewhere.

## How it works

```mermaid
flowchart TD
    A[Five incident records] --> B{Generation mode}
    B -->|No key| C[Included graph]
    B -->|Server key| D[Claude generation]
    C --> E[Graph and citation validation]
    D --> E
    E -->|Valid| F[Stream result to browser]
    E -->|Invalid| G[Display error and retry]
    F --> H[Runbook and evidence explorer]
    H --> I[Simulated drill]
    H --> J[Markdown handoff]
```

**Graph structure.** A check can have multiple parents. Pod crashes and rising latency can both lead to checking Redis connections. [The validator](lib/validate-runbook.ts) checks unique node IDs, known parents, citation references and node fields. A topological traversal detects cycles in O(V + E) graph work. Citation checks add work proportional to the total references. A valid ID does not establish that a command is safe or that a citation supports a claim.

**Streaming.** [The reader](lib/read-runbook.ts) buffers unfinished lines and preserves multibyte characters across network chunks. The server emits progress milestones, then a completed graph or an error. Milestones are illustrative. Only the completed graph is saved in session storage. Direct navigation opens the included graph unless a graph is already stored in this tab.

**Evidence.** Coverage counts incidents cited by at least one non-root node. The root is excluded because a broad symptom can mention many incidents without providing a useful diagnostic step. Coverage measures references, not accuracy.

**Scope.** The ingestion screen uses the [checkout fixture](data/sample-service.json). The no-key drill follows a scripted Redis incident. Live drills use an incident from the sample set. Neither mode connects to production monitoring.

## Verification

```bash
npm test
npm run typecheck
npm run build
```

`npm run verify` runs all three. [GitHub Actions](.github/workflows/verify.yml) also starts the production server and runs [a Chrome walkthrough](tests/walkthrough.mjs) on pull requests and pushes to `main`.

The tests cover shared paths, disconnected cycles, missing sources, duplicate IDs, split Unicode events, truncated streams and the bundled graph. The browser test generates a runbook, searches evidence, launches a drill and downloads Markdown.

## Live mode and boundaries

To enable Claude, put `ANTHROPIC_API_KEY` in `.env.local` and restart the server. Model requests can incur charges. The model ID lives in [lib/anthropic.ts](lib/anthropic.ts). Use synthetic or redacted inputs. Live requests send incident content to the model provider. Keep the key server-side and out of source control.

The automated demo uses no model credentials. It checks application behavior, not the factual quality of model answers. Before exposing a paid endpoint publicly, add authentication, rate limits, and a budget. Review outputs with an incident owner before acting on them.

---

Built by **Jeevitha Nallabothula** · [GitHub](https://github.com/jeevsnalla2603-debug)
