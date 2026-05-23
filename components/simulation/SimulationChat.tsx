'use client'

import type { DrillTurn } from '@/lib/types'

interface Props {
  history: DrillTurn[]
}

export default function SimulationChat({ history }: Props) {
  if (history.length === 0) return null

  return (
    <div className="space-y-4">
      {history.map((turn, i) => (
        <div key={i} className="fade-in">
          {/* Engineer action */}
          <div className="flex gap-3 mb-2">
            <span
              className="mono text-xs flex-shrink-0 mt-0.5"
              style={{ color: 'var(--text-muted)' }}
            >
              you
            </span>
            <div
              className="mono text-sm px-3 py-2 rounded-lg inline-block"
              style={{
                background: 'var(--bg-card-hover)',
                border: '1px solid var(--border-bright)',
                color: 'var(--accent-green)',
              }}
            >
              $ {turn.action}
            </div>
          </div>

          {/* System response */}
          <div className="flex gap-3">
            <span
              className="mono text-xs flex-shrink-0 mt-0.5"
              style={{
                color: turn.is_on_track ? 'var(--accent-blue)' : 'var(--text-muted)',
              }}
            >
              sys
            </span>
            <div
              className="flex-1 rounded-lg p-3"
              style={{
                background: 'var(--bg-card)',
                border: `1px solid ${turn.is_on_track ? 'rgba(88, 166, 255, 0.2)' : 'var(--border)'}`,
              }}
            >
              <pre
                className="mono text-xs leading-relaxed whitespace-pre-wrap"
                style={{ color: 'var(--text-secondary)' }}
              >
                {turn.observation}
              </pre>

              {/* Track indicator */}
              <div className="flex items-center gap-2 mt-2">
                <span
                  className="mono text-xs"
                  style={{
                    color: turn.is_on_track ? 'var(--accent-green)' : 'var(--text-muted)',
                  }}
                >
                  {turn.is_on_track ? '↗ relevant' : '→ not the issue'}
                </span>
              </div>

              {/* Hint */}
              {turn.hint && (
                <div
                  className="mt-2 px-3 py-2 rounded mono text-xs"
                  style={{
                    background: 'rgba(227, 179, 65, 0.08)',
                    border: '1px solid rgba(227, 179, 65, 0.3)',
                    color: 'var(--accent-yellow)',
                  }}
                >
                  💡 {turn.hint}
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
