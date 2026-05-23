'use client'

import { useState } from 'react'
import type { Incident } from '@/lib/types'

const SEVERITY_COLORS: Record<string, string> = {
  'SEV-1': 'var(--accent-red)',
  'SEV-2': 'var(--accent-orange)',
  'SEV-3': 'var(--accent-yellow)',
}

interface Props {
  incident: Incident
  index: number
}

export default function IncidentCard({ incident, index }: Props) {
  const [expanded, setExpanded] = useState(false)

  const sevColor = SEVERITY_COLORS[incident.severity] ?? 'var(--text-muted)'

  return (
    <div
      className="rounded-xl overflow-hidden transition-all"
      style={{
        background: 'var(--bg-card)',
        border: `1px solid ${expanded ? 'var(--border-bright)' : 'var(--border)'}`,
      }}
    >
      {/* Header */}
      <button
        className="w-full text-left p-5 flex items-start gap-4"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        {/* Index */}
        <span
          className="mono text-xs flex-shrink-0 mt-1"
          style={{ color: 'var(--text-muted)' }}
        >
          {String(index + 1).padStart(2, '0')}
        </span>

        <div className="flex-1 min-w-0">
          {/* ID + severity */}
          <div className="flex items-center gap-2 mb-1">
            <span className="mono text-xs" style={{ color: 'var(--text-muted)' }}>
              {incident.id}
            </span>
            <span
              className="mono text-xs px-1.5 py-0.5 rounded"
              style={{
                color: sevColor,
                background: `${sevColor}18`,
                border: `1px solid ${sevColor}40`,
              }}
            >
              {incident.severity}
            </span>
            <span className="mono text-xs" style={{ color: 'var(--text-muted)' }}>
              {incident.date}
            </span>
          </div>

          {/* Title */}
          <h3 className="text-sm font-medium leading-snug mb-2" style={{ color: 'var(--text-primary)' }}>
            {incident.title}
          </h3>

          {/* Meta row */}
          <div className="flex flex-wrap gap-3">
            <span className="mono text-xs" style={{ color: 'var(--text-secondary)' }}>
              ⏱ {incident.duration}
            </span>
            <span className="mono text-xs" style={{ color: 'var(--text-secondary)' }}>
              💥 {incident.impact.split('.')[0]}
            </span>
          </div>
        </div>

        {/* Expand indicator */}
        <span
          className="flex-shrink-0 mono text-xs transition-transform"
          style={{
            color: 'var(--text-muted)',
            transform: expanded ? 'rotate(180deg)' : 'none',
          }}
        >
          ▼
        </span>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div
          className="px-5 pb-5 border-t"
          style={{ borderColor: 'var(--border)' }}
        >
          {/* TL;DR */}
          <div className="pt-4 mb-4">
            <span className="mono text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              TL;DR
            </span>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {incident.tldr}
            </p>
          </div>

          {/* Root cause */}
          <div className="mb-4">
            <span className="mono text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Root Cause
            </span>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {incident.root_cause}
            </p>
          </div>

          {/* Contributing factors */}
          <div className="mb-4">
            <span className="mono text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Contributing Factors
            </span>
            <ul className="mt-2 space-y-1">
              {incident.contributing_factors.map((f, i) => (
                <li key={i} className="flex gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
                  <span style={{ color: 'var(--accent-orange)' }}>·</span>
                  {f}
                </li>
              ))}
            </ul>
          </div>

          {/* Timeline */}
          <div>
            <span className="mono text-xs uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Timeline
            </span>
            <div className="mt-2 space-y-1">
              {incident.timeline.slice(0, 6).map((t, i) => (
                <div key={i} className="flex gap-3 text-xs">
                  <span className="mono flex-shrink-0" style={{ color: 'var(--accent-blue)', minWidth: '80px' }}>
                    {t.time.replace(' UTC', '')}
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }}>{t.event}</span>
                </div>
              ))}
              {incident.timeline.length > 6 && (
                <p className="mono text-xs" style={{ color: 'var(--text-muted)' }}>
                  +{incident.timeline.length - 6} more events
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
