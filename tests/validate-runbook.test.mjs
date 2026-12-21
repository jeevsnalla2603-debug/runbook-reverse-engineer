// Run with Node 22.18+ using node --test tests/validate-runbook.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { validateRunbook } from '../lib/validate-runbook.ts'

function node(id, parent_ids = []) {
  return { id, parent_ids, label: id, type: parent_ids.length ? 'check' : 'symptom',
    citations: parent_ids.length ? ['INC-001'] : [], priority: 1, icon: 'alert',
    symptom: '', check: '', expected_findings: '', reasoning: '' }
}

const root = node('root')
const check = node('check', ['root'])
const validate = nodes => validateRunbook({
  service: 'checkout-api', generated_at: '2026-12-20T00:00:00Z', summary: 'Demo', nodes,
}, ['INC-001'])

test('accepts a converging graph in arbitrary order', () => {
  const nodes = [node('join', ['check', 'other']), check, node('other', ['root']), root]
  assert.equal(validate(nodes).nodes, nodes)
})

for (const [reason, nodes] of [
  ['missing nodes', []],
  ['duplicate node ID', [root, root]],
  ['invalid node fields', [null]],
  ['unknown parent', [check]],
  ['invalid parent list', [root, node('a', ['root', 'root'])]],
  ['missing citations', [root, { ...check, citations: [] }]],
  ['unknown incident citation', [root, { ...check, citations: ['INC-999'] }]],
  ['cycle detected', [root, node('x', ['y']), node('y', ['x'])]],
]) {
  test('rejects ' + reason, () => assert.throws(() => validate(nodes), new RegExp(reason)))
}
