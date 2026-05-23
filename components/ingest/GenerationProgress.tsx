'use client'

interface Step {
  label: string
  status: 'pending' | 'active' | 'done'
}

interface Props {
  steps: Step[]
  isDemoMode: boolean
}

export default function GenerationProgress({ steps, isDemoMode }: Props) {
  return (
    <div
      className="rounded-xl p-6"
      style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
    >
      {isDemoMode && (
        <div
          className="mb-4 px-3 py-2 rounded text-xs mono"
          style={{
            background: 'rgba(227, 179, 65, 0.1)',
            border: '1px solid rgba(227, 179, 65, 0.3)',
            color: 'var(--accent-yellow)',
          }}
        >
          ⚡ DEMO MODE — using pre-generated runbook. Add ANTHROPIC_API_KEY to generate live.
        </div>
      )}

      <div className="space-y-3">
        {steps.map((step, i) => (
          <div key={i} className="flex items-center gap-3">
            {/* Status indicator */}
            <div className="flex-shrink-0 w-5 h-5 flex items-center justify-center">
              {step.status === 'done' && (
                <span style={{ color: 'var(--accent-green)' }} className="text-sm">✓</span>
              )}
              {step.status === 'active' && (
                <span
                  className="block w-3 h-3 rounded-full"
                  style={{
                    background: 'var(--accent-blue)',
                    animation: 'pulse 1.5s ease-in-out infinite',
                    boxShadow: '0 0 8px var(--accent-blue)',
                  }}
                />
              )}
              {step.status === 'pending' && (
                <span
                  className="block w-2 h-2 rounded-full"
                  style={{ background: 'var(--border-bright)' }}
                />
              )}
            </div>

            {/* Label */}
            <span
              className="mono text-sm"
              style={{
                color:
                  step.status === 'done'
                    ? 'var(--accent-green)'
                    : step.status === 'active'
                    ? 'var(--text-primary)'
                    : 'var(--text-muted)',
              }}
            >
              {step.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
