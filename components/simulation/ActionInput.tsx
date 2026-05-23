'use client'

interface Props {
  suggestedActions: string[]
  onAction: (action: string) => void
  disabled: boolean
}

export default function ActionInput({ suggestedActions, onAction, disabled }: Props) {
  return (
    <div>
      <div className="mono text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
        What do you check next?
      </div>
      <div className="space-y-2">
        {suggestedActions.map((action) => (
          <button
            key={action}
            onClick={() => onAction(action)}
            disabled={disabled}
            className="w-full text-left px-4 py-3 rounded-lg mono text-sm transition-all"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              color: disabled ? 'var(--text-muted)' : 'var(--text-secondary)',
              cursor: disabled ? 'not-allowed' : 'pointer',
            }}
            onMouseEnter={(e) => {
              if (!disabled) {
                e.currentTarget.style.borderColor = 'var(--border-bright)'
                e.currentTarget.style.color = 'var(--accent-green)'
                e.currentTarget.style.background = 'var(--bg-card-hover)'
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border)'
              e.currentTarget.style.color = disabled ? 'var(--text-muted)' : 'var(--text-secondary)'
              e.currentTarget.style.background = 'var(--bg-card)'
            }}
          >
            <span style={{ color: 'var(--accent-green)', marginRight: '8px' }}>$</span>
            {action}
          </button>
        ))}
      </div>
    </div>
  )
}
