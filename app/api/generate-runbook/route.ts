import { validateRunbook } from '@/lib/validate-runbook'
import { DEMO_MODE, getClient, MODEL } from '@/lib/anthropic'
import { buildRunbookPrompt } from '@/lib/prompts'
import { MOCK_RUNBOOK } from '@/lib/mock-responses'
import type { Incident } from '@/lib/types'

export const runtime = 'nodejs'

function sseEvent(data: unknown): string {
  return `data: ${JSON.stringify(data)}\n\n`
}

export async function POST(request: Request) {
  const { incidents } = (await request.json()) as { incidents: Incident[] }

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder()
      const send = (data: unknown) => controller.enqueue(enc.encode(sseEvent(data)))

      try {
        if (DEMO_MODE) {
          // Simulate streaming progress with the pre-baked runbook
          const totalSteps = 9
          for (let i = 0; i < totalSteps; i++) {
            send({ type: 'step', stepIndex: i })
            await new Promise((r) => setTimeout(r, 600))
          }
          send({ type: 'done', runbook: MOCK_RUNBOOK })
          controller.close()
          return
        }

        // Live mode: stream step events, then call Claude
        const stepLabels = [
          `Reading incident 1 of ${incidents.length}`,
          `Reading incident 2 of ${incidents.length}`,
          `Reading incident 3 of ${incidents.length}`,
          `Reading incident 4 of ${incidents.length}`,
          `Reading incident 5 of ${incidents.length}`,
          'Extracting failure patterns',
          'Identifying convergent paths',
          'Building decision tree',
          'Validating nodes',
        ]

        // Emit early steps while Claude processes
        for (let i = 0; i < 5; i++) {
          send({ type: 'step', stepIndex: i, label: stepLabels[i] })
          await new Promise((r) => setTimeout(r, 300))
        }

        send({ type: 'step', stepIndex: 5 })

        const client = getClient()
        const prompt = buildRunbookPrompt('checkout-api', incidents)

        let fullText = ''
        const response = await client.messages.stream({
          model: MODEL,
          max_tokens: 8192,
          messages: [{ role: 'user', content: prompt }],
        })

        let lastStepSent = 5
        let charCount = 0
        for await (const chunk of response) {
          if (
            chunk.type === 'content_block_delta' &&
            chunk.delta.type === 'text_delta'
          ) {
            fullText += chunk.delta.text
            charCount += chunk.delta.text.length
            // Emit fake progress steps as tokens arrive
            if (charCount > 500 && lastStepSent < 6) {
              send({ type: 'step', stepIndex: 6 })
              lastStepSent = 6
            }
            if (charCount > 1500 && lastStepSent < 7) {
              send({ type: 'step', stepIndex: 7 })
              lastStepSent = 7
            }
            if (charCount > 3000 && lastStepSent < 8) {
              send({ type: 'step', stepIndex: 8 })
              lastStepSent = 8
            }
          }
        }

        // Parse the JSON response
        const jsonMatch = fullText.match(/\{[\s\S]*\}/)
        if (!jsonMatch) throw new Error('Model did not return valid JSON')
        const runbook = validateRunbook(
          JSON.parse(jsonMatch[0]),
          incidents.map((incident) => incident.id),
        )

        send({ type: 'done', runbook })
        controller.close()
      } catch (err) {
        send({
          type: 'error',
          message: err instanceof Error ? err.message : 'Unknown error',
        })
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  })
}
