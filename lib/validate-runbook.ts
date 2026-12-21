import type { Runbook, RunbookNode } from './types'

const icons = new Set(['alert', 'terminal', 'graph', 'clock', 'database', 'network', 'deploy'])
const kinds = new Set(['symptom', 'check', 'resolution'])

function requireValid(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error('Invalid generated runbook: ' + reason)
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(s => typeof s === 'string' && s.trim() !== '')
}

export function validateRunbook(value: unknown, incidentIds: string[]): Runbook {
  const book = value as Partial<Runbook> | null
  requireValid(book && strings([book.service, book.summary, book.generated_at]), 'missing metadata')
  requireValid(Array.isArray(book.nodes) && book.nodes.length > 0, 'missing nodes')

  const sources = new Set(incidentIds)
  const nodes = new Map<string, RunbookNode>()
  for (const node of book.nodes) {
    requireValid(node && strings([node.id, node.label]) && kinds.has(node.type) &&
      icons.has(node.icon) && Number.isFinite(node.priority) &&
      [node.symptom, node.check, node.expected_findings, node.reasoning]
        .every(field => typeof field === 'string'), 'invalid node fields')
    requireValid(!nodes.has(node.id), 'duplicate node ID')
    requireValid(strings(node.parent_ids) && new Set(node.parent_ids).size === node.parent_ids.length,
      'invalid parent list')
    requireValid(strings(node.citations) && (node.parent_ids.length === 0 || node.citations.length > 0),
      'missing citations')
    requireValid(node.citations.every((id: string) => sources.has(id)), 'unknown incident citation')
    nodes.set(node.id, node)
  }

  // Topological traversal permits converging paths and detects disconnected cycles.
  const children = new Map<string, string[]>()
  const remaining = new Map<string, number>()
  const ready: string[] = []
  for (const { id, parent_ids } of nodes.values()) {
    remaining.set(id, parent_ids.length)
    if (!parent_ids.length) ready.push(id)
    for (const parent of parent_ids) {
      requireValid(nodes.has(parent), 'unknown parent')
      const list = children.get(parent) ?? []
      list.push(id)
      children.set(parent, list)
    }
  }

  for (let i = 0; i < ready.length; i++) {
    for (const child of children.get(ready[i]) ?? []) {
      const count = remaining.get(child)! - 1
      remaining.set(child, count)
      if (count === 0) ready.push(child)
    }
  }
  requireValid(ready.length === nodes.size, 'cycle detected')
  return book as Runbook
}
