'use client'

import type { RunbookNode } from '@/lib/types'

interface Props {
  node: RunbookNode | null
  incidents: Record<string, { title: string; date: string }>
  onClose: () => void
}

const ICON_MAP: Record<string, string> = {
  alert: '🔴',
  terminal: '⬛',
  graph: '📈',
  clock: '⏱',
  database: '🗄',
  network: '🌐',
  deploy: '🚀',
}

export default function NodeDetailPanel({ node, incidents, onClose }: Props) {
  if (!node) return null

  const icon = ICON_MAP[node.icon] ?? '⬛'

  return (
    <div
      className="fade-in"
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-bright)',
        borderRadius: '12px',
        padding: '20px',
        height: '100%',
        overflowY: 'auto',
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <span>{icon}</span>
          <span
            className="mono"
            style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase' }}
          >
            {node.type}
          </span>
        </div>
        <button
          onClick={onClose}
          className="mono text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          ✕
        </button>
      </div>

      <h3
        className="font-semibold mb-4"
        style={{ color: 'var(--text-primary)', fontSize: '14px', lineHeight: 1.4 }}
      >
        {node.label}
      </h3>

      {/* Symptom */}
      <Section label="Symptom">
        <p style={{ color: 'var(--text-secondary)', fontSize: '13px', lineHeight: 1.5 }}>
          {node.symptom}
        </p>
      </Section>

      {/* Check */}
      <Section label="Check">
        <div
          className="mono rounded-lg p-3 whitespace-pre-wrap"
          style={{
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border)',
            color: 'var(--accent-green)',
            fontSize: '11px',
            lineHeight: 1.6,
          }}
        >
          {node.check}
        </div>
      </Section>

      {/* Expected findings */}
      <Section label="Expected findings">
        <p
          className="mono rounded-lg p-3"
          style={{
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border)',
            color: 'var(--accent-blue)',
            fontSize: '11px',
            lineHeight: 1.6,
          }}
        >
          {node.expected_findings}
        </p>
      </Section>

      {/* Reasoning */}
      <Section label="Why this check">
        <p style={{ color: 'var(--text-secondary)', fontSize: '13px', lineHeight: 1.5 }}>
          {node.reasoning}
        </p>
      </Section>

      {/* Citations */}
      {node.citations.length > 0 && (
        <Section label="Informed by">
          <div className="space-y-2">
            {node.citations.map((id) => {
              const inc = incidents[id]
              return (
                <div
                  key={id}
                  className="rounded p-2"
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <span
                    className="mono text-xs"
                    style={{ color: 'var(--accent-purple)' }}
                  >
                    {id}
                  </span>
                  {inc && (
                    <p style={{ color: 'var(--text-muted)', fontSize: '11px', marginTop: '2px' }}>
                      {inc.title}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </Section>
      )}
    </div>
  )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <div
        className="mono mb-2"
        style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}
      >
        {label}
      </div>
      {children}
    </div>
  )
}
