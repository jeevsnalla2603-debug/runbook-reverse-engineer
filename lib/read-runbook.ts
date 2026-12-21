import type { Runbook } from './types'

// The generator emits one JSON data line per SSE event. Network chunks may split
// anywhere, including inside the UTF-8 bytes of a single character.
export async function readRunbook(
  body: ReadableStream<Uint8Array>,
  progress: (index: number) => void,
): Promise<Runbook> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      pending += decoder.decode(value, { stream: !done })
      const lines = pending.split('\n')
      pending = done ? '' : lines.pop() ?? ''
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        let event
        try {
          event = JSON.parse(line.slice(5))
        } catch {
          throw new Error('The response was interrupted. Generate the runbook again.')
        }
        if (event?.type === 'error') throw new Error(event.message || 'Generation failed.')
        if (event?.type === 'step' && Number.isInteger(event.stepIndex)) progress(event.stepIndex)
        if (event?.type === 'done' && Array.isArray(event.runbook?.nodes) && event.runbook.nodes.length) {
          return event.runbook
        }
      }
      if (done) throw new Error('The stream ended before a runbook arrived. Please retry.')
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
