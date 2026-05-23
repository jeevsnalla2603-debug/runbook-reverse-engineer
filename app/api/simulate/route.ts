import { DEMO_MODE, getClient, MODEL } from '@/lib/anthropic'
import { buildSimulationPrompt } from '@/lib/prompts'
import {
  MOCK_SIMULATION_TURNS,
  MOCK_DRILL_INITIAL_ACTIONS,
  MOCK_DRILL_ALERT,
} from '@/lib/mock-responses'
import type { Incident, DrillTurn, Runbook, SimulationResponse } from '@/lib/types'

export const runtime = 'nodejs'

interface RequestBody {
  incident: Incident
  runbook: Runbook
  history: DrillTurn[]
  action: string | null // null = initialize drill (return initial suggested actions)
}

export async function POST(request: Request) {
  const { incident, runbook, history, action } = (await request.json()) as RequestBody

  // Initialize: return the alert and first set of suggested actions
  if (action === null) {
    if (DEMO_MODE) {
      return Response.json({
        observation: MOCK_DRILL_ALERT,
        is_resolved: false,
        is_on_track: true,
        hint: null,
        suggested_actions: MOCK_DRILL_INITIAL_ACTIONS,
      } satisfies SimulationResponse)
    }

    // Live mode: generate initial actions from the runbook context
    const client = getClient()
    const prompt = `You are starting an on-call drill simulation for the "${runbook.service}" service.

The engineer is about to receive this alert:
"${MOCK_DRILL_ALERT}"

Based on this runbook summary: ${runbook.summary}

Generate 4 realistic initial actions the engineer might take. Make them varied — not all equally correct.

Return ONLY JSON: { "suggested_actions": ["action 1", "action 2", "action 3", "action 4"] }`

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    })

    const text = response.content[0].type === 'text' ? response.content[0].text : ''
    const parsed = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? '{}')

    return Response.json({
      observation: MOCK_DRILL_ALERT,
      is_resolved: false,
      is_on_track: true,
      hint: null,
      suggested_actions: parsed.suggested_actions ?? MOCK_DRILL_INITIAL_ACTIONS,
    } satisfies SimulationResponse)
  }

  // Demo mode: look up pre-baked response
  if (DEMO_MODE) {
    const mockResponse = MOCK_SIMULATION_TURNS[action]
    if (mockResponse) {
      return Response.json(mockResponse)
    }
    // Fallback for unmapped actions in demo mode
    return Response.json({
      observation: `$ ${action}\n\nNo notable findings. This doesn't appear to be related to the current incident.`,
      is_resolved: false,
      is_on_track: false,
      hint:
        history.filter((t) => !t.is_on_track).length >= 2
          ? 'The pods are behaving strangely at startup. What do they log when they crash?'
          : null,
      suggested_actions: [
        'Check pod health: kubectl get pods -n checkout',
        'Read crash logs: kubectl logs checkout-api-7d9f4b-xk2pl -n checkout --previous',
        'Check Redis connection count: Grafana → Redis dashboard → Connected Clients',
        'Open Grafana checkout-api SLOs dashboard',
      ],
    } satisfies SimulationResponse)
  }

  // Live mode: call Claude
  const client = getClient()
  const prompt = buildSimulationPrompt(incident, runbook.summary, history, action)

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = response.content[0].type === 'text' ? response.content[0].text : '{}'
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) {
    return Response.json({ error: 'Invalid model response' }, { status: 500 })
  }

  return Response.json(JSON.parse(jsonMatch[0]))
}
