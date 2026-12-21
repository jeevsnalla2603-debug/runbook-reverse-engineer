import test from 'node:test'
import assert from 'node:assert/strict'
import sample from '../data/sample-service.json' with { type: 'json' }
import { MOCK_RUNBOOK } from '../lib/mock-responses.ts'
import { validateRunbook } from '../lib/validate-runbook.ts'
import { readRunbook } from '../lib/read-runbook.ts'

function stream(text, size = 256) {
  const bytes = new TextEncoder().encode(text)
  return new ReadableStream({ start(controller) {
    for (let i = 0; i < bytes.length; i += size) controller.enqueue(bytes.slice(i, i + size))
    controller.close()
  } })
}
const done = 'data: ' + JSON.stringify({ type: 'done', runbook: { nodes: [{ label: 'Δ → ✓' }] } })
for (const size of [1, 7, 1024]) {
  test('decodes progress and a final unterminated line at chunk size ' + size, async () => {
    const seen = []
    const result = await readRunbook(stream(': ping\r\ndata: {"type":"step","stepIndex":2}\r\n\r\n' + done, size), n => seen.push(n))
    assert.deepEqual(seen, [2])
    assert.equal(result.nodes[0].label, 'Δ → ✓')
  })
}
for (const [message, reason] of [
  ['data: {"type":"error","message":"Bad citation"}\n\n', /Bad citation/],
  ['data: {"type":"step"}\n', /ended/],
  ['data: {', /interrupted/],
]) {
  test('rejects ' + reason, async () => {
    const body = stream(message)
    await assert.rejects(readRunbook(body, () => {}), reason)
    assert.equal(body.locked, false)
  })
}
test('the shipped drill graph passes the live validator', () => {
  assert.equal(validateRunbook(MOCK_RUNBOOK, sample.incidents.map(i => i.id)), MOCK_RUNBOOK)
})
