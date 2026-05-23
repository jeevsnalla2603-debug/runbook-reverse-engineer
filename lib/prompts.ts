import type { Incident, DrillTurn } from './types'

/**
 * RUNBOOK GENERATION PROMPT
 *
 * Design goals:
 * 1. Specificity over generality — every check must name an actual tool,
 *    command, or Grafana panel from the postmortem evidence. "Check the logs"
 *    is useless at 3am; `kubectl logs -n checkout -l app=checkout-api | grep
 *    ECONNREFUSED` is actionable.
 *
 * 2. Recurrence weights priority — failure modes appearing in multiple
 *    incidents belong closer to the root of the investigation tree. This
 *    encodes the statistical insight that common failures should be ruled out
 *    first.
 *
 * 3. DAG structure — nodes with multiple parent_ids model investigation paths
 *    that converge. E.g. "check Redis connected_clients" might be reached via
 *    both "high memory" and "connection timeout" symptoms. Deduplicating these
 *    avoids the runbook teaching the same check twice.
 *
 * 4. Preserve citations — each node traces to incident IDs so an engineer can
 *    pull up the full postmortem when a check produces an unexpected result.
 *
 * 5. Icon hints — nodes self-classify (terminal/graph/database/etc.) so the
 *    visualization layer can render appropriate SRE iconography without
 *    requiring AI involvement at render time.
 *
 * 6. expected_findings is the simulation contract — the drill simulation
 *    prompt uses this field as ground truth for what the engineer should
 *    observe when they execute the check. It must be specific enough to be
 *    recognizable in a realistic ops output.
 */
export function buildRunbookPrompt(
  serviceName: string,
  postmortems: Incident[]
): string {
  return `You are a senior SRE who has just inherited on-call responsibility for the "${serviceName}" service.
You have read every past incident for this service and are writing a diagnostic runbook for a new on-call engineer.

## SOURCE INCIDENTS

${postmortems
  .map(
    (p) => `### ${p.id}: ${p.title}
Date: ${p.date} | Duration: ${p.duration} | Severity: ${p.severity}
Impact: ${p.impact}

Root Cause: ${p.root_cause}

Contributing Factors:
${p.contributing_factors.map((f) => `- ${f}`).join('\n')}

Timeline:
${p.timeline.map((t) => `[${t.time}] ${t.event}`).join('\n')}

Full Postmortem:
${p.body}`
  )
  .join('\n\n---\n\n')}

## YOUR TASK

Synthesize a diagnostic runbook as a directed acyclic graph (DAG) of investigation steps.

Build the DAG by:
1. Identifying RECURRING PATTERNS — failure classes appearing in multiple incidents belong closer to the root (check them first)
2. Writing SPECIFIC CHECKS — not "check memory" but the exact kubectl command, Prometheus query, or Grafana panel name from the postmortems
3. Modeling CONVERGENT PATHS — if two different symptoms lead to the same investigation step, give that step multiple parent_ids (this creates the DAG structure)
4. Ensuring LEAF NODES are resolution actions — every branch must terminate in an action that fixes the problem

## OUTPUT FORMAT

Return ONLY valid JSON — no markdown fences, no explanation. Exactly this schema:

{
  "service": "${serviceName}",
  "generated_at": "<ISO8601>",
  "summary": "<2-3 sentences: what this service does, the dominant failure class a new engineer should know about, and the most important investigation instinct>",
  "nodes": [
    {
      "id": "<unique string, e.g. node-root or node-redis-check>",
      "parent_ids": [],
      "type": "symptom",
      "label": "<max 8 words — fits in a node box>",
      "symptom": "<what triggers investigation — exact alert name, metric threshold, or observable symptom>",
      "check": "<exact command or action — kubectl command, PromQL query, Grafana panel name, log grep, pg_stat query>",
      "expected_findings": "<what the engineer sees on screen if this node's condition is true — real numbers, pod names, error strings from the incident history>",
      "reasoning": "<why this check — reference specific incident IDs and what they taught us>",
      "citations": ["INC-001"],
      "priority": 1,
      "icon": "alert | terminal | graph | clock | database | network | deploy"
    }
  ]
}

## QUALITY REQUIREMENTS

- Total nodes: 18–28
- Tree depth: 4–6 levels from root to resolution leaf
- Every non-root node MUST have at least one citation
- Checks must be copy-pasteable — a reader should be able to run them verbatim
- Prefer evidenced failure modes; if you extrapolate beyond the incidents, label the node's reasoning with "[EXTRAPOLATED]"
- The failure class that appeared in the most incidents should inform the root branch or appear within 2 hops of the root
- icon values: "alert" for initial symptom nodes, "terminal" for CLI checks, "graph" for dashboard/metrics checks, "clock" for time-based checks (cert expiry, slow burns), "database" for DB checks, "network" for connectivity/dependency checks, "deploy" for deployment/config checks`
}

/**
 * DRILL SIMULATION PROMPT
 *
 * Design goals:
 * 1. Roleplay fidelity — the LLM plays the role of the monitoring system,
 *    logs, and dashboards. It never breaks character to say "as an AI..."
 *
 * 2. Stateful progression — each turn is informed by the full history of what
 *    the engineer has checked so far. The simulation should reflect state
 *    changes (e.g. if they restarted a pod, subsequent checks should show the
 *    pod running but possibly still recovering).
 *
 * 3. Fair but challenging — on-track actions get clear signals; off-track
 *    actions get realistic negative results (not fabricated red herrings).
 *    The goal is to teach, not trick.
 *
 * 4. Suggested actions are the click-only interface — the LLM generates the
 *    next 3-4 actions the engineer could take. These should be realistic and
 *    varied: one obvious next step, one alternative investigation path, one
 *    that would be reasonable in a different failure class (tests knowledge).
 *
 * 5. Hints are a last resort — only offered after 3+ turns without progress.
 *    Subtle, not a spoiler: "Have you checked what the pods were doing at
 *    the time the alert fired?" not "Run kubectl describe pod".
 *
 * 6. Debrief is the learning moment — when resolved, the debrief explains
 *    which incident this was based on, the actual resolution path, and where
 *    the engineer diverged. This is the pedagogical payoff.
 */
export function buildSimulationPrompt(
  incident: Incident,
  runbookSummary: string,
  history: DrillTurn[],
  currentAction: string
): string {
  const turnCount = history.length
  const offTrackCount = history.filter((t) => !t.is_on_track).length
  const needsHint = offTrackCount >= 3 && !history.some((t) => t.hint !== null)

  return `You are a realistic incident simulation engine. You are the monitoring systems, logs, and dashboards that an on-call engineer queries during a live incident.

## SERVICE CONTEXT
${runbookSummary}

## GROUND TRUTH (hidden from the engineer)
Incident: ${incident.id} — ${incident.title}
Root cause: ${incident.root_cause}
Resolution: ${incident.action_items[0]}

Timeline for reference:
${incident.timeline.map((t) => `[${t.time}] ${t.event}`).join('\n')}

## INVESTIGATION HISTORY SO FAR
${
  history.length === 0
    ? 'The engineer has not yet taken any action.'
    : history
        .map(
          (t, i) =>
            `Turn ${i + 1}: Engineer ran "${t.action}"\nResult: ${t.observation}`
        )
        .join('\n\n')
}

## ENGINEER'S CURRENT ACTION
"${currentAction}"

## YOUR TASK

Respond as the monitoring system. Show what the engineer would actually see: realistic metrics, log lines, kubectl output, Grafana panel readings, error messages. Use real-looking pod names, IP addresses, timestamps, and numbers that are consistent with the incident timeline.

Rules:
- If this action would reveal information relevant to the root cause: show a clear signal with specific numbers
- If this action is unrelated to the root cause: return a plausible but negative/neutral result
- If this action would find the root cause directly: make it obvious — be the smoking gun
- Never break character. You are the tools, not an AI assistant.
- Keep observations under 200 words — a real terminal has limited space

After the observation, generate 3–4 suggested next actions the engineer could take. Make them realistic and varied:
- At least one that continues the logical investigation thread
- At least one alternative investigation path
- At most one that is a reasonable action for a different failure class (tests knowledge)

${needsHint ? `HINT REQUIRED: The engineer has been stuck for ${offTrackCount} turns. Include a subtle hint in the hint field — not a spoiler, just a nudge toward the right investigation path.` : ''}

Return ONLY valid JSON matching this schema:
{
  "observation": "<what the engineer sees — realistic CLI/dashboard output>",
  "is_resolved": <true if this action conclusively resolves the incident>,
  "is_on_track": <true if this action is relevant to the actual root cause>,
  "hint": <null | "subtle hint string — only if engineer is stuck">,
  "suggested_actions": ["action 1", "action 2", "action 3"],
  "debrief": <null | {
    "incident_id": "${incident.id}",
    "incident_title": "${incident.title}",
    "resolution_path": "<what the actual on-call engineer did to resolve this>",
    "divergence_points": ["<step where this engineer diverged>"]
  }>
}`
}
