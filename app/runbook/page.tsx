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

type Tab = 'tree' | 'drill'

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
  const chatBottomRef = useRef<HTMLDivElement>(null)

  // Load runbook from sessionStorage (set by ingest page after generation)
  useEffect(() => {
    const stored = sessionStorage.getItem('runbook')
    if (stored) {
      try {
        setRunbook(JSON.parse(stored))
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
    function addNode(nodeId: string, depth: number) {
      const node = runbook.nodes.find((n) => n.id === nodeId)
      if (!node) return
      const indent = '  '.repeat(depth)
      lines.push(`${indent}- **${node.label}** [${node.type}]`)
      lines.push(`${indent}  - Check: \`${node.check}\``)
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
    // Pick a random incident as ground truth
    const incident = incidents[Math.floor(Math.random() * incidents.length)]
    setDrill({ ...INITIAL_DRILL, loading: true })
    setActiveTab('drill')

    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incident, runbook, history: [], action: null }),
      })
      const data: SimulationResponse = await res.json()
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
      setDrill(INITIAL_DRILL)
    }
  }, [incidents, runbook])

  const handleAction = useCallback(
    async (action: string) => {
      if (!drill.incident || drill.loading) return

      setDrill((prev) => ({ ...prev, loading: true }))

      try {
        const res = await fetch('/api/simulate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            incident: drill.incident,
            runbook,
            history: drill.history,
            action,
          }),
        })
        const data: SimulationResponse = await res.json()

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
        setDrill((prev) => ({ ...prev, loading: false }))
      }
    },
    [drill.incident, drill.history, drill.loading, runbook]
  )

  return (
    <main style={{ background: 'var(--bg-primary)', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Nav */}
      <nav
        className="flex items-center justify-between px-6 py-3 flex-shrink-0"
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

        <div className="flex items-center gap-3">
          {/* Tabs */}
          <div
            className="flex rounded-lg p-0.5"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
          >
            {(['tree', 'drill'] as Tab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => tab === 'drill' && !drill.incident ? startDrill() : setActiveTab(tab)}
                className="px-4 py-1.5 rounded mono text-xs transition-all"
                style={{
                  background: activeTab === tab ? 'var(--bg-card-hover)' : 'transparent',
                  color: activeTab === tab ? 'var(--text-primary)' : 'var(--text-muted)',
                  border: activeTab === tab ? '1px solid var(--border-bright)' : '1px solid transparent',
                }}
              >
                {tab === 'tree' ? '⬡ Runbook' : '🔥 Drill'}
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
            onClick={startDrill}
            className="mono text-xs px-3 py-1.5 rounded-lg font-semibold transition-all"
            style={{
              background: 'var(--accent-red)',
              color: 'white',
            }}
          >
            🔥 Run a drill
          </button>
        </div>
      </nav>

      {/* Summary bar */}
      <div
        className="px-6 py-3 flex-shrink-0 border-b"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}
      >
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)', maxWidth: '900px' }}>
          {runbook.summary}
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'tree' && (
          <div style={{ height: '100%' }}>
            <DecisionTree runbook={runbook} incidents={incidents} />
          </div>
        )}

        {activeTab === 'drill' && (
          <div className="h-full flex flex-col max-w-3xl mx-auto px-6 py-6 overflow-y-auto">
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
