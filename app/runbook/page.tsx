'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import AlertBanner from '@/components/simulation/AlertBanner'
import SimulationChat from '@/components/simulation/SimulationChat'
import ActionInput from '@/components/simulation/ActionInput'
import { MOCK_RUNBOOK } from '@/lib/mock-responses'
import type { Runbook, DrillTurn, SimulationResponse, Incident } from '@/lib/types'
import serviceData from '@/data/sample-service.json'

// React Flow requires client-only — use dynamic import with ssr: false
const DecisionTree = dynamic(
  () => import('@/components/runbook/DecisionTree'),
  { ssr: false, loading: () => <TreeSkeleton /> }
)

type Tab = 'tree' | 'evidence' | 'drill'

interface DrillState {
  alert: string
  incident: Incident | null
  history: DrillTurn[]
  suggestedActions: string[]
  isResolved: boolean
  loading: boolean
  debrief: SimulationResponse['debrief'] | null
}

const INITIAL_DRILL: DrillState = {
  alert: '',
  incident: null,
  history: [],
  suggestedActions: [],
  isResolved: false,
  loading: false,
  debrief: null,
}

export default function RunbookPage() {
  const [runbook, setRunbook] = useState<Runbook>(MOCK_RUNBOOK)
  const [activeTab, setActiveTab] = useState<Tab>('tree')
  const [drill, setDrill] = useState<DrillState>(INITIAL_DRILL)
  const [drillError, setDrillError] = useState('')
  const [mode, setMode] = useState('Sample graph')
  const chatBottomRef = useRef<HTMLDivElement>(null)

  // Load runbook from sessionStorage (set by ingest page after generation)
  useEffect(() => {
    const stored = sessionStorage.getItem('runbook')
    if (stored) {
      try {
        setRunbook(JSON.parse(stored))
        if (sessionStorage.getItem('runbook-mode') === 'live') setMode('Model graph')
      } catch {
        // Fall back to mock
      }
    }
  }, [])

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [drill.history])

  const incidents = serviceData.incidents as Incident[]

  function exportMarkdown() {
    const lines: string[] = [
      `# Runbook: ${runbook.service}`,
      `> Generated: ${new Date(runbook.generated_at).toLocaleDateString()}`,
      '',
      `## Summary`,
      runbook.summary,
      '',
      `## Decision Tree`,
      '',
    ]

    const rootNodes = runbook.nodes.filter((n) => n.parent_ids.length === 0)
    const visited = new Set<string>()
    function addNode(nodeId: string, depth: number) {
      const node = runbook.nodes.find((n) => n.id === nodeId)
      if (!node) return
      const indent = '  '.repeat(depth)
      if (visited.has(nodeId)) {
        lines.push(indent + '- Shared step → ' + node.label + ' (' + node.id + ')')
        return
      }
      visited.add(nodeId)
      lines.push(`${indent}- **${node.label}** [${node.type}]`)
      lines.push(`${indent}  - Check: \`${node.check}\``)
      lines.push(indent + '  - ID: ' + node.id)
      if (node.expected_findings) lines.push(indent + '  - Expected: ' + node.expected_findings)
      if (node.reasoning) lines.push(indent + '  - Rationale: ' + node.reasoning)
      if (node.citations.length > 0) {
        lines.push(`${indent}  - Citations: ${node.citations.join(', ')}`)
      }
      const children = runbook.nodes.filter((n) => n.parent_ids.includes(nodeId))
      children.forEach((c) => addNode(c.id, depth + 1))
    }
    rootNodes.forEach((n) => addNode(n.id, 0))

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `runbook-${runbook.service}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const startDrill = useCallback(async () => {
    setDrillError('')
    // Pick a random incident as ground truth
    const incident = incidents[Math.floor(Math.random() * incidents.length)]
    setDrill({ ...INITIAL_DRILL, loading: true })
    setActiveTab('drill')

    try {
      const res = await fetch('/api/simulate', {
        method: 'POST', signal: AbortSignal.timeout(60000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incident, runbook, history: [], action: null }),
      })
      const data = await readTurn(res)
      setDrill({
        alert: data.observation,
        incident,
        history: [],
        suggestedActions: data.suggested_actions,
        isResolved: false,
        loading: false,
        debrief: null,
      })
    } catch {
      setDrillError('The drill could not start. Try again when the service is available.')
      setDrill(INITIAL_DRILL)
    }
  }, [incidents, runbook])

  const handleAction = useCallback(
    async (action: string) => {
      if (!drill.incident || drill.loading) return

      setDrillError('')
      setDrill((prev) => ({ ...prev, loading: true }))

      try {
        const res = await fetch('/api/simulate', {
          method: 'POST', signal: AbortSignal.timeout(60000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            incident: drill.incident,
            runbook,
            history: drill.history,
            action,
          }),
        })
        const data = await readTurn(res)

        const newTurn: DrillTurn = {
          action,
          observation: data.observation,
          is_on_track: data.is_on_track,
          hint: data.hint,
        }

        setDrill((prev) => ({
          ...prev,
          history: [...prev.history, newTurn],
          suggestedActions: data.is_resolved ? [] : data.suggested_actions,
          isResolved: data.is_resolved,
          loading: false,
          debrief: data.debrief ?? null,
        }))
      } catch {
        setDrillError('The last action failed. Your progress is saved here. Try the action again.')
        setDrill((prev) => ({ ...prev, loading: false }))
      }
    },
    [drill.incident, drill.history, drill.loading, runbook]
  )

  return (
    <main style={{ background: 'var(--bg-primary)', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Nav */}
      <nav
        className="flex flex-wrap gap-3 items-center justify-between px-4 py-3 flex-shrink-0"
        style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}
      >
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2">
            <span style={{ color: 'var(--accent-green)' }}>⬡</span>
            <span className="font-semibold tracking-tight mono text-sm" style={{ color: 'var(--text-primary)' }}>
              runbook<span style={{ color: 'var(--accent-green)' }}>·</span>re
            </span>
          </Link>
          <span style={{ color: 'var(--border)' }}>·</span>
          <span className="mono text-xs" style={{ color: 'var(--text-secondary)' }}>
            {runbook.service}
          </span>
          <span className="mono text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-card)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
            {runbook.nodes.length} nodes
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Tabs */}
          <div
            className="flex rounded-lg p-0.5"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
          >
            {(['tree', 'evidence', 'drill'] as Tab[]).map((tab) => (
              <button
                key={tab} aria-pressed={activeTab === tab} disabled={tab === 'drill' && drill.loading && !drill.incident}
                onClick={() => tab === 'drill' && !drill.incident ? startDrill() : setActiveTab(tab)}
                className="px-4 py-1.5 rounded mono text-xs transition-all"
                style={{
                  background: activeTab === tab ? 'var(--bg-card-hover)' : 'transparent',
                  color: activeTab === tab ? 'var(--text-primary)' : 'var(--text-muted)',
                  border: activeTab === tab ? '1px solid var(--border-bright)' : '1px solid transparent',
                }}
              >
                {tab === 'tree' ? 'Runbook' : tab === 'evidence' ? 'Evidence' : 'Drill'}
              </button>
            ))}
          </div>

          <button
            onClick={exportMarkdown}
            className="mono text-xs px-3 py-1.5 rounded-lg border transition-all"
            style={{
              borderColor: 'var(--border)',
              color: 'var(--text-secondary)',
              background: 'transparent',
            }}
          >
            ↓ Export MD
          </button>

          <button
            disabled={drill.loading}
            onClick={startDrill}
            className="mono text-xs px-3 py-1.5 rounded-lg font-semibold transition-all"
            style={{
              background: 'var(--accent-red)',
              color: 'white',
            }}
          >
            {drill.incident ? 'Restart drill' : 'Start drill'}
          </button>
        </div>
      </nav>

      {/* Summary bar */}
      <div
        className="px-6 py-3 flex-shrink-0 border-b"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}
      >
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)', maxWidth: '900px' }}>
          <strong style={{ color: 'var(--accent-green)' }}>{mode} · </strong>{runbook.summary}
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'evidence' && <Evidence runbook={runbook} incidents={incidents} />}
        {activeTab === 'tree' && (
          <div style={{ height: '100%' }}>
            <DecisionTree runbook={runbook} incidents={incidents} />
          </div>
        )}

        {activeTab === 'drill' && (
          <div className="h-full flex flex-col max-w-3xl mx-auto px-6 py-6 overflow-y-auto">
            {drillError && <p role="alert" className="mb-4 text-sm text-red-300">{drillError}</p>}
            {drill.history.length > 0 && <p className="mono text-xs mb-3">{drill.history.length} actions · {drill.history.filter(turn => turn.is_on_track).length} on track · {drill.history.filter(turn => turn.hint).length} hints</p>}
            {/* Alert */}
            {drill.alert && (
              <div className="mb-6 flex-shrink-0">
                <AlertBanner
                  alert={drill.alert}
                  serviceName={runbook.service}
                />
              </div>
            )}

            {/* Loading state */}
            {drill.loading && drill.history.length === 0 && (
              <div className="flex items-center gap-3 mb-4">
                <div
                  className="w-2 h-2 rounded-full"
                  style={{
                    background: 'var(--accent-blue)',
                    animation: 'pulse 1.5s ease-in-out infinite',
                  }}
                />
                <span className="mono text-xs" style={{ color: 'var(--text-muted)' }}>
                  Initializing drill…
                </span>
              </div>
            )}

            {/* Chat history */}
            <div className="flex-1">
              <SimulationChat history={drill.history} />
              <div ref={chatBottomRef} />
            </div>

            {/* Resolved — debrief */}
            {drill.isResolved && drill.debrief && (
              <div
                className="mt-6 rounded-xl p-5 fade-in"
                style={{
                  background: 'rgba(57, 211, 83, 0.05)',
                  border: '1px solid rgba(57, 211, 83, 0.3)',
                }}
              >
                <div className="mono text-xs mb-3" style={{ color: 'var(--accent-green)' }}>
                  ✓ INCIDENT RESOLVED · DEBRIEF
                </div>
                <div className="mb-3">
                  <div className="mono text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                    Based on:
                  </div>
                  <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    {drill.debrief.incident_id} — {drill.debrief.incident_title}
                  </p>
                </div>
                <div className="mb-3">
                  <div className="mono text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                    Actual resolution path:
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {drill.debrief.resolution_path}
                  </p>
                </div>
                {drill.debrief.divergence_points.length > 0 && (
                  <div>
                    <div className="mono text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                      Where you diverged:
                    </div>
                    <ul className="space-y-1">
                      {drill.debrief.divergence_points.map((d, i) => (
                        <li key={i} className="text-sm" style={{ color: 'var(--accent-orange)' }}>
                          · {d}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <button
                  onClick={startDrill}
                  className="mt-4 mono text-xs px-4 py-2 rounded-lg"
                  style={{
                    background: 'var(--accent-green)',
                    color: '#0a0a0f',
                  }}
                >
                  Run another drill →
                </button>
              </div>
            )}

            {/* Action input */}
            {!drill.isResolved && drill.suggestedActions.length > 0 && (
              <div className="mt-6 flex-shrink-0">
                <ActionInput
                  suggestedActions={drill.suggestedActions}
                  onAction={handleAction}
                  disabled={drill.loading}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  )
}

function TreeSkeleton() {
  return (
    <div
      className="h-full flex items-center justify-center"
      style={{ background: 'var(--bg-primary)' }}
    >
      <div className="text-center">
        <div
          className="w-8 h-8 rounded-full mx-auto mb-3"
          style={{
            background: 'var(--bg-card)',
            border: '2px solid var(--accent-green)',
            borderTopColor: 'transparent',
            animation: 'spin 1s linear infinite',
          }}
        />
        <p className="mono text-xs" style={{ color: 'var(--text-muted)' }}>
          Loading decision tree…
        </p>
      </div>
    </div>
  )
}

async function readTurn(res: Response): Promise<SimulationResponse> {
  if (!res.ok) throw new Error('Drill unavailable')
  const turn: SimulationResponse = await res.json()
  if (typeof turn.observation !== 'string' || typeof turn.is_resolved !== 'boolean' ||
      typeof turn.is_on_track !== 'boolean' || (turn.hint != null && typeof turn.hint !== 'string') ||
      !Array.isArray(turn.suggested_actions) || !turn.suggested_actions.every(action => typeof action === 'string') ||
      (!turn.is_resolved && !turn.suggested_actions.length) ||
      (turn.is_resolved && !turn.debrief) || (turn.debrief &&
        (!Array.isArray(turn.debrief.divergence_points) || !turn.debrief.divergence_points.every(point => typeof point === 'string') ||
         ![turn.debrief.incident_title, turn.debrief.incident_id, turn.debrief.resolution_path].every(s => typeof s === 'string')))) {
    throw new Error('Incomplete drill turn')
  }
  return turn
}

function Evidence({ runbook, incidents }: { runbook: Runbook; incidents: Incident[] }) {
  const [selected, select] = useState('')
  const [query, search] = useState('')
  const nodes = runbook.nodes.filter(node => node.parent_ids.length > 0)
  const sources = incidents.map(incident => ({ incident, count: nodes.filter(node => node.citations.includes(incident.id)).length }))
  const covered = sources.filter(row => row.count > 0).length
  const visible = nodes.filter(node => (!selected || node.citations.includes(selected)) &&
    [node.label, node.check, node.reasoning, node.expected_findings, ...node.citations].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const source = incidents.find(incident => incident.id === selected)
  return (
    <section className="h-full overflow-y-auto px-5 py-8" aria-label="Evidence explorer">
      <div className="max-w-5xl mx-auto space-y-6">
        <header>
          <p className="mono text-xs uppercase tracking-widest" style={{ color: 'var(--accent-green)' }}>Evidence explorer</p>
          <h1 className="text-2xl font-semibold mt-2">{covered} of {sources.length} incidents cited beyond the root</h1>
          <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>Select a source to trace its checks. A reference confirms the incident ID exists. Review the reasoning before running any command.</p>
        </header>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {sources.map(({ incident, count }) => (
            <button key={incident.id} aria-pressed={selected === incident.id} onClick={() => select(selected === incident.id ? '' : incident.id)}
              className="rounded-xl text-left p-4 border transition-colors" style={{ background: 'var(--bg-card)', borderColor: selected === incident.id ? 'var(--accent-green)' : 'var(--border)' }}>
              <div className="mono text-xs">{incident.id} · {count} {count === 1 ? 'node' : 'nodes'}</div>
              <div className="my-3 rounded-full h-1" style={{ background: 'var(--border)' }}><div className="h-full rounded-full" style={{ background: 'var(--accent-green)', width: (100 * count / Math.max(1, nodes.length)) + '%' }} /></div>
              <div className="text-sm">{incident.title}</div>
            </button>
          ))}
        </div>
        {source && <aside className="rounded-xl border p-5 text-sm leading-6" style={{ borderColor: 'var(--border)' }}>
          <h2 className="font-semibold">{source.id} · {source.date} · {source.severity}</h2>
          <p className="mt-2">{source.tldr}</p><p className="mt-2"><strong>Root cause</strong> · {source.root_cause}</p>
          <details className="mt-3"><summary className="cursor-pointer">View original timeline</summary>
            {source.timeline.map((row, i) => <p key={i} className="my-2"><span className="mono">{row.time}</span> · {row.event}</p>)}
          </details>
        </aside>}
        <div className="flex gap-3 items-center">
          <input type="search" aria-label="Search checks and reasoning" className="min-w-0 flex-1 rounded-lg px-4 py-3 text-sm border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }} value={query} onChange={e => search(e.target.value)} placeholder="Search checks, commands or incident IDs" />
          <button className="text-sm underline" onClick={() => { select(''); search('') }}>Reset</button>
        </div>
        <div aria-live="polite" className="mono text-xs">{visible.length} matching nodes</div>
        {visible.map(node => <article key={node.id} className="rounded-xl p-5 space-y-3 border text-sm leading-6" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
          <p className="mono text-xs" style={{ color: 'var(--accent-green)' }}>{node.type.toUpperCase()} · {node.citations.join(' / ')}</p>
          <h2 className="text-lg font-semibold">{node.label}</h2>
          <p>{node.reasoning}</p>
          {node.check && <pre className="whitespace-pre-wrap break-all rounded-lg p-3 text-xs" style={{ background: 'var(--bg-primary)' }}>{node.check}</pre>}
          {node.expected_findings && <p><strong>Expected</strong> · {node.expected_findings}</p>}
        </article>)}
      </div>
    </section>
  )
}
