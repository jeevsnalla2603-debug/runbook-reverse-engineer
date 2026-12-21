# Interview walkthrough · Runbook Reverse Engineer

**Opening**

> When checkout slows down, a new on-call engineer may have five incident reports and no idea which one to open. I wanted the first useful check to be easy to find and easy to question. I built a graph that connects each investigation step to evidence from previous incidents.

Start with `npm ci` and `npm run dev`. Leave `ANTHROPIC_API_KEY` unset for the repeatable scenario. Open [the app](http://localhost:3000) in a fresh tab.

## Three-minute demonstration

| Time | Show | Explain |
| --- | --- | --- |
| 0:00 | Choose **Inspect the five incidents**, expand INC-005 and generate a runbook. | These are synthetic checkout incidents. The key-free path loads an included graph and exercises the same structural checks as live generation. |
| 0:35 | Inspect **Check Redis connection count** in the graph. | Two investigation paths can reach the same check. Multiple parents let me maintain that check in one place. |
| 1:00 | Open **Evidence**, select INC-005 and search `lock`. Expand the original timeline. | Check the claim against the source. A matching citation ID is only the first check. |
| 1:35 | Start the drill and follow the sequence below. | This is a simulation. No commands run on a cluster. The app tracks the decisions and hints. |
| 2:35 | Show the debrief and **Export MD**. | Shared steps appear once with ID references. The exported graph can be reviewed without the UI. |

## Rehearsal path

Choose **Check pod health** → **Read crash logs** → **Check Redis connection count** → **Scale down replicas** → **Reduce connection pool size**. This is the scripted scenario's path. Live model responses can differ. Treat the mitigation as a simulation detail, never as general production guidance.

## Questions to expect

**Why a graph?** A tree would duplicate the Redis check. A general graph could loop. I allow multiple parents and reject cycles with a topological traversal. Even a disconnected cycle leaves unprocessed nodes.

**What was a tricky failure?** The browser can receive half a JSON line, or even half a Unicode character, in a single read. The reader keeps partial data until it has a complete event. A malformed event or early end now produces a visible error. [See the regression tests](tests/stream.test.mjs).

**How would you evaluate the AI?** I would hold out one incident at a time, generate from the others and have an SRE judge the first useful check, unsupported commands and citation accuracy. I would track time to the first correct check against reading the reports. These are proposed measurements, not observed results.

**What would you change before production?** Add team-scoped authorization, incident redaction, review and versioning for approved runbooks, and per-team model budgets. Keep command execution separate from the generation service.
